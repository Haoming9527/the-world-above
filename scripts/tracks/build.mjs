// Fit support stations between known pier reservations. The cost penalises
// unusual span lengths and additional bearings. A buffered street, ramp or
// quay crossing is a hard obstacle, including across the cylinder seam.
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { source,json,survey } from './survey.mjs';
import { C,clamp,toSHZ,wrap } from '../../src/base/space.js';
import { Alignment } from '../../src/railtime/index.js';

const processFile=new URL('../../src/tracks/supports.js',import.meta.url);
const sTable=survey();
const street=source('network/streets.bin');
const p=new Vector3(),cells=new Map();
const key=(x,z)=>x*8192+z;
function keep(a,b,r,kind) {
  let [x,z]=a;
  x=wrap(x,C);
  const dx=wrap(b[0]-x,C), dz=b[1]-z,l=dx*dx+dz*dz;
  const range=r+8;
  for(const shift of [0,-C,C]) {
    const u=x+shift;
    if(Math.min(u,u+dx)>C/2+range||Math.max(u,u+dx)<-C/2-range) continue;
    const seg={x:u,z,dx,dz,l,r,kind};
    for (let i=Math.floor((Math.min(u,u+dx)-range)/32); i<=Math.floor((Math.max(u,u+dx)+range)/32); i++) {
      for(let j=Math.floor((Math.min(z,z+dz)-range)/32); j<=Math.floor((Math.max(z,z+dz)+range)/32); j++) {
        const id=key(i,j);
        if(!cells.has(id)) cells.set(id,[]);
        cells.get(id).push(seg);
      }
    }
  }
}
for(let i=0;i<street.length;) {
  const n=street.readUInt16LE(i), r=street[i+2]/20; i+=4;
  let prev=null;
  for(let j=0;j<n;j++,i+=6) {
    const point=[street.readInt16LE(i)/3,street.readInt16LE(i+2)/3];
    if(prev)keep(prev,point,r,'street');
    prev=point;
  }
}
for(const b of json('bridges')) {
  for(let i=1;i<b.points.length;i++)keep(b.points[i-1],b.points[i],b.width/2+.45,b.id);
  if(b.ramp)for(let i=1;i<b.ramp.length;i++)keep(b.ramp[i-1],b.ramp[i],1.86,'ramp');
}
function nearest(x,z) {
  let d=99,kind='';
  const list=cells.get(key(Math.floor(x/32),Math.floor(z/32)));
  if (list) for(const s of list) {
    const a=x-s.x,b=z-s.z;
    const t=s.l?clamp((a*s.dx+b*s.dz)/s.l,0,1):0;
    const sep=Math.sqrt((a-s.dx*t)**2+(b-s.dz*t)**2)-s.r;
    if(sep<d){d=sep;kind=s.kind;}
  }
  return {d,kind};
}
function point(line,d,offset=0){
  return toSHZ(line.point(d,offset,0,p),p);
}
function target(line,x,lo,hi) {
  for(let j=0;j<40;j++) {
    const d=(lo+hi)/2;
    if(point(line,d).x<x)lo=d;else hi=d;
  }
  return (hi+lo)*.5;
}
function candidate(line,d,offset=0) {
  const p=point(line,d,offset), v=nearest(p.x,p.z);
  // The 2.2 by 2.7 m pier has a 1.74 m half diagonal. The moulded
  // plinth and radial contraction at high-level stops need a wider margin.
  const clear=v.d-2.05;
  return {d,offset,x:p.x,z:p.z,h:p.y,kind:v.kind,clear,cost:Infinity,prev:null};
}
function fit(line,d) {
  const mid=candidate(line,d);
  if(mid.clear>=0)return mid;
  for (const x of [1.35,-1.35,2.35,-2.35]) {
    const move=candidate(line,d,x);
    if(move.clear>=0)return move;
  }
  const left=[4.1,4.7,5.25].map(x=>candidate(line,d,-x)).find(p=>p.clear>-.46);
  const right=[4.1,4.7,5.25].map(x=>candidate(line,d,x)).find(p=>p.clear>-.46);
  if(left&&right) {
    mid.pair=[left.offset,right.offset];
    mid.clear=Math.min(left.clear,right.clear)+.46;
  }
  if(mid.pair)return mid;
  // A one-sided hammerhead carries the bridge beside parallel greenways
  // where the second leg of a portal frame would land on another street.
  for (const x of [3.15,-3.15,3.85,-3.85,4.55,-4.55,5.26,-5.26]) {
    const move=candidate(line,d,x);
    if(move.clear>=0)return move;
  }
  // Sealed, concrete-filled tubular supports in the narrow medians.
  for (let radius=2.6;radius<5.9;radius+=.2) for(const sign of [-1,1]) {
    const move=candidate(line,d,sign*radius);
    if(move.clear>-.82) {
      move.clear+=.82;
      move.slim=true;
      move.offset=+move.offset.toFixed(2);
      return move;
    }
  }
  return mid;
}

// At two long greenway crossings the available ground is a narrow median
// on one side. Route the arch reactions to three longitudinal piles, with
// the two secondary shafts following the small changes in median width.
function abutment(line,d,x){
  return [-3.2,3.2].map(shift=>{
    let best=null;
    for(let i=-45;i<=45;i++){
      const offset=+(x+i*.02).toFixed(3);
      if(Math.abs(offset)>6.15)continue;
      const trial=point(line,d+shift,offset);
      const margin=nearest(trial.x,trial.z).d;
      if(margin<1.09)continue;
      const score=Math.min(1.52,margin)-.18*Math.abs(offset-x);
      if(!best||score>best.score)best={score,offset};
    }
    if(!best)throw Error('No median available at '+(d+shift));
    return best.offset;
  });
}
function route(line,a,b) {
  const start=fit(line,a),end=fit(line,b);
  const options=[start];
  const n=Math.round((b-a)/1.1);
  for(let i=1;i<n;i++) {
    const d=a+(b-a)*i/n;
    const trial=fit(line,d);
    if(trial.clear>0)options.push(trial);
  }
  options.push(end);
  start.cost=0;
  for(let i=1;i<options.length;i++){
    const p=options[i];
    const cost=2+Math.max(0,1.8-p.clear)**2+2*Math.abs(p.offset)+(p.pair?5:0);
    for(let j=i-1;j>=0;j--){
      const q=options[j];
      const span=p.d-q.d;
      if(span<17&&j!==0&&i!==options.length-1)continue;
      if(span>188)break;
      const penalty=(span-34)**2*.029+Math.max(span-44,0)**2*.25;
      const score=q.cost+cost+penalty;
      if(score<p.cost){p.cost=score;p.prev=q;}
    }
  }
  if(!end.prev)throw Error('No pier solution '+line.route+' '+a+'..'+b);
  const list=[];
  for(let it=end;it!==start;it=it.prev)list.push(it);
  return list.reverse();
}

const lines={}, report={};
for(const id of ['express','rim']) {
  const input=json(id), line=lines[id]=new Alignment(id,input), d=[];
  const voids=[];
  for(const s of line.stations) {
    let supports=[-48,-16,16,48];
    if(id==='express'&&s.id==='east') supports=[-52,-14,16,48];
    if(id==='rim'&&s.id==='east') supports=[-48,-16,15,55];
    if(id==='rim'&&s.id==='harbor') supports=[-48,-16,16,54];
    for(const lift of supports)d.push(s.d+lift);
  }
  const bridges=[];
  if(id==='rim'){
    for (const s of [-157,-122,-87,90,122])d.push(target(line,s,-200,200));
    const a=target(line,258.5,233,273),b=target(line,342.2,320,350);
    d.push(a,b);voids.push([a,b]);bridges.push([a,b]);
    for(const t of input.tunnels) {
      const u=line.distances[t.start],v=line.distances[t.end];
      d.push(u,v);voids.push([u,v]);
    }
  } else {
    d.push(7.15,line.length-7.15);
    const a=11445,b=11551;
    d.push(a,b);
    voids.push([a,b]);bridges.push([a,b]);
  }
  d.sort((a,b)=>a-b);
  if(line.closed)d.push(d[0]+line.length);
  const fixed=d.map(d=>fit(line,d));
  for(const p of fixed)assert(p.clear>=0,'Reserved support obstructs '+p.kind+' near '+p.d);
  const all=[fixed[0]];
  for(let i=1;i<fixed.length;i++) {
    const prev=fixed[i-1],next=fixed[i];
    if(voids.some(([lo,hi])=>Math.abs(lo-prev.d)<.001&&Math.abs(hi-next.d)<.001)||
      next.d-prev.d<48)all.push(next);
    else all.push(...route(line,prev.d,next.d));
  }
  if(line.closed)all.pop();
  let min=Infinity,max=0,clear=Infinity,off=0,pairs=0;
  const out=[];
  for(let i=0;i<all.length;i++) {
    const support=all[i],{d,offset,x,z,h}=support;
    const grounded=sTable.height(x,z);
    if(support.pair)pairs++;
    const row=support.slim?[+d.toFixed(3),offset,0]:support.pair?[+d.toFixed(3),...support.pair]:offset?[+d.toFixed(3),offset]:+d.toFixed(3);
    out.push(row);
    if(offset)off++;
    if(id==='rim' && x>-170&&x<135)console.log('Tamarind pier',...([x,z,d].map(n=>n.toFixed(2))));
    if(id==='rim'&&x>=266&&x<=336)throw Error('Canal obstruction');
    if(id==='rim'&&x>200&&x<558)console.log('East pier', [d,x,z,h,grounded,support.clear].map(n=>n.toFixed(2)));
    clear=Math.min(clear,support.clear);
    const last=i?all[i-1]:null;
    if(last&&!voids.some(([lo,hi])=>Math.abs(lo-last.d)<.001&&Math.abs(hi-d)<.001)){
      const gap=d-last.d;
      if(gap>48||gap<15)console.log('special gap',id,d.toFixed(2),gap.toFixed(2),last.offset,support.offset);
      if(gap>63)bridges.push([last.d,d]);
      min=Math.min(min,gap);max=Math.max(max,gap);
    }
  }
  console.log(id,{count:all.length,min,max,clear,off,pairs});
  const arches=bridges.map(pair=>pair.map(d=>+d.toFixed(3)));
  const struts=[];
  for(const pier of out)if(Array.isArray(pier)&&pier[2]===0&&arches.some(a=>a.includes(pier[0]))){
    struts.push([pier[0],...abutment(line,pier[0],pier[1])]);
  }
  report[id]={piers:out,arches,struts};
}
function printPlan(report) {
  return Object.entries(report).map(([route,line])=>{
    const rows=[];
    for(let i=0;i<line.piers.length;i+=8)
      rows.push(line.piers.slice(i,i+8).map(p=>JSON.stringify(p)).join(', '));
    return '  '+route+': {arches: '+JSON.stringify(line.arches)+', struts: '+JSON.stringify(line.struts)+', piers: [\n    '+
      rows.join(',\n    ')+'\n  ]}';
  }).join(',\n');
}
if(process.argv.includes('--install')){
  const head='// Generated by scripts/tracks/build.mjs with the packaged survey.\n';
  const text=head+'// d, [d, x], [d, left, right] and [d, x, 0] denote standard, shifted, paired and slim piers.\n'+
    'export const supports = {\n'+printPlan(report)+'\n};\n';
  writeFileSync(processFile,text);
} else {
  const {supports}=await import('../../src/tracks/supports.js');
  assert.deepEqual(supports,report,'Pier locations need to be regenerated');
}
