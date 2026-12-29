/** Metric, mechanical and runtime checks for all six parked cycle finishes. */
import * as T from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import assert from 'node:assert/strict';
import { readFileSync,readdirSync,statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { assemble,DESIGNS } from '../../src/cycles/assembly.js';
import { createCycles,unpackCycles,CYCLE_PITCH } from '../../src/cycles/index.js';
import { CENTER,BB,BELT_TEETH,PITCH,pathLength,DRIVE_LINE } from '../../src/cycles/drive.js';
import { HUB,RADIUS,WHEELBASE,CONTACT } from '../../src/cycles/wheels.js';

const root=fileURLToPath(new URL('../../public/cycles/',import.meta.url));
const cache=readFileSync(join(root,'indirect.bin')), lighting=unpackCycles(cache);
const files=readdirSync(root);
const bytes=files.reduce((v,name)=>v+statSync(join(root,name)).size,0);
assert.ok(bytes<=600000,'Cycles exceed their compressed asset allowance.');
assert.throws(()=>unpackCycles(cache.subarray(0,-1)),/Incomplete/);
const report={bytes,levels:{},clearancesMM:{},factories:[]};
const near={};
const identity=new T.Matrix4();
const mm=n=>Math.round(n*1e5)/100;
const close=(a,b,e=1e-6)=>assert.ok(Math.abs(a-b)<e,a+' differs from '+b+' by more than '+e);

function part(position,index) {
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(position,3));
  geo.setIndex(index);
  geo.computeBoundingBox();
  geo.boundsTree=new MeshBVH(geo,{verbose:false});
  return geo;
}

// Preserve component identity here so a loose spoke or a brake line through
// a disc cannot be hidden by merging the object into one draw.
function sections(source) {
  const {geometry:g,ranges}=source;
  let cursor=0;
  const p=g.attributes.position,out={};
  for(const [i,[name,start]] of ranges.entries()){
    const end=ranges[i+1]?.[1]??p.count,faces=[];
    while(cursor<g.index.count&&g.index.array[cursor]<end)faces.push(g.index.array[cursor++]-start);
    assert.ok(faces.length>0 && faces.every(k=>k>=0 && k<end-start),name);
    out[name]=part(p.array.subarray(3*start,3*end),faces);
  }
  assert.equal(cursor,g.index.count);
  return out;
}

function groups(n) {
  const parent=Uint32Array.from({length:n},(_,i)=>i);
  const find=i=>i===parent[i]?i:parent[i]=find(parent[i]);
  const link=(a,b)=>{parent[find(a)]=find(b);};
  return {find,link};
}

// First find connected triangle islands. Then use exact surface separations
// across pieces including split-normal seams, bolts and printed markings.
function attachments(geometry,name) {
  const p=geometry.attributes.position,indices=geometry.index.array;
  const indexed=groups(p.count);
  for(let k=0;k<indices.length;k+=3){
    indexed.link(indices[k],indices[k+1]);
    indexed.link(indices[k+1],indices[k+2]);
  }
  const islands=new Map();
  for(const i of indices){
    const root=indexed.find(i);
    if(!islands.has(root))islands.set(root,{verts:new Map(),positions:[],triangles:[]});
    const item=islands.get(root);
    if(!item.verts.has(i)){
      item.verts.set(i,item.positions.length/3);
      item.positions.push(p.getX(i),p.getY(i),p.getZ(i));
    }
    item.triangles.push(item.verts.get(i));
  }
  const pieces=[...islands.values()].map(g=>part(g.positions,g.triangles));
  pieces.sort((a,b)=>a.boundingBox.min.x-b.boundingBox.min.x);
  const support=groups(pieces.length),gap=.00055;
  for(let i=0;i<pieces.length;i++) {
    const a=pieces[i],bound=a.boundingBox.clone().expandByScalar(gap);
    for(let j=i+1;j<pieces.length;j++) {
      const b=pieces[j];
      if(b.boundingBox.min.x>bound.max.x)break;
      if(!bound.intersectsBox(b.boundingBox)||support.find(i)===support.find(j))continue;
      // Planar decals have a zero-width box on one axis. Also query with
      // the receiving solid first to avoid losing near-coplanar pairs.
      const touches=(u,v)=>u.boundsTree.closestPointToGeometry(v,identity,{}, {},1e-8,Infinity).distance<=gap;
      if(touches(a,b)||touches(b,a))support.link(i,j);
    }
  }
  assert.equal(new Set(pieces.map((_,i)=>support.find(i))).size,1,'Unattached parts in '+name);
  return pieces.length;
}

function inspect(source,key) {
  const {geometry:g,coating}=source;
  const {position:p,normal:n,uv}=g.attributes;
  assert.equal(n.count,p.count);
  assert.equal(uv.count,p.count);
  assert.equal(coating.length,p.count);
  assert.equal(lighting.get(key).length,p.count,'Stale contact lighting for '+key);
  assert.ok(lighting.get(key).every(v=>v>=78));
  assert.ok(g.index.array instanceof Uint16Array,'Need 32-bit indices for '+key);
  close(g.boundingBox.min.y,0);
  const a=new T.Vector3(),b=a.clone(),c=a.clone(),sum=a.clone(),unit=a.clone();
  for(let i=0;i<p.count;i++){
    assert.ok(Number.isFinite(a.fromBufferAttribute(p,i).lengthSq()));
    close(unit.fromBufferAttribute(n,i).length(),1,.00006);
    // Texture gutters must survive normal quantization and filtered sampling.
    const s=uv.getX(i)*4-coating[i]%4,t=uv.getY(i)*4-(3-(coating[i]>>2));
    assert.ok(s>.046 && s<.954 && t>.046 && t<.954,'Swatch crossing in '+key);
  }
  const ix=g.index.array;
  for(let i=0;i<ix.length;i+=3){
    const u=ix[i],v=ix[i+1],w=ix[i+2];
    a.fromBufferAttribute(p,u);
    b.fromBufferAttribute(p,v).sub(a);
    c.fromBufferAttribute(p,w).sub(a);
    b.cross(c);
    sum.fromBufferAttribute(n,u).add(unit.fromBufferAttribute(n,v)).add(unit.fromBufferAttribute(n,w));
    assert.ok(b.length()>1e-12,'Collapsed triangle in '+key);
    assert.ok(b.normalize().dot(sum)>-.15,'Inverted smooth normal in '+key);
    assert.ok(coating[u]===coating[v]&&coating[u]===coating[w]);
  }
  const stats={vertices:p.count,triangles:ix.length/3};
  if(!process.argv.includes('--fast'))stats.connectedParts=attachments(g,key);
  return stats;
}

function fit(bike) {
  const parts={...near[bike],...near.dock};
  const log=report.clearancesMM[bike]={};
  const pair=(a,b,min,max)=>{
    const d=parts[a].boundsTree.closestPointToGeometry(parts[b],identity,{}, {},1e-8).distance*1000;
    assert.ok(d>=min && d<=max,a+' / '+b+' gap '+d+' mm outside '+min+'–'+max);
    log[a+' / '+b]=Math.round(d*100)/100;
  };
  const joined=(a,b)=>pair(a,b,0,.08);
  for(const side of ['front','rear']){
    const tyre=parts[side+' tyre'].boundingBox;
    close(tyre.min.y,0);
    close(tyre.max.y,HUB+RADIUS);
    close(tyre.getCenter(new T.Vector3()).z,side==='front'?0:WHEELBASE);
    pair(side+' tyre',side+' fender',7,13);
    pair(side+' rim',side+' caliper',2,19);
    pair(side+' rotor',side+' caliper',.2,.55);
    joined(side+' hub',side+' rotor');
    joined(side+' rim',side+' hub');
  }
  const seat=parts['leather sling'].boundingBox.getSize(new T.Vector3());
  close(seat.z,.260,.005);close(seat.x,.205,.005);
  const belt=parts['drive belt'].boundingBox;
  close(belt.max.x,DRIVE_LINE+.006);close(belt.min.x,DRIVE_LINE-.006);
  pair('front rotor','front fork',1,5);
  pair('rear rotor','rear triangle',3,10);
  pair('front tyre','front fork',6,13);
  pair('rear tyre','rear triangle',3,8);
  pair('drive belt','rear triangle',3,10);
  pair('drive belt','pedals',10,21);
  pair('sprockets','rear triangle',1,4);
  pair('rear rim','wheel lock',6,13);
  pair('rear tyre','wheel lock',6,13);
  pair('front tyre','conduit and tray',3,7);
  joined('saddle post and rails','leather sling');
  joined('front caliper','front fork');
  joined('rear caliper','rear triangle');
  joined('charge socket','axle coupler');
  close(parts['charge socket'].boundingBox.max.x,CONTACT);
  close(parts['axle coupler'].boundingBox.min.x,CONTACT);
  joined('front tyre','roller');
  if(bike==='market'){
    pair('front carrier','pedestal',11,22);
    pair('front carrier','front caliper',10,24);
    joined('front carrier','front fork');
    joined('headlight','front carrier');
  }else{
    joined('rear carrier','waxed pannier');
    joined('headlight','step and head');
  }
}

async function runtime(compact){
  const loaded=[];
  const loader={load(url){loaded.push(url);return new T.Texture();}};
  const {rack,bicycle}=await createCycles({loader,compact,cycleOcclusion:cache});
  assert.deepEqual(loaded.sort(),['c','e','n','rm'].map(k=>'/cycles/'+k+'.webp'));
  for(const path of loaded)assert.ok(files.includes(path.split('/').pop()));
  const row=rack(5),slots=row.userData.slots;
  assert.throws(()=>rack(0));assert.throws(()=>rack(1.5));
  assert.equal(slots.length,5);
  const bikes=Array.from({length:6},(_,i)=>bicycle(i));
  const level=(group,i=0)=>group.children[0].levels[i].object;
  const dock=level(row);
  assert.ok(dock.isInstancedMesh);
  assert.equal(dock.count,5);
  const m=new T.Matrix4();
  for(let i=0;i<slots.length;i++){
    const p=slots[i];
    close(p[0],(i-2)*CYCLE_PITCH);
    close(p[1],0);close(p[2],0);
    dock.getMatrixAt(i,m);close(m.elements[12],p[0]);
    bikes[i].position.fromArray(p);
    row.add(bikes[i]);
  }
  const bounds=new T.Box3().setFromObject(row);
  assert.ok(bounds.max.x<=CYCLE_PITCH*2.5&&bounds.min.x>=-CYCLE_PITCH*2.5);
  assert.ok(bounds.max.z<=1.54&&bounds.min.z>=-.46&&bounds.max.y<=1.15);
  close(bounds.min.y,0);
  assert.ok(bicycle()!==bikes[0]);
  assert.equal(level(bicycle(6)).geometry,level(bikes[0]).geometry);
  assert.equal(level(bicycle(-1)).geometry,level(bikes[5]).geometry);
  assert.equal(level(bikes[0]).geometry.attributes.position,level(bikes[2]).geometry.attributes.position);
  const colors=new Set();
  for(const bike of bikes){
    const mesh=level(bike);
    assert.equal(mesh.material,dock.material);
    assert.ok(mesh.material.isMeshStandardMaterial&&mesh.material.vertexColors);
    assert.equal(mesh.material.roughnessMap,mesh.material.metalnessMap);
    assert.equal(mesh.material.map.colorSpace,T.SRGBColorSpace);
    assert.equal(mesh.material.normalMap.colorSpace,T.NoColorSpace);
    colors.add(mesh.geometry.attributes.color);
  }
  assert.equal(colors.size,6);
  const camera=new T.PerspectiveCamera(),edge=compact?3.3:5.9;
  row.updateMatrixWorld(true);
  for(const group of [row,bikes[2]]){
    const lod=group.children[0];
    const actual=[.45,edge*.98,edge*1.02,edge*.92,edge*.82,7,25,100].map(d=>{
      camera.position.x=d;camera.updateMatrixWorld(true);
      lod.update(camera);
      assert.equal(lod.children.filter(c=>c.visible).length,1);
      return lod.getCurrentLevel();
    });
    assert.deepEqual(actual,[0,0,1,1,0,1,2,3]);
  }
  report.factories.push({compact,variants:colors.size,slots:slots.length,
    occupiedMM:bounds.getSize(new T.Vector3()).toArray().map(mm)});
}

close(Math.hypot(HUB-BB[1],WHEELBASE-BB[2]),CENTER,1e-10);
close(pathLength(CENTER),BELT_TEETH*PITCH,1e-10);
report.drive={centresMM:mm(CENTER),lengthMM:mm(pathLength(CENTER)),teeth:BELT_TEETH};
for(const id of DESIGNS)for(const level of [0,1,2]){
  const source=assemble(id,level),key=id+'-'+level;
  report.levels[key]=inspect(source,key);
  if(level===0)near[id]=sections(source);
}
fit('market');fit('courier');
await runtime(false);
await runtime(true);
console.log(JSON.stringify(report,null,2));
