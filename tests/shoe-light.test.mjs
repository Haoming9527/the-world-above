// Exercise the actual instance stream for the contact pass. The actor and
// camera both use the tangent plane at the centre of the inhabited band.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as T from 'three';
import {decodeResidents} from '../src/residents/load.js';
import {contactShadows} from '../src/residents/shadows.js';
import {sample,wardrobe} from '../src/residents/index.js';
import {lightRig} from '../src/base/day.js';

const data=await decodeResidents(await readFile(new URL('../public/residents/quay.bin',import.meta.url)));
const count=data.bones*8,pose=new Float32Array(count+8);
const rig=lightRig(),group=new T.Group(),light=contactShadows(group,rig,{uniforms:{}},16);
const camera={position:new T.Vector3(0,1.62,0)};
const mesh=group.getObjectByName('Quay • soles'),attr=mesh.geometry.attributes;
const cast=group.getObjectByName('Quay • distant shade');
const mat=new T.Matrix4().setPosition(0,0,-15);
const get=name=>new T.Vector4().fromBufferAttribute(attr[name],0);
function put(model,a,dist=15){
  light.reset(camera);
  light.put(mat,dist,pose,count,a,model,Infinity,true);
  light.flush();
}

test('measured heels and toes follow their own joints and keep the fitted swing clearance',()=>{
  rig.set(18.42);
  assert.equal(mesh.material.depthWrite,false);
  assert.equal(mesh.material.depthTest,true);
  assert.equal(mesh.material.blendDst,T.SrcColorFactor);
  for(const [id,model] of data.models.entries()){
    const look=wardrobe(id,data.models);
    const q=new T.Quaternion(),dual=new T.Quaternion(),p=new T.Vector3();
    const sawLift=[false,false];
    const bind=[];
    for(let j=0;j<2*data.walk;j++){
      const a={id,walk:1,travel:(j/(2*data.walk)-look.phase)*look.stride};
      sample(data,look,pose,0,a,-1);
      put(model,a);
      assert.equal(mesh.count,1);
      assert.equal(get('strength').y,0);
      for(const [i,key] of ['L','R'].entries()){
        const low=Math.max(0,pose[count+4*i+1]);
        assert.equal(get('knee'+key).w,low);
        if(low>.035)sawLift[i]=true;
        for(const [k,part] of ['foot','front'].entries()){
          // Invert the per-bone dual quaternion to test the material
          // point on the shoe, independently of its moving world frame.
          const b=12+i*8+k,offset=8*b;
          q.fromArray(pose,offset);
          const s=2/q.lengthSq();
          dual.fromArray(pose,offset+4).multiply(q.conjugate());
          const marker=get(part+key);
          assert.ok(marker.w>.03&&marker.w<.07);
          p.set(marker.x-s*dual.x,marker.y-s*dual.y,marker.z-s*dual.z).applyQuaternion(q.normalize());
          if(!j)bind[b]=p.clone();
          assert.ok(p.distanceTo(bind[b])<1e-6,model.style+' detached '+part+key);
        }
        assert.ok(bind[13+8*i].z>bind[12+8*i].z+.095);
      }
    }
    assert.deepEqual(sawLift,[true,true]);
  }
});

test('sun, long casts, fixtures, culling and the transition to indoor contact',()=>{
  const model=data.models[0],a={id:0,walk:1,travel:12};
  sample(data,wardrobe(0,data.models),pose,0,a,-1);
  rig.set(12);
  put(model,a);
  assert.ok(get('strength').y>0&&get('strength').y<1);
  assert.equal(cast.count,1);
  rig.solar=0;
  put(model,a);
  assert.equal(get('strength').y,0);
  assert.equal(cast.count,0);
  rig.solar=1;
  for(const extra of [{matrix:mat},{bench:true,seat:1},{service:true}]){
    put(model,{...a,...extra});
    assert.equal(get('strength').z,0);
    assert.deepEqual(get('footL').toArray(),Array.from(pose.slice(count,count+4)));
    assert.deepEqual(get('footR').toArray(),Array.from(pose.slice(count+4)));
    if(extra.matrix)assert.equal(cast.count,0);
  }
  put(model,a,59);
  assert.equal(mesh.visible,false);
});
