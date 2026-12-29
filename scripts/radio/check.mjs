import {strict as assert} from 'node:assert';
import * as T from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {createSurfaces} from '../../src/surfaces/index.js';
import {finishes} from '../../src/home/shell.js';
import {createNightstand} from '../../src/radio/index.js';
import {surfaceSet,layout} from '../../src/light/layout.js';
import {TOP} from '../../src/radio/stand.js';

const loader={load:()=>new T.Texture()};
const assets={loader,surface:createSurfaces(loader)};
const m=finishes(assets.surface);
const kit=createNightstand(assets,m);
const {cabinet,books,tuner,lamp,spectacles}=kit.assemblies;
const {room,update}=kit;
room.updateMatrixWorld(true);
let triangles=0,vertices=0;
const materials=new Set(),points=new Map();
room.traverse(o=>{
  if(!o.isMesh)return;
  const g=o.geometry;
  triangles+=(g.index?.count??g.attributes.position.count)/3;
  vertices+=g.attributes.position.count;
  materials.add(o.material);
  for(const name of ['normal','position','uv']){
    const a=g.attributes[name];
    assert(a&&a.count===g.attributes.position.count&&a.array.every(Number.isFinite),name+' in '+o.name);
  }
});
const own=[...materials].filter(mat=>!Object.values(m).includes(mat));
assert(triangles<37000&&own.length<=12);
const bounds=o=>new T.Box3().setFromObject(o,true);
const all=bounds(room);
assert(all.min.x>=-.333&&all.max.x<=.333);
assert(all.min.y>=-1e-7&&all.max.y<=1.30);
assert(all.min.z>=0&&all.max.z<=.545);
const epsilon=8e-7;
const near=(a,b,why,tol=epsilon)=>assert(Math.abs(a-b)<tol,why+' discrepancy '+(a-b));
let contacts=0;
function seat(item,plane,value){
  // Check the bottom surface, projected stability and contact over solid stock.
  const a=bounds(item);
  near(a.min.y,value,item.name+' above support');
  if(plane){
    const b=bounds(plane);near(b.max.y,value,plane.name+' height');
    const origin=a.getCenter(new T.Vector3());origin.y=value+.001;
    const hits=new T.Raycaster(origin,new T.Vector3(0,-1,0),0,.01).intersectObject(plane,true);
    assert(hits.length,item.name+' misses support '+plane.name);
    near(hits[0].point.y,value,item.name+' off-center contact');
  }
  contacts++;
}
for(const foot of cabinet.pads)seat(foot,null,0);
for(const item of [...tuner.pads,lamp.pad,...spectacles.frames,...spectacles.bends,books.sleeve])seat(item,cabinet.top,TOP);
let below=cabinet.base;
for(const book of books.books){
  seat(book,below,bounds(below).max.y);below=book;
}
// A zero-width result here indicates contact or crossing, never clearance.
// Strip off labels and UVs and transform every primitive before BVH tests.
function surface(group){
  if(points.has(group))return points.get(group);
  const parts=[];
  group.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const g=new T.BufferGeometry();
    const src=mesh.geometry.index?mesh.geometry.toNonIndexed():mesh.geometry;
    g.setAttribute('position',src.attributes.position.clone());g.applyMatrix4(mesh.matrixWorld);parts.push(g);
  });
  const g=mergeGeometries(parts);g.boundsTree=new MeshBVH(g);
  points.set(group,g);return g;
}
const identity=new T.Matrix4();
function gap(a,b){
  const hit=surface(a).boundsTree.closestPointToGeometry(surface(b),identity);
  return hit.distance;
}
const objects=[books.sleeve,tuner.g,lamp.g,spectacles.g];
const separationMm=[];
for(let i=0;i<objects.length;i++)for(let j=0;j<i;j++){
  const a=objects[i],b=objects[j],delta=gap(a,b);
  assert(delta>=.005,'overlap '+a.name+' / '+b.name+' '+delta);
  separationMm.push(Math.round(delta*10000)/10);
}
for(const item of [tuner.g,lamp.g,spectacles.g,books.sleeve]){
  near(gap(item,cabinet.top),0,item.name+' contact',2e-6);
}
// Test all 12 hours and many arbitrary fractional positions, including both
// sides of midnight. The second hand follows scenario time under acceleration.
const stable=()=>layout(surfaceSet(room),58).hash;
const hash=stable();
const p=new T.Vector3(),hands=tuner.hands;
const dir=new T.Vector3(0,1,0);
let timeChecks=0;
for(let sec=-7200;sec<90000;sec+=37){
  const hour=sec/3600;
  update(hour,Boolean(sec&1),.5,sec);
  room.updateMatrixWorld(true);
  [hands.hour,hands.minute,hands.second].forEach((hand,i)=>{
    p.copy(dir).applyQuaternion(hand.quaternion);
    const angle=2*Math.PI*sec/[43200,3600,60][i];
    near(p.x,Math.sin(angle),hand.name+' x',1e-9);
    near(p.y,Math.cos(angle),hand.name+' y',1e-9);
    timeChecks++;
  });
}
assert(stable()===hash,'dynamic parts invalidated transport');
const maxPower=lamp.globe.material.emissiveIntensity*2;
update(22,false,0,4);near(lamp.globe.material.emissiveIntensity,0,'off');
near(tuner.lamp.material.emissiveIntensity,0,'pilot off');
update(6.3,true,1,12);near(lamp.globe.material.emissiveIntensity,maxPower,'on');
assert(tuner.lamp.material.emissiveIntensity>0);
const face=room.getObjectByName('Clock face'),glass=face.parent.children.find(o=>o.material?.transparent);
for(const hand of [hands.hour,hands.minute,hands.second]){
  const a=boundsInFrame(hand,face.parent);
  assert(a.min.z>face.position.z+.0003&&a.max.z<glass.position.z-.0003);
}
function boundsInFrame(o,frame){
  const b=new T.Box3();
  o.traverse(m=>{
    if(!m.isMesh)return;
    const matrix=frame.matrixWorld.clone().invert().multiply(m.matrixWorld);
    const pos=m.geometry.attributes.position;
    for(let i=0;i<pos.count;i++)b.expandByPoint(p.fromBufferAttribute(pos,i).applyMatrix4(matrix));
  });
  return b;
}
console.log({triangles,vertices,newMaterials:own.length,contacts,separationMm,timeChecks,hash});

// Group every physically touching pair into a common island, including the
// small hinge pins and the clock crystal. Ignore no detached geometry.
const nodes=[];
room.traverse(o=>{if(o.isMesh)nodes.push(o)});
const groups=nodes.map((_,i)=>i),boxes=nodes.map(bounds);
const getIndex=i=>groups[i]===i?i:(groups[i]=getIndex(groups[i]));
let tests=0;
for(let i=0;i<nodes.length;i++){
  const zone=boxes[i].clone().expandByScalar(.00002);
  for(let j=0;j<i;j++){
    if(!zone.intersectsBox(boxes[j])||getIndex(i)===getIndex(j))continue;
    tests++;
    if(gap(nodes[i],nodes[j])<.00002)groups[getIndex(i)]=getIndex(j);
  }
}
const islands=new Map();
for(let i=0;i<nodes.length;i++){
  const k=getIndex(i);
  if(!islands.has(k))islands.set(k,[]);
  islands.get(k).push(i);
}
console.log('Components',nodes.length,tests,'tests',islands.size,'islands');
if(islands.size>1){
  for(const group of islands.values())if(group.length<40){
    console.warn(group.map(i=>[i,nodes[i].parent.name,nodes[i].name,boxes[i].getCenter(new T.Vector3()).toArray().map(n=>n.toFixed(5))]));
    let q=1,couple;
    for(const i of group)for(let j=0;j<nodes.length;j++){
      if(group.includes(j))continue;
      const delta=gap(nodes[i],nodes[j]);
      if(delta<q){q=delta;couple=[i,j,nodes[j].name]}
    }
    console.warn('shortest',couple,q);
  }
}
assert.equal(islands.size,1);
