import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ShaderLib,Texture,Vector3} from 'three';
import {createCycles} from '../src/cycles/index.js';
import {BB} from '../src/cycles/drive.js';
import {studs,surface} from '../src/cycles/saddle.js';
import {joints} from '../src/civic/articulation.js';
import {createBikeModel} from '../src/riding/model.js';

const depot={loader:{load:()=>new Texture()},cycleOcclusion:readFileSync(
  new URL('../public/cycles/indirect.bin',import.meta.url))};
const cycles=await createCycles(depot);
const app={depot,ward:{garden:{cycles}},quay:{light:{decorate(){}}},
  settings:{tier:3},rig:{uniforms:{uNight:{value:0}}}};
const near=(a,b,tolerance)=>assert.ok(Math.abs(a-b)<tolerance,`${a} should be within ${tolerance} of ${b}`);

test('Sling retains the original hide, unbroken colour and draw budget on all six finishes',async()=>{
  const colors=[0xbc7950,0x633e2c,0xa16646,0x633e2c,0x895239,0x633e2c];
  for(const [index,expected] of colors.entries()){
    const model=await createBikeModel(app,index);
    const detail=model.root.getObjectByName('Quay • roller drive');
    const {position:p,skinIndex:id,color,uv}=detail.geometry.attributes;
    for(const [material,kind] of [[detail.material,'standard'],[detail.customDepthMaterial,'depth']]){
      const shader={...ShaderLib[kind],uniforms:{}};
      material.onBeforeCompile(shader);
      if(kind==='standard')assert.equal(shader.uniforms.uSaddleHide.value.getHex(),expected);
      assert.match(shader.vertexShader,/skinIndex.z\/255/);
    }
    assert.ok(p.count<65535&&detail.geometry.index.array instanceof Uint16Array);
    const hide=[];
    for(let i=0;i<p.count;i++)if(id.getW(i)===6){
      assert.equal(id.getX(i),joints.seat);
      assert.equal(id.getZ(i),0);
      assert.ok(color.getX(i)>.74);
      const x=2*(uv.getX(i)*1024-780)/232-1,v=(uv.getY(i)*1024-780)/232;
      const nominal=new Vector3(...surface(x,v)),actual=new Vector3().fromBufferAttribute(p,i);
      hide.push({nominal,depth:nominal.distanceTo(actual)});
    }
    // At each rivet a sample of the hide must sit below the unloaded
    // contour, with an untouched surface outside the indentation.
    for(const side of [-1,1])for(const [x,v] of studs){
      const q=new Vector3(...surface(x*side,v));
      const dimple=hide.filter(({nominal})=>nominal.distanceTo(q)<.006);
      assert.ok(dimple.some(({depth})=>depth>.00065&&depth<.0012));
    }
    for(const {nominal,depth} of hide)if(nominal.z>.76&&nominal.z<.86)assert.ok(depth<.000025);
    model.dispose();
  }
});

test('Lower cups travel 17 mm with the post, the saddle travels 24 mm, and loaded turns stay apart',async()=>{
  const model=await createBikeModel(app);
  const lod=model.root.getObjectByProperty('isLOD',true);
  const detail=model.root.getObjectByName('Quay • roller drive');
  model.update({riding:true,grounded:true,steer:0,speed:0,crank:0,spin:0});
  const drop=-detail.skeleton.bones[joints.seat].matrixWorld.elements[13];
  near(drop,.024,1e-6);
  for(const {object} of lod.levels){
    for(const mesh of object.children){
      const {position:p,skinIndex:id,uv}=mesh.geometry.attributes;
      const cups=new Set(),turns=[[],[]];
      for(const i of new Set(mesh.geometry.index.array)){
        if(id.getX(i)!==joints.seat)continue;
        const y=p.getY(i),shift=drop*(1-id.getZ(i)/255);
        if(y>.94)near(shift,.024,1e-6);
        if(y<.875&&p.getZ(i)>.89&&Math.abs(p.getX(i))>.026){
          near(shift,.017,.0001);
          cups.add(Math.sign(p.getX(i)));
        }
        if(mesh!==detail||y>.93||uv.getX(i)<.5||uv.getX(i)>.75||uv.getY(i)>.75)continue;
        // Read the outer seam of each round wire and recover its axis.
        if(Math.abs(uv.getX(i)*1024-524)<.02){
          const v=new Vector3().fromBufferAttribute(p,i).lerp(new Vector3().fromBufferAttribute(p,i+4),.5);
          v.y-=shift;v.z-=.301*shift;
          turns[Number(v.x>0)].push(v);
        }
      }
      assert.equal(cups.size,2);
      if(mesh===detail)for(const wire of turns){
        assert.ok(wire.length>=80);
        near(wire[0].y-.0026,.861-.017,.001);
        near(wire.at(-1).y+.0026,.928-.024,.001);
        for(let i=0;i<wire.length;i++)for(let j=i+10;j<wire.length;j++)
          assert.ok(wire[i].distanceTo(wire[j])>.0052,'Adjacent turns must clear one wire diameter');
      }
    }
  }
  model.dispose();
});

test('Pedal covers and traction ribs travel with both platforms at full crank and shoe pitch',async()=>{
  for(const index of [0,1]){
    const model=await createBikeModel(app,index),detail=model.root.getObjectByName('Quay • roller drive');
    const {geometry:g,skeleton}=detail,{start,count}=g.drawRange;
    const {position:p,skinIndex:id}=g.attributes;
    const points=[[],[]];
    for(const i of new Set(g.index.array.subarray(start,start+count))){
      if(id.getX(i)===joints.left||id.getX(i)===joints.right)
        points[id.getX(i)-joints.left].push(new Vector3().fromBufferAttribute(p,i));
    }
    for(let k=0;k<=16;k++){
      const crank=k*Math.PI/8,state={riding:true,grounded:true,speed:3,spin:0,steer:0,crank};
      model.update(state);
      for(const [i,pad] of points.entries()){
        const sign=i*2-1,pitch=i?state.rightPitch:state.leftPitch;
        const center=new Vector3(sign*.145,BB[1]+sign*.17*Math.cos(crank),BB[2]+sign*.17*Math.sin(crank));
        const mat=skeleton.bones[joints.left+i].matrixWorld;
        const local=pad.map(v=>v.clone().applyMatrix4(mat).sub(center).applyAxisAngle(new Vector3(1,0,0),-pitch));
        near(Math.max(...local.map(v=>v.y)),.01255,.0004);
        near(Math.max(...local.map(v=>sign*v.x)),.0495,.00001);
        assert.ok(local.every(v=>Math.abs(v.z)<.041));
      }
    }
    model.dispose();
  }
});
