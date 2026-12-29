import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {packArchitecture} from '../src/view/pack.js';

function scene(compact=true){
  const sections=Array.from({length:8},()=>new T.Group());
  const [hall,lido,flowers,plummet,cafe,workshop,archive,grafts]=sections;
  return {depot:{compact},intake:{group:hall},lido:{group:lido},flowers:{group:flowers},plummet:{group:plummet},
    ward:{cafe:{room:cafe},market:{workshop:{room:workshop},archive:{room:archive},grafts:{room:grafts}}}};
}
function object(material=new T.MeshStandardMaterial()){
  const g=new T.SphereGeometry(.3,18,16);
  const count=g.getAttribute('position').count;
  const rgb=Float32Array.from({length:count*3},(_,i)=>1.6*(i%31)/30);
  g.setAttribute('color',new T.BufferAttribute(rgb,3));
  g.setAttribute('archDiffuse',new T.BufferAttribute(new Uint8Array(count*4),4,true));
  return new T.Mesh(g,material);
}
test('Compact static architecture preserves positions, UVs, HDR colours and light charts',()=>{
  const app=scene(),mesh=object(),g=mesh.geometry;
  const {normal,color,position,uv,archDiffuse}=g.attributes;
  app.intake.group.add(mesh);
  app.ward.cafe.room.add(mesh.clone());
  packArchitecture(app);
  const n=g.getAttribute('normal'),c=g.getAttribute('color');
  assert.equal(g.attributes.position,position);
  assert.equal(g.attributes.uv,uv);
  assert.equal(g.attributes.archDiffuse,archDiffuse);
  assert(n.normalized&&n.array instanceof Int16Array);
  for(let i=0;i<n.array.length;i++){
    assert(Math.abs(n.array[i]/32767-normal.array[i])<=1/65534);
    assert(Math.abs(c.array[i]-color.array[i])<=1/2048);
  }
  if(typeof Float16Array!=='undefined')assert(c.array instanceof Float16Array);
  else assert.equal(c,color);
  packArchitecture(app);
  assert.equal(g.attributes.normal,n);
  assert.equal(g.attributes.color,c);
});

test('Full, transparent, non-static and non-architectural surfaces retain their buffers',()=>{
  const app=scene(false),mesh=object();
  const glass=object(new T.MeshPhysicalMaterial({transmission:.9}));
  const veil=object(new T.MeshStandardMaterial({transparent:true}));
  const animated=object();
  animated.geometry.attributes.normal.setUsage(T.DynamicDrawUsage);
  const home=object();
  app.home={room:new T.Group().add(home)};
  app.intake.group.add(mesh,veil,glass,animated);
  packArchitecture(app);
  assert(mesh.geometry.attributes.normal.array instanceof Float32Array);
  app.depot.compact=true;
  packArchitecture(app);
  for(const o of [veil,glass,animated,home])assert(o.geometry.attributes.normal.array instanceof Float32Array);
});
