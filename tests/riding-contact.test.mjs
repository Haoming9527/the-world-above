import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {lightRig} from '../src/base/day.js';
import {createCycles} from '../src/cycles/index.js';
import {HUB,RADIUS,WHEELBASE} from '../src/cycles/wheels.js';
import {joints} from '../src/civic/articulation.js';
import {align,fleet,placeRider,setupRide} from '../src/residents/pedal.js';
import {contactShadows} from '../src/residents/shadows.js';
import {createBikeModel} from '../src/riding/model.js';

const depot={loader:{load:()=>new T.Texture()}},cycles=await createCycles(depot);
function tyres(mesh){
  const surface={...T.ShaderLib.standard,uniforms:{}},depth={...T.ShaderLib.depth,uniforms:{}};
  mesh.material.onBeforeCompile(surface);
  mesh.customDepthMaterial.onBeforeCompile(depth);
  for(const key of ['uTyrePlane','uTyreLoad']){
    assert.ok(surface.uniforms[key]);
    assert.equal(surface.uniforms[key],depth.uniforms[key]);
  }
  assert.match(surface.vertexShader,/vCasing=vec3\(radius/);
  assert.match(surface.fragmentShader,/if\(vCasing\.x/);
  assert.doesNotMatch(depth.vertexShader,/vCasing/);
  return surface.uniforms;
}

test('Both tyre compounds follow the same shoulder and tread charts in every riding LOD',async()=>{
  const app={depot,ward:{garden:{cycles}},quay:{light:{decorate(){}}},settings:{tier:3},
    rig:{uniforms:{uNight:{value:0}}}};
  for(const index of [0,1]){
    const model=await createBikeModel(app,index),parked=cycles.bicycle(index);
    const levels=model.root.getObjectByProperty('isLOD',true).levels;
    for(const [lod,level] of levels.entries()){
      const {uv,position,skinIndex}=level.object.children[0].geometry.attributes;
      assert.equal(uv,parked.children[0].levels[lod].object.geometry.attributes.uv);
      for(const [joint,z] of [[joints.front,0],[joints.rear,WHEELBASE]]){
        let charts=0,left=false,right=false;
        for(let i=0;i<position.count;i++){
          if(skinIndex.getX(i)!==joint)continue;
          const r=Math.hypot(position.getY(i)-HUB,position.getZ(i)-z);
          const x=position.getX(i);
          const tile=Math.floor(4*uv.getX(i))+4*(3-Math.floor(4*uv.getY(i)));
          if(Math.abs(r-.3458)<1e-6&&tile===2){
            left||=Math.abs(x+.0155)<1e-6;
            right||=Math.abs(x-.0155)<1e-6;
          }
          if(Math.abs(r-RADIUS)>1e-6)continue;
          assert.equal(tile,lod===0?8:2);
          if(Math.abs(uv.getX(i)*1024%256-12)<.01)charts++;
        }
        assert.ok(left&&right);
        assert.equal(charts,lod===0?8:1);
      }
    }
    model.dispose();
  }
});

test('Player contact length, tyre deformation and depth use the same weight transfer',async()=>{
  const app={depot,ward:{garden:{cycles}},quay:{light:{decorate(){}}},settings:{tier:3},
    rig:{uniforms:{uNight:{value:0}}}};
  const model=await createBikeModel(app);
  const mesh=model.root.getObjectByProperty('isLOD',true).levels[0].object.children[0];
  const patch=model.root.getObjectByName('Aster • ground contact');
  const {uTyreLoad}=tyres(mesh);
  assert.equal(patch.material.uniforms.uTyreLoad,uTyreLoad);
  const state={steer:0,speed:0,spin:0,lean:0,crank:0,grounded:true,riding:false};
  const width=sag=>2*Math.sqrt(sag*(.706-sag));
  model.update(state,.2);
  const load=uTyreLoad.value;
  assert.ok(width(load.x)>.09&&width(load.x)<.093);
  state.riding=true;
  model.update(state,.2);
  assert.ok(width(load.y)>.116&&width(load.y)<.119);
  assert.ok(load.y>load.x);
  const sum=load.x+load.y;
  state.braking=true;
  model.update(state,.2);
  assert.ok(load.x>load.y&&Math.abs(load.x+load.y-sum)<1e-9);
  state.grounded=false;
  model.update(state,.2);
  assert.equal(load.lengthSq(),0);
  assert.ok(!patch.visible);
  model.dispose();
});

test('Passing bikes cast both contact ellipses at the banked, steering wheels on the road plane',async()=>{
  const group=new T.Group(),rig=lightRig(),vehicles=await fleet(group,cycles,depot,3);
  const light=contactShadows(group,rig,{uniforms:{}},2);
  const attr=group.getObjectByName('Quay • soles').geometry.attributes;
  const r=setupRide(),actor={id:4,cycle:{index:2,speed:4},pitch:.14,travel:1.17};
  const model={ride:{frame:.93,height:1.06,drop:.022}};
  const pose=new Float32Array(8);
  const p=new T.Vector3(),ground=new T.Vector3(),q=new T.Vector4();
  rig.set(8);
  for(const k of [-.51,-.13,0,.16,.55]){
    vehicles.reset();
    actor.cycle.curvature=k;
    const frame=new T.Matrix4().makeRotationY(1.2).setPosition(310,12,-15);
    align(r,2,{phase:.343},actor,model,frame,1);
    assert.ok(vehicles.show(actor,r,frame,3));
    group.updateMatrixWorld(true);
    const body=group.children.find(m=>m.visible&&m.name==='Aster · road cycle');
    const mesh=body.children[0].levels[0].object.children[0];
    const local=r.road.clone().invert().multiply(mesh.matrixWorld);
    const {uTyrePlane:plane}=tyres(mesh);
    const {position,skinIndex}=mesh.geometry.attributes;
    placeRider(frame,r);
    light.reset({position:new T.Vector3()});
    light.put(frame,3,pose,0,actor,model,0,true,r);
    light.flush();
    for(const [name,key] of [['front','frontL'],['rear','frontR']]){
      q.fromBufferAttribute(attr[key],0);
      assert.ok(Math.abs(Math.hypot(q.z,q.w)-1)<1e-6);
      if(k!==0&&name==='front')assert.ok(Math.sign(q.w)===-Math.sign(k));
      const bone=mesh.skeleton.bones[joints[name]].matrixWorld;
      let count=0;
      for(let i=0;i<position.count;i++){
        if(skinIndex.getX(i)!==joints[name])continue;
        p.fromBufferAttribute(position,i).applyMatrix4(bone);
        const gap=p.dot(plane.value)+plane.value.w;
        ground.copy(p).applyMatrix4(local);
        assert.ok(Math.abs(ground.y-gap)<1e-7);
        if(gap>0)continue;
        count++;
        const x=ground.x-q.x,z=ground.z-q.y;
        assert.ok(Math.abs(x*q.z+z*q.w)<.019);
        assert.ok(Math.abs(z*q.z-x*q.w)<.064);
      }
      assert.ok(count>10);
    }
  }
  light.dispose();
  vehicles.dispose();
});
