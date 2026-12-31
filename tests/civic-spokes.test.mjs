import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ShaderLib,Texture,Vector3} from 'three';
import {assemble} from '../src/cycles/assembly.js';
import {createCycles} from '../src/cycles/index.js';
import {createCivic} from '../src/civic/index.js';

test('parked cycle finishes keep the shared buffers and interpolate inside the covered metal',async()=>{
  const depot={loader:{load:()=>new Texture()}};
  const cycles=await createCycles(depot);
  const sites=[{kind:'rack',s:0,h:0,z:0,yaw:0,vehicles:[0,3,5]}];
  const {group}=await createCivic({depot},{sites,cycles});
  const fleet=new Set();
  for(const index of sites[0].vehicles){
    const source=cycles.bicycle(index).children[0].levels;
    for(let level=0;level<3;level++){
      const {geometry,material}=source[level].object;
      const page=group.children.find(m=>m.name.endsWith(' · bike'+index+' · '+level));
      assert.ok(page?.isInstancedMesh);
      assert.equal(page.geometry,geometry);
      assert.notEqual(page.material,material);
      for(const key of ['map','emissiveMap','metalnessMap','roughnessMap','normalMap'])
        assert.equal(page.material[key],material[key]);
      fleet.add(page.material);
    }
  }
  assert.equal(fleet.size,1);
  const shader={...ShaderLib.standard,uniforms:{}};
  const [material]=fleet;
  material.onBeforeCompile(shader);
  material.onBeforeRender({getCurrentViewport:viewport=>viewport.set(0,0,1920,1080)});
  assert.equal(shader.uniforms.uLaceHeight.value,1080);
  assert.match(shader.vertexShader,/vLaceBlend=k;/);
  for(const stage of ['vertexShader','fragmentShader']){
    for(const name of ['vColor','vNormal','vMapUv','vEmissiveMapUv','vMetalnessMapUv','vRoughnessMapUv','vNormalMapUv'])
      assert.match(shader[stage],new RegExp('centroid varying vec[234] '+name+';'));
  }
});

test('only tangential wire shafts meet the flange and rim drilling tolerances',()=>{
  const core=new Vector3(),n=new Vector3(),dir=new Vector3(),expected=new Vector3();
  for(const name of ['market','courier'])for(const level of [0,1,2]){
    const {geometry,ranges}=assemble(name,level);
    const {position:p,normal,uv}=geometry.attributes;
    const hits=[0,0];
    for(let i=0;i<p.count;i++){
      if(uv.getX(i)<=.25||uv.getX(i)>=.5||uv.getY(i)<=.75||Math.abs(p.getX(i))>=.036||p.getY(i)>=.65)continue;
      const rear=Number(p.getZ(i)>.57),outer=Math.abs(p.getX(i))<.009;
      const flange=rear?.0335:.0315,hub=rear?.045:.057;
      const radius=outer?.294:hub,width=outer?.002:flange;
      for(const size of [.00103,.00121]){
        core.set(p.getX(i),p.getY(i)-.35,p.getZ(i)-rear*1.14);
        core.addScaledVector(n.fromBufferAttribute(normal,i),-size);
        if(Math.hypot(Math.abs(core.x)-width,Math.hypot(core.y,core.z)-radius)>.000002)continue;
        const part=ranges.findLast(([,first])=>i>=first)[0];
        assert.equal(part,(rear?'rear':'front')+' rim');
        const theta=Math.atan2(core.z,core.y),twist=Math.sign(Math.sin(8*(theta-rear*.012)));
        const angle=theta+(outer?1:-1)*twist*Math.PI/4;
        dir.set(Math.sign(core.x)*(outer?flange:.002),(outer?hub:.294)*Math.cos(angle),(outer?hub:.294)*Math.sin(angle));
        const k=i+(outer?-1:1)*(level===0?6:5);
        expected.fromBufferAttribute(p,k).addScaledVector(n.fromBufferAttribute(normal,k),-size);
        expected.y-=.35;expected.z-=rear*1.14;
        assert.ok(dir.distanceTo(expected)<.000002,'wire must reach its opposite hole');
        hits[rear]++;
        break;
      }
    }
    const count=[32*12,32*10,0][level];
    assert.deepEqual(hits,[count,count]);
  }
});
