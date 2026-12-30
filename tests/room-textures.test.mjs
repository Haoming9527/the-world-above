import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {homeTransfers} from '../src/view/return.js';

class Photo{
  constructor(w=1024,h=1024){
    this.width=this.naturalWidth=w;
    this.height=h;
    this.complete=true;
  }
}
const original=globalThis.HTMLImageElement;
before(()=>{globalThis.HTMLImageElement=Photo});
after(()=>{if(original)globalThis.HTMLImageElement=original;else delete globalThis.HTMLImageElement});

function apartment(){
  const scene=new T.Scene(),room=new T.Group();
  scene.add(room);room.position.y=54;
  const camera=new T.PerspectiveCamera();
  camera.position.y=54;
  const properties=new Map(),copied=[],warmed=[];
  const renderer={
    properties,capabilities:{maxTextureSize:2048},
    initTexture(t){
      warmed.push(t);
      properties.set(t,{__webglTexture:{}});
      const remove=()=>{properties.delete(t);t.removeEventListener('dispose',remove)};
      t.addEventListener('dispose',remove);
    },
    copyTextureToTexture(full,small,src,dst,level,out){
      assert.ok(properties.has(full));
      assert.deepEqual([src,dst,level,out],[null,null,2,0]);
      assert.deepEqual(small.image,{width:full.image.width>>2,height:full.image.height>>2});
      assert.ok(!small.source.dataReady&&full.source.dataReady);
      assert.equal(small.colorSpace,full.colorSpace);
      copied.push(full);
      this.initTexture(small);
    }
  };
  const photos=[];
  function photo(w,h){
    const t=new T.Texture(new Photo(w,h));
    t.colorSpace=T.SRGBColorSpace;t.needsUpdate=true;
    renderer.initTexture(t);photos.push(t);
    return t;
  }
  function mount(t,d=4){
    const face=new T.MeshStandardMaterial({map:t});
    const part=new T.Mesh(new T.PlaneGeometry(.4,.3),face);
    part.position.z=d;
    room.add(part);
    return face;
  }
  const user={flight:false,velocity:new T.Vector3()};
  const well={motor:{phase:'parked',target:0},aboard:()=>false};
  const app={settings:{compact:true},user,home:{room},camera,renderer,quay:{well},scene};
  return {app,well,user,camera,scene,renderer,photo,mount,copied,photos,properties};
}

test('Full devices skip all texture selection',()=>{
  assert.equal(homeTransfers({settings:{compact:false}}),undefined);
});

test('Mobile retains bedside, shared, dynamic, incomplete and small surfaces',()=>{
  const {app,scene,photo,mount,copied,photos,properties}=apartment();
  const shared=photo();
  scene.add(new T.Mesh(new T.PlaneGeometry(),new T.ShaderMaterial({uniforms:{albedo:{value:shared.clone()}}})));
  mount(shared);mount(photo(),.7);
  const small=photo(128,256);mount(small);
  const dynamic=photo();dynamic.onUpdate=()=>{};mount(dynamic);
  const pending=photo();pending.image.complete=false;mount(pending);
  const manual=photo();manual.generateMipmaps=false;mount(manual);
  const pane=photo();mount(pane).transparent=true;
  const active=photo(800,1195),a=mount(active),b=mount(active,6);
  b.emissiveMap=active;
  const tick=homeTransfers(app);
  tick(47);tick(48);
  assert.deepEqual(copied,[active]);
  assert.ok(!properties.has(active));
  assert.equal(a.map,b.emissiveMap);assert.equal(a.map,b.map);
  const smallMap=a.map;
  assert.equal(properties.size,photos.length);
  for(const distance of [41,39,43,41])tick(distance);
  assert.equal(a.map,smallMap);
  tick(35);
  assert.ok(!properties.has(smallMap)&&properties.has(active));
  assert.equal(b.map,active);assert.equal(b.emissiveMap,active);
  assert.equal(a.map,active);
});

test('One transfer per frame, with predictive flight and lift approaches',()=>{
  const {app,user,well,photo,mount,camera,copied}=apartment();
  const plates=[0,1,2].map(i=>{const t=photo();return {t,finish:mount(t,3+i)}});
  const full=()=>plates.filter(({t,finish})=>t===finish.map).length;
  const tick=homeTransfers(app);
  camera.position.z=250;user.flight=true;
  for(let i=0;i<3;i++){tick(250);assert.equal(full(),2-i)}
  assert.deepEqual(copied,plates.map(a=>a.t).reverse());
  user.velocity.z=300;tick(250);
  assert.equal(full(),0);
  user.velocity.z=-300;
  tick(250);assert.equal(full(),1);
  user.flight=false;camera.position.z=0;camera.position.y=2;
  well.motor.phase='moving';well.motor.target=1;
  tick(52);assert.equal(full(),0);
  well.aboard=()=>true;
  tick(52);assert.equal(full(),1);
  camera.position.y=54;
  tick(0);assert.equal(full(),2);
  tick(0);assert.equal(full(),3);
});
