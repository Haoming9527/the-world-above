import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {batchRoom} from '../src/light/batch.js';
import {depthLayer} from '../src/light/rigid.js';
import {packArchitecture} from '../src/view/pack.js';

function room(compact,counts,shop=false){
  const source=new T.Group();
  for(const [i,n] of counts.entries()){
    const material=new T.MeshStandardMaterial({vertexColors:true});
    if(shop&&i%2)material.shadowSide=T.DoubleSide;
    const geometry=new T.BufferGeometry(),p=new Float32Array(n*3);
    p[3]=1;p[p.length-2]=1;
    geometry.setAttribute('position',new T.BufferAttribute(p,3));
    geometry.setAttribute('normal',new T.BufferAttribute(new Float32Array(p.length).fill(.57735),3));
    geometry.setAttribute('color',new T.BufferAttribute(new Float32Array(p.length).fill(1.27),3));
    geometry.setIndex([0,1,n-1]);
    const mesh=new T.Mesh(geometry,material);
    mesh.position.set(1.23*i,.1,-.2);mesh.rotation.y=.15*i;
    if(i===2)mesh.scale.x=-1;
    source.add(mesh);
  }
  const {group}=batchRoom(source,undefined,{
    compact,material:m=>m,
    fill(_,g){
      const n=g.attributes.position.count;
      g.setAttribute('chartUV',new T.BufferAttribute(new Float32Array(n*2).fill(-1),2));
      g.setAttribute('gi0',new T.BufferAttribute(Uint8Array.from({length:n*3},(_,i)=>i*3),3,true));
    }
  });
  if(shop){
    const empty=()=>({room:new T.Group()});
    const app={depot:{compact:true},ward:{cafe:{room:source},
      market:{workshop:empty(),archive:empty(),grafts:empty()}}};
    for(const name of ['intake','lido','flowers','plummet'])app[name]={group:new T.Group()};
    packArchitecture(app);
  }
  source.updateMatrixWorld();
  const surfaces=group.children.filter(o=>!o.userData.depthOnly);
  const shadows=group.children.filter(o=>o.userData.depthOnly);
  return {surfaces,shadows};
}

// Resolve each material's draw range and compare it with its own original
// geometry. Then verify that the ranges partition each depth draw exactly.
function verify(full,compact){
  const ranges=new Map(compact.shadows.map(o=>[o.geometry.index,[]]));
  assert.equal(full.surfaces.length,compact.surfaces.length);
  for(const [i,mesh] of compact.surfaces.entries()){
    const a=full.surfaces[i].geometry,b=mesh.geometry;
    const {start,count}=b.drawRange;
    assert.equal(count,a.index.count);
    assert.ok(a.boundingSphere.equals(b.boundingSphere));
    const base=b.index.getX(start)-a.index.getX(0);
    for(let j=0;j<count;j++)assert.equal(b.index.getX(start+j),base+a.index.getX(j));
    const page=compact.shadows.find(o=>o.geometry.index===b.index);
    assert.equal(page.material.side,mesh.material.shadowSide??mesh.material.side);
    assert.equal(page.geometry.attributes.position,b.attributes.position);
    assert.deepEqual(Object.keys(page.geometry.attributes),['position']);
    assert.equal(page.layers.mask,1<<depthLayer);
    assert(page.castShadow&&!mesh.castShadow);
    const prior=full.shadows.find(o=>o.material.side===page.material.side);
    assert(page.geometry.boundingSphere.equals(prior.geometry.boundingSphere));
    ranges.get(b.index).push([start,count]);
    for(const [key,attr] of Object.entries(a.attributes)){
      const next=b.attributes[key],offset=base*attr.itemSize;
      assert.equal(attr.normalized,next.normalized);
      assert.equal(attr.itemSize,next.itemSize);
      assert.deepEqual(attr.array,next.array.subarray(offset,offset+attr.array.length));
    }
  }
  for(const [index,sections] of ranges){
    let end=0;
    for(const [start,size] of sections.sort((a,b)=>a[0]-b[0])){
      assert.equal(start,end);
      end+=size;
    }
    assert.equal(end,index.count);
  }
}

test('Compact rooms share positions and triangles while retaining bounds and hit locations',()=>{
  const counts=[4,7,9,8,14,5];
  const full=room(false,counts),compact=room(true,counts);
  verify(full,compact);
  const ray=new T.Raycaster(new T.Vector3(.1,.3,2),new T.Vector3(0,0,-1));
  const hits=group=>ray.intersectObjects(group.surfaces)
    .map(o=>[group.surfaces.indexOf(o.object),o.distance,...o.uv.toArray()]);
  assert(hits(full).length>0);
  assert.deepEqual(hits(full),hits(compact));
  assert.equal(new Set(compact.surfaces.map(o=>o.geometry.index)).size,1);
  assert.equal(new Set(full.surfaces.map(o=>o.geometry.index)).size,counts.length);
});

test('Shop packing retains original small finishes, light coefficients and one buffer per packed attribute',()=>{
  const counts=[24,24,225,225,24,24,100,100,24,24,224,224,24,24,24,24];
  const full=room(false,counts,true),compact=room(true,counts,true);
  verify(full,compact);
  assert.equal(compact.shadows.length,4);
  for(const key of ['normal','color','gi0']){
    const buffers=new Set(compact.surfaces.map(o=>o.geometry.attributes[key]));
    assert.equal(buffers.size,4);
  }
  assert(compact.surfaces[0].geometry.attributes.normal.array instanceof Float32Array);
  assert(compact.surfaces[2].geometry.attributes.normal.array instanceof Int16Array);
});

test('WebGL2 index pages leave 0xffff unused and retain large 32-bit meshes',()=>{
  const counts=[65435,100,101,65536,104];
  const compact=room(true,counts),full=room(false,counts);
  verify(full,compact);
  const [a,b,c,large]=compact.surfaces.map(o=>o.geometry.index);
  assert.equal(a,b);
  assert.notEqual(a,c);
  assert(a.array instanceof Uint16Array);
  assert.equal(Math.max(...a.array),65534);
  assert(large.array instanceof Uint32Array);
});

test('A small assembly still casts directly from its ordinary finish meshes',()=>{
  const compact=room(true,[4,8,12]);
  assert.equal(compact.shadows.length,0);
  for(const mesh of compact.surfaces){
    assert(mesh.castShadow);
    assert.equal(mesh.geometry.index.count,3);
    assert.equal(mesh.geometry.drawRange.count,Infinity);
  }
});

test('Cutout and displaced finishes still cast through their own materials',()=>{
  const source=new T.Group(),direct=[];
  for(let i=0;i<8;i++){
    const material=new T.MeshStandardMaterial();
    if(i===1)material.alphaTest=.5;
    if(i===3)material.alphaToCoverage=true;
    if(i===6)material.displacementMap=new T.Texture();
    if(i===1||i===3||i===6)direct.push(material);
    source.add(new T.Mesh(new T.BoxGeometry(),material));
  }
  const {group}=batchRoom(source,undefined,{compact:true,material:m=>m,fill(){}});
  const casters=group.children.filter(o=>o.castShadow);
  const combined=casters.filter(o=>o.userData.depthOnly);
  assert.equal(combined.length,1);
  assert.equal(combined[0].geometry.index.count,5*36);
  assert.deepEqual(casters.filter(o=>!o.userData.depthOnly).map(o=>o.material),direct);
  for(const o of casters.filter(o=>!o.userData.depthOnly)){
    assert.equal(o.geometry.index.count,36);
    assert.equal(o.geometry.drawRange.count,Infinity);
    assert.notEqual(o.geometry.index,combined[0].geometry.index);
  }
});
