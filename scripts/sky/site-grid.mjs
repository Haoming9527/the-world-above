import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {source,json} from '../tracks/survey.mjs';
import {elevation,sample} from '../../src/land/survey.js';
import {serviceCut} from '../../src/ways/grading.js';
import {R,C,L,wrap,clamp} from '../../src/base/space.js';
import {readPlan,plot} from '../../src/forest/plan.js';
import {supportRings,supportPlan} from '../../src/sky/anchors.js';
import {trees,species as estateSpecies} from '../../src/land/estate/trees.js';
import {GROVE} from '../../src/grove/index.js';
import {indexStreets,apronEdges} from '../../src/ways/survey.js';
import {alignments} from '../../src/ways/alignment.js';
import {vergeSites} from '../../src/ways/verges.js';

// Every primary lies well beyond the local harbour raster. Read the same
// compact height map and bridge embankment correction as the live shader.
const fetchBefore=globalThis.fetch;
globalThis.fetch=async url=>new Response(source(url.slice(1)));
const land=await elevation('ground').finally(()=>globalThis.fetch=fetchBefore);
serviceCut(land);
export const ground=(s,z)=>sample(land.values,land.w,land.n*(wrap(s,C)/C+.5),land.n*clamp(z/L+.5,0,1));
export const plan=supportPlan({height:ground});
export const rings=supportRings.map(([z])=>z);
export const near=(x,z,r)=>rings.some(c=>Math.abs(z-c)<r+520)&&Math.abs(wrap(x,C/12))<r+520;
const raw=p=>Uint8Array.from(source(p)).buffer;
const bridges=json('bridges');
const boundaries=apronEdges(alignments({bridges},ground));
export const streets=extra=>indexStreets(raw('network/streets.bin'),boundaries.concat(extra),raw('estate/steps.bin'),vergeSites);
function lines(){
  const {xy,addresses}=streets([]);
  const seen=new Set(),segments=[];
  for(let i=0;i<512*640;i++){
    const first=addresses[i]&0xffffff,count=addresses[i]>>>24;
    for(let j=0;j<count;j++){
      const ref=addresses[first+j],id=ref&0xfffff,r=((ref>>>20)&255)*.05,type=ref>>>28;
      if(seen.has(id))continue;
      seen.add(id);
      const [x,z,dx,dz]=xy.subarray(4*id,4*id+4);
      if(near(x,z,r+Math.hypot(dx,dz)))segments.push({x,z,dx:type>6?0:dx,dz:type>6?0:dz,r,type});
    }
  }
  return segments;
}
export const roads=lines();
export const trunks=[];
export const forest=readPlan(gunzipSync(source('forest/plots.bin')));
for(let i=0;i<forest.length;i++)if(forest[i]){
  const {s:x,z,radius,height,kind,w}=plot(i,forest[i]);
  if(!near(x,z,radius))continue;
  trunks.push({x,z,r:radius,id:i,h:height,trunk:[.34,.339,.364,.166][kind]*w});
}
for(let j=0;j<trees.byteLength;j+=6){
  const x=trees.getInt16(j,true)/3,z=trees.getInt16(j+2,true)/3;
  if(!near(x,z,11))continue;
  const species=estateSpecies[trees.getUint8(j+4)],size=trees.getUint8(j+5)/159;
  const spec=GROVE[species];
  trunks.push({x,z,r:spec.radius*size,id:'estate'+j,h:spec.height*size,trunk:spec.trunk*size});
}
export const rail=[];
for(const file of ['rim','express','bridges']){
  for(const {points,width=14} of file==='bridges'?bridges:[json(file)]){
    for(let i=1;i<points.length;i++){
      const [x,z]=points[i-1],dx=wrap(points[i][0]-x,C),dz=points[i][1]-z;
      rail.push({x,z,dx,dz,r:width/2+.4,type:file});
    }
  }
}
export const point=(x,z,o)=>Math.hypot(wrap(x-o.x,C),z-o.z)-o.r;
export function rect(x,z,b){
  const a=wrap(x-b.x,C),y=z-b.z;
  if(b.r!==undefined)return Math.hypot(a,y)-b.r;
  const t=Math.abs(a*b.c-y*b.s)-b.a,u=Math.abs(y*b.c+a*b.s)-b.b;
  return Math.min(0,Math.max(t,u))+Math.hypot(Math.max(0,t),Math.max(0,u));
}
export function segment(x,z,o){
  const a=wrap(x-o.x,C),b=z-o.z;
  const t=clamp((a*o.dx+b*o.dz)/Math.max(1e-6,o.dx*o.dx+o.dz*o.dz),0,1);
  return Math.hypot(a-o.dx*t,b-o.dz*t)-o.r;
}
export function readBarriers(path){
  if(!path)throw Error('Supply the barrier JSON written by scripts/sky/visit.mjs');
  const {barriers}=JSON.parse(fs.readFileSync(path));
  return barriers;
}
export function sector(x,z,r,barriers){
  const crop=(arr,dist)=>arr.filter(o=>dist(x,z,o)<r);
  return {tree:crop(trunks,point),street:crop(roads,segment),home:crop(barriers,rect),rail:crop(rail,segment)};
}

