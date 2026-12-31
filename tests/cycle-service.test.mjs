import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Group,ShaderLib,Texture} from 'three';
import {assemble} from '../src/cycles/assembly.js';
import {createCycles} from '../src/cycles/index.js';
import {serviceAge} from '../src/cycles/service.js';
import {createRide} from '../src/civic/ride.js';
import {fleet} from '../src/residents/pedal.js';
import {createBikeModel} from '../src/riding/model.js';

const depot={loader:{load:()=>new Texture()}};
const cycles=await createCycles(depot);
const near=(a,b,tol)=>assert.ok(Math.abs(a-b)<=tol,`${a} outside ${b} ± ${tol}`);
const compile=material=>{
  const shader={...ShaderLib.standard,uniforms:{}};
  material.onBeforeCompile(shader);
  return shader;
};

test('The two casing charts share a closed reflective strip, with different scuffs on each side',()=>{
  const tape=[];
  for(const level of [0,1]){
    const source=assemble('market',level);
    const {position:p,uv}=source.geometry.attributes;
    const frames=[0,2,4].map(index=>cycles.bicycle(index).children[0].levels[level].object.geometry);
    const rings=new Map();
    for(let i=0;i<p.count;i++){
      if(source.coating[i]!==2||source.tint[i*3]<.5)continue;
      const rear=p.getZ(i)>.57,x=p.getX(i);
      const r=Math.hypot(p.getY(i)-.35,p.getZ(i)-(rear?1.14:0));
      assert.ok(r>=.3249&&r<.3294,'only the raised tape occupies this strip');
      const u=(1024*uv.getX(i)-524)/232;
      const slot=Math.round(u*336); // common angular grid for 112 and 48 sections
      const key=[rear,x>0,slot].join('/');
      const values=frames.map(g=>g.attributes.color.getX(i));
      if(rings.has(key))assert.deepEqual(rings.get(key),values);
      rings.set(key,values);
    }
    for(const rear of [false,true])for(const face of [false,true]){
      const at=k=>rings.get([rear,face,k].join('/'));
      for(const [i,v] of at(0).entries())near(v,at(336)[i],.0006);
      assert.notDeepEqual(at(0),at(84));
      assert.notDeepEqual(at(0),rings.get([rear,!face,0].join('/')));
      assert.equal(new Set(at(0)).size,3);
    }
    tape.push(rings);
  }
  for(const [key,colour] of tape[0])if(tape[1].has(key))assert.deepEqual(colour,tape[1].get(key));
});

test('Racks keep the same average oil tint through each LOD, with more oil on the protected middle slat',()=>{
  for(const index of [0,1,2,3,4,5]){
    const {levels}=cycles.bicycle(index).children[0];
    let reference;
    for(const [level,{object}] of levels.slice(0,3).entries()){
      const {position:p,normal,uv,color}=object.geometry.attributes;
      const wood=[];
      for(let i=0;i<p.count;i++){
        if(uv.getX(i)>.25||Math.floor(4*uv.getY(i))!==2||p.getZ(i)<.5||normal.getY(i)<.999)continue;
        wood.push({middle:Math.abs(p.getX(i))<.0225,r:color.getX(i)});
      }
      assert.ok(wood.length>0);
      const mean=wood.reduce((s,v)=>s+v.r,0)/wood.length;
      reference??=mean;
      near(mean,reference,.00002);
      if(level<2)assert.ok(wood.find(v=>v.middle).r<wood.find(v=>!v.middle).r);
    }
  }
});

test('Borrowing a bicycle preserves the paint and texture coordinates as it turns and rolls',async()=>{
  const app={depot,ward:{garden:{cycles}},quay:{light:{decorate(){}}},settings:{tier:3},
    rig:{uniforms:{uNight:{value:0}}}};
  for(const index of [1,4]){
    const model=await createBikeModel(app,index),traffic=await createRide(cycles,{index});
    const slot=cycles.bicycle(index).children[0].levels;
    const levels=model.root.getObjectByProperty('isLOD',true).levels;
    const close=levels[0].object.children[0];
    const {uniforms}=compile(close.material);
    for(const spin of [0,1.2,7.9]){
      model.update({index,spin,steer:.14,speed:3,crank:spin,grounded:true,riding:true},.1);
      assert.equal(uniforms.uServiceAge.value,serviceAge[index]);
      for(const [i,level] of levels.entries()){
        const a=slot[i].object.geometry.attributes;
        for(const mesh of [level.object.children[0],traffic.body.children[0].levels[i].object.children[0]]){
          assert.equal(mesh.geometry.attributes.uv,a.uv);
          assert.equal(mesh.geometry.attributes.color,a.color);
        }
      }
    }
    model.dispose();
    traffic.dispose();
  }
});

test('Passing cycles retain their original distance and depth shaders and share atlas maps at every range',async()=>{
  const group=new Group(),vehicles=await fleet(group,cycles,depot,3);
  const programs=new Set(),seen=new Set(),disposed=new Set();
  for(const body of group.children.filter(b=>b.name==='Aster · road cycle')){
    const [close,street,far]=body.children[0].levels.map(({object})=>object.children[0]);
    assert.equal(close.material,street.material);
    assert.notEqual(far.material,close.material);
    assert.equal(close.customDepthMaterial,far.customDepthMaterial);
    assert.ok(!far.material.customProgramCacheKey().includes('service'));
    const a=compile(close.material),b=compile(far.material);
    assert.equal(a.uniforms.uRide,b.uniforms.uRide);
    assert.equal(a.uniforms.uTyrePlane,b.uniforms.uTyrePlane);
    assert.ok(!b.uniforms.uServiceAge);
    assert.doesNotMatch(b.fragmentShader,/mudguardWear|cargoWear|vWorkshop/);
    for(const name of ['map','normalMap','roughnessMap','metalnessMap','emissiveMap'])
      assert.equal(close.material[name],far.material[name]);
    seen.add(a.uniforms.uServiceAge.value);
    programs.add(close.material.customProgramCacheKey());
    close.material.addEventListener('dispose',()=>disposed.add(close.material));
  }
  assert.deepEqual(seen,new Set(serviceAge));
  assert.equal(programs.size,1);
  vehicles.dispose();
  assert.equal(disposed.size,12);
});

test('Only guard enamel catches the reflector runoff, and the belt stays darker than its tooth faces',()=>{
  for(const [design,index] of [['market',4],['courier',5]])for(const level of [0,1]){
    const source=assemble(design,level);
    const {geometry}=cycles.bicycle(index).children[0].levels[level].object;
    const {position,uv,color}=geometry.attributes;
    const guards={'front fender':{},'rear fender':{}};
    let teeth=0,back=0;
    let section=0;
    for(let i=0;i<position.count;i++){
      while(source.ranges[section+1]?.[1]<=i)section++;
      const part=source.ranges[section][0],tile=source.coating[i];
      if(part==='drive belt'){
        const ratio=color.getX(i)/source.tint[3*i];
        if(tile===11){teeth++;assert.ok(ratio>.8&&ratio<1)}
        else{back++;assert.ok(ratio<.8)}
      }
      if((part==='rear fender'&&tile===13)||(part.endsWith('tyre')&&tile===11)){
        for(let j=0;j<3;j++)near(color.getComponent(i,j),source.tint[3*i+j],.00001);
      }
      const guard=guards[part];
      if(!guard||tile!==0||Math.abs(position.getX(i))>.001)continue;
      if(position.getY(i)>.72)guard.crown=color.getX(i);
      if(1024*uv.getX(i)>243.9)guard.tip=color.getX(i);
    }
    for(const {crown,tip} of Object.values(guards))assert.ok(Math.abs(crown-tip)>.015);
    assert.ok(back);
    assert.equal(teeth>0,level===0);
  }
});
