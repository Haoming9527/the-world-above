// Decode the shipped mesh using the same Meshopt path as GLTFLoader.
// No GPU or canvas is required for the contact and dimensions tests.
import * as T from 'three';
import {strict as assert} from 'node:assert';
import {readFileSync} from 'node:fs';
import {MeshBVH} from 'three-mesh-bvh';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {createSurfaces} from '../../src/surfaces/index.js';
import {finishes} from '../../src/home/shell.js';
import {createArrival} from '../../src/arrival/index.js';

const file=readFileSync(process.argv[2]||new URL('../../public/arrival/orchard.glb',import.meta.url));
assert.equal(file.readUInt32LE(0),0x46546c67);
assert.equal(file.readUInt32LE(4),2);
assert.equal(file.readUInt32LE(8),file.length);
assert.ok(file.length<=1_600_000);
const length=file.readUInt32LE(12);
const spec=JSON.parse(file.subarray(20,20+length));
const bytes=file.subarray(28+length);
const slice=v=>bytes.subarray(v.byteOffset,v.byteOffset+v.byteLength);
await MeshoptDecoder.ready;
function decode(id) {
  const attr=spec.accessors[id];
  const cp=spec.bufferViews[attr.bufferView].extensions.EXT_meshopt_compression;
  const read=new Uint8Array(cp.count*cp.byteStride);
  MeshoptDecoder.decodeGltfBuffer(read,cp.count,cp.byteStride,slice(cp),cp.mode,cp.filter);
  const data=cp.mode==='TRIANGLES'?new Uint16Array(read.buffer):new Float32Array(read.buffer);
  assert.ok(data.every(Number.isFinite));
  return new T.BufferAttribute(data,data.length/attr.count);
}
async function loadGLB(url) {
  assert.equal(url,'/arrival/orchard.glb');
  const group=new T.Group();
  for(const item of spec.meshes){
    const p=item.primitives[0], a=p.attributes;
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',decode(a.POSITION));
    geo.setAttribute('normal',decode(a.NORMAL));
    geo.setAttribute('uv',decode(a.TEXCOORD_0));
    geo.setIndex(decode(p.indices));
    const src=spec.materials[p.material];
    const mat=new T.MeshStandardMaterial({name:src.name});
    mat.userData=src.extras;
    for(const [name,info] of [['normalMap',src.normalTexture],['map',src.pbrMetallicRoughness.baseColorTexture]]) {
      if(!info)continue;
      const {scale,offset}=info.extensions.KHR_texture_transform;
      const [x,y,w,h]=src.extras.panel;
      assert.deepEqual(scale,[1/w,1/h]);
      assert.deepEqual(offset,[-x/w||0,-y/h||0]);
      const idx=spec.textures[info.index].extensions.EXT_texture_webp.source;
      const image=slice(spec.bufferViews[spec.images[idx].bufferView]);
      assert.equal(image.toString('ascii',8,12),'WEBP');
      mat[name]=new T.Texture();
      if(name==='map')mat[name].colorSpace=T.SRGBColorSpace;
    }
    const mesh=new T.Mesh(geo,mat);
    mesh.name=item.name;
    group.add(mesh);
  }
  return group;
}

const surface=createSurfaces({load:()=>new T.Texture()});
const finishesInUse=finishes(surface);
const shared=new Set(Object.values(finishesInUse));
const all=await createArrival({surface,loadGLB},finishesInUse);
const extra=new Set();
const parts=[];
const shoes=new Map();
const vec=new T.Vector3();
const bounds=new T.Box3();
all.updateMatrixWorld(true);
let count=0;
all.traverse(m=>{
  if(!m.isMesh)return;
  if(!shared.has(m.material))extra.add(m.material);
  assert.ok(m.castShadow && m.receiveShadow);
  assert.equal(m.material.isMeshStandardMaterial,true);
  if(m.material.map)assert.equal(m.material.map.colorSpace,T.SRGBColorSpace);
  if(m.material.normalMap)assert.equal(m.material.normalMap.colorSpace,T.NoColorSpace);
  const g=m.geometry.clone().applyMatrix4(m.matrixWorld);
  const pos=g.attributes.position, normals=g.attributes.normal;
  const num=g.index?.count||pos.count;
  assert.equal(pos.count,normals.count);
  assert.equal(pos.count,g.attributes.uv.count);
  for(const attr of [pos,normals,g.attributes.uv])assert.ok(attr.array.every(Number.isFinite));
  for(let j=0;j<pos.count;j++) {
    const p=vec.fromBufferAttribute(pos,j);
    bounds.expandByPoint(p);
    if(p.y<.08)assert.ok(p.z>.03-1e-6,m.name);
    const n=vec.fromBufferAttribute(normals,j);
    assert.ok(Math.abs(n.length()-1)<.002,m.name);
  }
  count+=num/3;
  const bvh=new MeshBVH(g,{indirect:true,maxLeafSize:8});
  g.boundsTree=bvh;
  parts.push({index:parts.length,name:m.name,section:m.parent.name,geo:g,bvh,pos});
  if(['outsole','boot','insole','lining'].includes(m.name))shoes.set(m.name,g);
});
console.log('GLB',file.length,'bytes •',count,'triangles •',extra.size,'new materials');
console.log('extent (m)',bounds.min.toArray(),bounds.max.toArray());
assert.ok(count<=60000 && extra.size<=15);
assert.ok(bounds.min.x>=-.73001 && bounds.max.x<=.73001);
assert.ok(bounds.min.y>=-.00001 && bounds.max.y<=2.72);
assert.ok(bounds.min.z>=-.00001 && bounds.max.z<=.42501);

const identity=new T.Matrix4();
const seg=new T.Line3();
function part(name) {
  const found=parts.find(p=>p.name===name);
  assert.ok(found,name+' is missing');
  return found;
}

// A gap comparable to compressed cloth thickness is acceptable on the
// jacket. The hard metal links must thread through one another.
for(const [name,support,limit] of [
  ['coat','left shoulder',.54],
  ['coat','right shoulder',.54],
  ['hanger hook','jacket peg',.2],
  ['canvas','tote peg',.2],
  ['split ring','key peg',.2],
  ['key loop','split ring',.2],
  ['tag loop','split ring',.2],
  ['Old orchard • spare','key loop',.2],
  ['Thirty-eight • tool check','tag loop',.2],
  ['straw','hat shelf',.01],
]) {
  const a=part(name), b=part(support);
  const hit=a.bvh.closestPointToGeometry(b.geo,identity,{},{});
  const mm=hit.distance*1000;
  console.log(name,'on',support,mm.toFixed(3),'mm');
  assert.ok(mm>=0 && mm<limit);
  assert.equal(a.bvh.intersectsGeometry(b.geo,identity),false,name+' cuts through '+support);
}

const packed=spec.meshes.map(m=>part(m.name));
for(const [i,a] of packed.entries()){
  const {geo,pos}=a, n=geo.attributes.normal;
  const sum=new T.Vector3(), u=new T.Vector3(), v=new T.Vector3(), w=new T.Vector3();
  for(let k=0;k<geo.index.count;k+=3){
    const ia=geo.index.getX(k),ib=geo.index.getX(k+1),ic=geo.index.getX(k+2);
    u.fromBufferAttribute(pos,ia);
    v.fromBufferAttribute(pos,ib);
    w.fromBufferAttribute(pos,ic);
    const area=vec.crossVectors(u.sub(w),v.sub(w));
    assert.ok(area.lengthSq()>1e-15,a.name+' collapsed face');
    sum.fromBufferAttribute(n,ia).add(u.fromBufferAttribute(n,ib)).add(v.fromBufferAttribute(n,ic));
    assert.ok(area.dot(sum)>0,a.name+' inside-out normal');
  }
  // All triangles are tested, including nonadjacent triangles in
  // each sewn panel. Only the press studs pierce the base garment.
  for (const b of packed.slice(i)) {
    if(a.name==='coat' && b.name==='snaps')continue;
    const hit=a.bvh.bvhcast(b.bvh,identity,{intersectsTriangles(t1,t2,ia,ib){
      if(a===b && ia>=ib)return false;
      for(let j=0;j<3;j++)for(let k=0;k<3;k++){
        if(t1.points[j].equals(t2.points[k]))return false;
      }
      return t1.intersectsTriangle(t2,seg,true);
    }});
    assert.equal(hit,false,a.name+' cuts through '+b.name+' at '+seg.start.toArray());
  }
}

// Test seams after welding duplicate material and UV chart vertices.
function closed(parts,label) {
  const edges=new Map();
  let volume=0;
  for (const g of parts){
    const pos=g.attributes.position;
    const points=Array.from({length:pos.count},(_,i)=>new T.Vector3().fromBufferAttribute(pos,i));
    const keys=points.map(p=>p.toArray().join('/'));
    for(let i=0;i<g.index.count;i+=3){
      const ids=g.index.array.subarray(i,i+3);
      const [a,b,c]=Array.from(ids,j=>points[j]);
      volume+=a.dot(vec.crossVectors(b,c))/6;
      for(let j=0;j<3;j++){
        const first=keys[ids[j]], second=keys[ids[(j+1)%3]];
        const edge=first<second?first+':'+second:second+':'+first;
        const old=edges.get(edge)||[0,0];
        old[0]++;
        old[1]+=first<second?1:-1;
        edges.set(edge,old);
      }
    }
  }
  for(const [n,w] of edges.values()){
    assert.equal(n,2,label+' open seam');
    assert.equal(w,0,label+' winding');
  }
  assert.ok(volume>0,label+' signed volume');
  console.log(label,'closed volume',+(volume*1e6).toFixed(1),'mL');
}
closed(shoes.values(),'Clogs');
closed([part('straw').geo],'Straw shell');
const feet=[new T.Box3(),new T.Box3()];
const sole=shoes.get('outsole').attributes.position;
for(let i=0;i<sole.count;i++){
  const p=vec.fromBufferAttribute(sole,i);
  if(Math.abs(p.y)<1e-7)feet[+(p.x>.507)].expandByPoint(p);
}
for (const foot of feet){
  const extent=foot.getSize(vec);
  assert.ok(extent.x>.09 && extent.z>.19,'narrow footing');
  console.log('Floor contact spans',+(extent.x*1000).toFixed(1),'×',+(extent.z*1000).toFixed(1),'mm');
}
