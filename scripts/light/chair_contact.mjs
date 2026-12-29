// Optional support measurement. Trace the same points against two copies
// of the captured room, removing exactly the indexed sweater triangles.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {gunzipSync} from 'node:zlib';
import {execFileSync} from 'node:child_process';
import * as T from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import {chairReceivers} from './chair_receivers.mjs';
import {knitGeometry} from '../../src/breakfast/worn.js';

const root=resolve(process.argv[2]),exe=resolve(process.argv[3]);
const path=name=>resolve(root,name);
function load(file){
  const b=readFileSync(path(file));
  return new Float32Array(b.buffer,b.byteOffset,b.byteLength/4);
}
const meta=JSON.parse(readFileSync(path('meta.json')));
const bytes=gunzipSync(readFileSync('public/chaircast/boatneck.bin'));
const cloth=knitGeometry(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
const index=cloth.index.array;
const tag=meta.refinements.find(row=>row.count===cloth.attributes.position.count);
assert.ok(tag,'Missing pullover receiver range');
const pts=load('pts.bin'),tri=load('tri.bin');
let first=-1;
for(let i=0;i<tri.length;i+=15){
  let j=0;
  for(;j<9;j++)if(tri[i+j]!==pts[6*(tag.start+index[Math.floor(j/3)])+j%3])break;
  if(j===9){first=i;break}
}
assert.ok(first>=0,'Garment offset');
for(let i=0;i<index.length;i++)for(let j=0;j<3;j++){
  const coordinate=tri[first+15*Math.floor(i/3)+3*(i%3)+j];
  assert.equal(coordinate,pts[6*(tag.start+index[i])+j]);
}
const last=first+index.length*5;
const bare=new Float32Array(tri.length-last+first);
bare.set(tri.subarray(0,first));
bare.set(tri.subarray(last),first);
writeFileSync(path('chair-bare.bin'),bare);

// Recover and validate every chair receiver. Limit the comparison to
// surfaces facing the nearest cloth point within 60 degrees.
const {chair,start,end}=chairReceivers(pts);
assert.equal(end,tag.start);
const tree=new MeshBVH(cloth),p=new T.Vector3(),n=new T.Vector3(),v=new T.Vector3();
const boundaries=[0,.005,.025,.05,.1,.2,.4];
const rows=boundaries.slice(1).map(()=>[]);
let k=start;
for(const mesh of chair.children){
  const {position,normal}=mesh.geometry.attributes;
  for(let i=0;i<position.count;i++,k++){
    p.fromBufferAttribute(position,i);
    const result=tree.closestPointToPoint(p);
    const face=v.copy(result.point).sub(p).normalize().dot(n.fromBufferAttribute(normal,i).normalize());
    p.applyMatrix4(chair.matrix);
    assert.ok(p.distanceTo(v.fromArray(pts,k*6))<2e-6,'Chair surface mismatch');
    if(face<.5||result.distance>=boundaries.at(-1))continue;
    const row=boundaries.findIndex(d=>d>result.distance)-1;
    rows[row].push(...pts.subarray(k*6,k*6+6));
  }
}
const samples=Float32Array.from(rows.flat());
writeFileSync(path('chair.pts'),samples);
const paths=Number(process.env.CHAIR_SPP||2048);
function solve(name,source){
  const file='chair-'+name+'.lit';
  execFileSync(exe,[path(source),path('chair.pts'),path(file),'--spp',String(paths),'--bounces','5',
    '--seed','187','--portal','-3.85','0.055','3.85','2.692','-3.786','--sun',...meta.suns[0].map(String)],{stdio:'inherit'});
  const q=load(file);assert.equal(q.length,9*samples.length/6);
  let i=0;
  return rows.map(points=>{
    assert.ok(points.length>0);
    const sums=[0,0,0];
    for(let j=0;j<points.length/6;j++)for(let h=0;h<3;h++)sums[h]+=.2126*q[i++]+.7152*q[i++]+.0722*q[i++];
    return sums;
  });
}
const open=solve('clear','chair-bare.bin');
const worn=solve('covered','tri.bin');
const report=rows.map((row,i)=>{
  const [sky,bounce,lamps]=worn[i].map((x,j)=>x/open[i][j]);
  return {fromMM:1000*boundaries[i],toMM:1000*boundaries[i+1],count:row.length/6,sky,bounce,lamps};
});
console.table(report);
assert.ok(report[0].sky<.15&&report[0].lamps<.15&&report[0].bounce<.15);
assert.ok(report.at(-1).sky>.85);
for(let i=1;i<5;i++)assert.ok(report[i].sky>report[i-1].sky);
writeFileSync(path('chair-contact.json'),JSON.stringify({paths,report},null,2));
