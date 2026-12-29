// Check the actual lip chart and the bytes uploaded to the existing pose
// atlas. The coordinate decoder mirrors the one in the resident material.
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import * as T from 'three';
import {ExtendedTriangle} from 'three-mesh-bvh';
import {decodeResidents} from '../../src/residents/load.js';
import {whistleTarget,whistle} from '../../src/residents/whistle.js';
import {expression} from '../../src/residents/expression.js';
import {smooth,rng} from '../../src/base/space.js';

const header=await decodeResidents(await readFile(process.argv[2]||'public/residents/quay.bin'));
const model=header.models[63%header.models.length];
const original={...model.attributes};
const {data,detail,start,range,base}=whistleTarget(model);
const {position:p,finish,ids,lids,blend,uv}=model.attributes;
for(const [name,attr] of Object.entries(original)){
  assert.deepEqual(model.attributes[name].array.subarray(0,attr.array.length),attr.array);
}
for(const index of model.indices)assert(index.array.every(i=>i<base));
const bytes=new DataView(data.buffer);
const movement=new Map(),normal=new Map();
const all=Array.from({length:p.count},(_,i)=>i);
const rest=all.map(i=>new T.Vector3().fromBufferAttribute(p,i).multiplyScalar(1000));
const key=i=>rest[i].toArray().join();
const copies=new Map();
let duplicates=0;
for(const i of all){
  const v=i>=base?i-base+range:i-start;
  if(i<base&&(v<0||v>=range)||data[v*8+3]<128)continue;
  assert.equal(finish.getX(i)%16,0);
  assert.equal(ids.getX(i),5);
  assert(blend.getX(i)>.99);
  assert(Math.abs(rest[i].x)<60&&Math.abs(rest[i].y-1516.75)<32&&rest[i].z>72);
  const word=bytes.getUint32(v*8,true);
  const move=new T.Vector3(...[0,10,20].map(k=>((word>>>k&1023)-512)/48));
  const n=new T.Vector3(...[4,5,6].map(k=>data[8*v+k]-128));
  assert(Math.abs(n.length()-127)<1);
  normal.set(i,n.normalize());movement.set(i,move);
  const id=key(i);
  if(copies.has(id)){
    const j=copies.get(id);
    assert.deepEqual(move,movement.get(j));
    assert.deepEqual(normal.get(j),normal.get(i));
    assert.equal(finish.getX(i),finish.getX(j));
    for(let k=0;k<4;k++)assert.equal(blend.getComponent(i,k),blend.getComponent(j,k));
    for(let k=0;k<3;k++)assert.equal(lids.getComponent(i,k),lids.getComponent(j,k));
    if(uv.getX(i)!==uv.getX(j)||uv.getY(i)!==uv.getY(j))duplicates++;
  }else copies.set(id,i);
}
assert(duplicates>0);
const edges=new Map(),triangles=[];
function cross([a,b,c],points){
  return new T.Vector3().subVectors(points[b],points[a]).cross(new T.Vector3().subVectors(points[c],points[a]));
}
for(let k=0;k<detail.count;k+=3){
  const tri=Array.from(detail.array.subarray(k,k+3));
  if(!tri.some(i=>movement.has(i)))continue;
  triangles.push({tri,before:cross(tri,rest)});
  for(let j=0;j<3;j++){
    const a=tri[j],b=tri[(j+1)%3];
    if(!movement.has(a)&&!movement.has(b))continue;
    const x=key(a),y=key(b);
    if(!edges.delete(y+'/'+x)){
      assert(!edges.has(x+'/'+y),'Two triangles share a directed edge');
      edges.set(x+'/'+y,true);
    }
  }
}
assert.equal(edges.size,0,'Open edge on moving skin or the inner lip');
function intersections(points){
  const cells=[];
  for(const {tri} of triangles){
    if(!tri.some(i=>Math.abs(rest[i].x)<26&&Math.abs(rest[i].y-1517)<8&&rest[i].z>114))continue;
    const values=tri.map(i=>points[i]);
    const box=new T.Box3().setFromPoints(values);
    cells.push({box,t:new ExtendedTriangle(...values),keys:tri.map(key),tri});
  }
  cells.sort((a,b)=>a.box.min.x-b.box.min.x);
  const hits=[];
  for(let i=0;i<cells.length;i++){
    const a=cells[i];
    for(let j=i+1;j<cells.length&&cells[j].box.min.x<=a.box.max.x;j++){
      const b=cells[j];
      if(!a.box.intersectsBox(b.box)||a.keys.some(v=>b.keys.includes(v)))continue;
      if(a.t.intersectsTriangle(b.t))hits.push([a.tri,b.tri]);
    }
  }
  return hits;
}

const shape=(i,w,smile)=>{
  const signal=(1-smooth(0,.84,w))*Math.min(smile,1.16);
  const q=rest[i].clone().addScaledVector(movement.get(i)||zero,w);
  if(finish.getX(i)===16)q.addScaledVector(new T.Vector3().fromBufferAttribute(lids,i),1000*signal/header.lids);
  return q;
};
const zero=new T.Vector3(),inside=[...movement.keys()];
const sample=[...new Set(triangles.flatMap(t=>t.tri))],points=[];
const normals=new Map();
let minArea=1,peakTurn=0;
for(let step=0;step<=12;step++){
  const strength=step/12;
  for(const i of sample)points[i]=shape(i,strength,1.18);
  assert.equal(intersections(points).length,0,'Inner or outer lip faces crossed');
  for(const {tri,before} of triangles){
    const after=cross(tri,points);
    assert(before.dot(after)>0,'Inverted face at '+tri);
    minArea=Math.min(minArea,after.length()/before.length());
    peakTurn=Math.max(peakTurn,before.angleTo(after));
    if(step===12)for(const i of tri){
      if(!movement.has(i))continue;
      const id=key(i);
      if(!normals.has(id))normals.set(id,new T.Vector3());
      normals.get(id).add(after);
    }
  }
}
const deg=x=>+(x*180/Math.PI).toFixed(3);
const normalError=Math.max(...inside.map(i=>normal.get(i).angleTo(normals.get(key(i)))));
assert(deg(normalError)<.5,'Target normals diverged from the deformed skin');
function nearest(x,y,z){
  const point=new T.Vector3(x,y,z);
  const id=inside.reduce((a,b)=>rest[a].distanceTo(point)<rest[b].distanceTo(point)?a:b);
  assert(rest[id].distanceTo(point)<.11);
  return id;
}
const lower=nearest(0,1516.60,127.13),upper=nearest(0,1516.93,127.13);
const aperture=age=>shape(upper,whistle(age),0).y-shape(lower,whistle(age),0).y;
for(const age of [undefined,-1,0,1.689,2.1,Infinity,NaN])assert.equal(whistle(age),0);
assert(aperture(.086)>3&&aperture(1.543)>3);
assert(aperture(.73)>1&&aperture(.73)<aperture(.614)&&aperture(.73)<aperture(.843));
const actor={id:63,service:true,greet:.95};
const main=new Float32Array(6),active=main.slice();
const random=rng(63*15485863+1831);
random(.96,1.04);
const look={phase:random(0,1),breath:random(4.8,7.23),lids:random(3.13,5.53)};
let maxStep=0,blinks=0;
for(let j=0;j<1200;j++){
  const time=j/240,t=time%2,pressure=whistle(t);
  const a=expression(main,look,time,actor,true),b=expression(active,look,time,actor,true,pressure);
  for(const k of [0,2,3,4,5])assert.equal(main[k],active[k]);
  if(!pressure){assert.equal(a,b);assert.deepEqual(main,active)}
  assert(b>=a&&b<=1);
  if(pressure&&a===1){assert.equal(b,1);blinks++}
  maxStep=Math.max(maxStep,Math.abs(pressure-whistle(t-1/240)));
}
assert(maxStep<.08,'Abrupt change of pressure');
assert(blinks>0);
console.log({moving:movement.size,duplicates,openEdges:edges.size,extraVertices:p.count-base,
  extraTriangles:(detail.count-model.indices[0].count)/3,extendedAtlasBytes:data.length,
  minAreaRatio:+minArea.toFixed(3),peakNormalTurn:deg(peakTurn),normalErrorDeg:deg(normalError),
  apertureMM:[-1,.123,.73,1.015,1.689].map(t=>+aperture(t).toFixed(3)),maxStep,blinks});
