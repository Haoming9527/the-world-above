import {GROVE} from '../../../src/grove/index.js';
import {plot,species,hash32,NX,NZ} from '../../../src/forest/plan.js';
import {clearance} from './trace.mjs';

function deckClearance({routes},s,z){
  let d=Infinity;
  for(const r of routes){
    const [u,v]=r.from(s,z);
    const t=Math.max(-u,u-r.length,0);
    d=Math.min(d,Math.hypot(t,Math.max(Math.abs(v)-r.radius,0)));
  }
  return d;
}
const ring=Array.from({length:32},(_,i)=>[Math.cos(2*Math.PI*i/32),Math.sin(2*Math.PI*i/32)]);
function test(site,paths,p){
  const {s,z,kind,w,height,radius:r}=p;
  const speciesName=species[kind];
  const trunk=GROVE[speciesName].trunk*w;
  const grade=site.height(s,z);
  if(grade<-.64||grade>2.77)return 'grade';
  const foot=trunk*3.21;
  const sink=.018+.448*GROVE[speciesName].trunk*p.h;
  if(ring.some(([u,v])=>site.height(s+u*foot,z+v*foot)<grade-sink+.01))return 'slope';
  if(deckClearance(site,s,z)<r+.87)return 'bridge';
  const margin=Math.max(4.12,kind===0?r*.55:r);
  if(clearance(paths,s,z)<margin)return 'walk';
  if(site.fixed.some(q=>Math.hypot(q.s-s,q.z-z)<r+q.r))return 'lamp';
  if(site.stems.some(q=>Math.hypot(q.s-s,q.z-z)<Math.max(2.44,.63*(q.r+r))))return 'tree';
  if(site.parcel.clearance(s,z)<3.18)return 'parcel';
  // Probe a second ring around large canopies outside the lot directory's
  // minimum apron width. A trunk may not overhang any surveyed frontage.
  for(const [u,v] of ring){
    if(site.parcel.clearance(s+u*.74*r,z+v*.74*r)<r*.26+.3)return 'edge';
    for(let f=1;f<=Math.ceil(margin/1.5);f++){
      const d=margin*f/Math.ceil(margin/1.5);
      if(site.street(s+u*d,z+v*d,.77)>=0)return 'lane';
    }
  }
  if(site.street(s,z,.78)>=0)return 'road';
  return {s,z,name:speciesName,h:height,r,trunk};
}
// Open lawns, bridge approaches and the sight lines to the two pebble
// beaches remain unplanted. These are along-bank station intervals in m.
const open=[[525,565],[664,707],[747,771],[855,887],[908,939],[954,973],[1075,1097],[1166,1202],[1220,1258],[1325,1362]];

export function recruit(site,paths){
  const roots=[],reject={};
  for(let row=NZ/2-141;row<NZ/2-46;row++)for(let col=NX/2-57;col<NX/2-11;col++){
    const id=row*NX+col;
    if(site.roots[id])continue;
    const p=plot(id,90),d=site.edge(p.z)-p.s;
    if(d<3.9||d>35||p.kind===1)continue;
    if(open.some(([a,b])=>-p.z>a&&-p.z<b))continue;
    let trial;
    const vigor=hash32(id+793811);
    for(let stage=15-(vigor%5);stage>=0;stage-=2){
      const code=80+stage;
      trial=test(site,paths,plot(id,code));
      if(typeof trial==='object'){
        roots.push({...trial,id,code,d});
        break;
      }
    }
    if(typeof trial==='string')reject[trial]=(reject[trial]||0)+1;
  }
  roots.sort((a,b)=>b.h-a.h);
  const kept=[],capacity=new Map();
  for(const p of roots){
    if(kept.some(q=>Math.hypot(q.s-p.s,q.z-p.z)<.626*(q.r+p.r)))continue;
    // The distant renderer aggregates four or more trees in a 4 × 4
    // compartment. Never fold a pre-existing tree into a new silhouette.
    const block=(p.id%NX&~3)+(Math.floor(p.id/NX)&~3)*NX;
    if(!capacity.has(block)){
      let count=0;
      for(let i=0;i<4;i++)for(let j=0;j<4;j++)if(site.roots[block+i+j*NX])count++;
      capacity.set(block,count?Math.max(0,3-count):16);
    }
    if(!capacity.get(block))continue;
    capacity.set(block,capacity.get(block)-1);
    kept.push(p);
  }
  return {roots:kept.sort((a,b)=>a.id-b.id),reject};
}
