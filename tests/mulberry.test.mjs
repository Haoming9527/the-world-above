import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as T from 'three';
import {HOME} from '../src/base/space.js';
import {pendant} from '../src/home/lantern.js';
import {finishes,shell} from '../src/home/shell.js';
import {createSurfaces} from '../src/surfaces/index.js';
import {acquire} from '../src/light/export.js';
import {illuminate} from '../src/light/interior.js';

function fixture(compact=false){
  const room=new T.Group();
  room.position.y=HOME;
  const surface=createSurfaces({load:()=>new T.Texture()},{compact});
  const m=finishes(surface),lamp=pendant(room,m,{surface});
  return {room,m,lamp,paper:lamp.getObjectByName('Mulberry'),globe:lamp.getObjectByName('night')};
}

test('The pendant meets the ceiling, seats the globe and registers each split bamboo course',()=>{
  const {room,lamp,m,paper,globe}=fixture();
  shell(room,m);
  room.updateMatrixWorld(true);
  const bounds=o=>new T.Box3().setFromObject(o,true);
  const rose=bounds(lamp.getObjectByName('fumed')),up=new T.Vector3(0,1,0);
  const ray=new T.Raycaster(rose.getCenter(new T.Vector3()),up);
  const ceiling=ray.intersectObject(room.getObjectByName('soffit'))[0].point.y;
  assert(rose.max.y>=ceiling&&rose.max.y-ceiling<.001);
  assert(bounds(globe).intersect(bounds(lamp.getObjectByName('enamel'))).getSize(new T.Vector3()).y>.02);

  const {position,uv,color}=paper.geometry.attributes,courses=new Set();
  const rims=lamp.children.filter(o=>o.material===m.dark).sort((a,b)=>a.position.y-b.position.y);
  for(let i=0;i<position.count;i++){
    // The dark vertices mark the physical crests, including the two lips.
    if(color.getX(i)>.8)continue;
    const course=32*uv.getY(i);
    assert(Number.isInteger(course));
    courses.add(course);
    if(course!==0&&course!==32)continue;
    const p=new T.Vector3().fromBufferAttribute(position,i).applyMatrix4(paper.matrixWorld);
    const ring=rims[course===0?0:1],{radius,tube}=ring.geometry.parameters;
    ring.worldToLocal(p);
    assert(Math.hypot(Math.hypot(p.x,p.y)-radius,p.z)<tube);
  }
  assert.equal(courses.size,33);
});

for(const compact of [false,true])test(`The ${compact?'compact':'full'} room keeps paper and globe on the same dimmer`,()=>{
  const {room,paper,globe}=fixture(compact);
  const centre=globe.getWorldPosition(new T.Vector3());
  // Install the actual fixture with zero irradiance to isolate emitted light.
  const {meta}=acquire(room,58,undefined,[]);
  const values=new Uint8Array(12*(meta.vertexCount+17*36*21));
  const cache=[meta,values,null,null,null,compact?null:new T.Texture()];
  cache.compact=compact;
  const state={gather:0,lamps:null},black={value:new T.Color(0)};
  const rig={uniforms:{uHour:{value:6.3},uNight:{value:.13},uFlux:black,uSkylight:black}};
  const light=illuminate({room,state},rig,cache,{uniforms:{}});
  const shade=light.fixed.copies.get(paper.material),bulb=light.fixed.copies.get(globe.material);
  const shader={...T.ShaderLib.standard,uniforms:{}};
  shade.onBeforeCompile(shader);
  assert(shader.defines.SHADE_CAVITY);
  assert.equal(shader.uniforms.lampGain,light.uniforms.lampGain);
  assert(centre.distanceTo(shader.uniforms.mulberryBulb.value)<1e-6);
  assert.equal(shade.userData.bakePower,.635);
  assert.equal(shade.normalMap,paper.material.normalMap);
  assert.equal(shade.normalMap.image.data.length,128*128*4);
  for(const [mode,gain] of [[null,.13],[false,0],[true,1],[null,.13]]){
    state.lamps=mode;light.update();
    assert.equal(shader.uniforms.lampGain.value,gain);
    assert.equal(shade.emissiveIntensity,1.74*gain);
    assert.equal(bulb.emissiveIntensity,2.85*gain);
  }
});
