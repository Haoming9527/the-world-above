// A continuous 30 Hz stress run of the exact quay and daily route data.
// Pass the layout from scripts/quarter/site.mjs for a collision survey
// against the built fixtures. This is independent of drawing or timing.
import {readFileSync} from 'node:fs';
import {performance} from 'node:perf_hooks';
import {deckHeight as height} from './surface.mjs';
import {Barriers} from '../../src/controls/physics.js';
import {courtesy} from '../../src/citylife/courtesy.js';
import {journeys} from '../../src/citylife/service.js';
import {bankJobs} from '../../src/citylife/bank.js';
import {quayWalks} from '../../src/citylife/index.js';
import {onDuty} from '../../src/citylife/hours.js';
import {circuit,Walking} from '../../src/citylife/route.js';
import {rng} from '../../src/base/space.js';
const argv=process.argv.slice(2);
const plan=JSON.parse(readFileSync(argv[0]||'../private/quarter/fall/plan.json'));
const elapsed=+(argv[1]||350),x0=+(argv[2]||0),z0=+(argv[3]||-25),hour=+(argv[4]||7.417);
const barriers=new Barriers();
for(const p of plan.fixed)barriers.put(p,(p.r??Math.hypot(p.a,p.b))+1.42);
const visitor=argv.includes('--visitor');
const sView={x:x0,y:visitor?height(x0,z0):6,z:z0};
const zeros={x:0,z:0};
const people={describe:id=>({id})},live=[],cycles=[],table=[],random=rng(73643);
const app={user:{p:sView},ways:{routes:[]},land:{height}};
const parts=[
  [[31,.122],[27,.327],[13,.484],[18,.613],[24,.824],[38,.859]],
  [[16,.277],[14,.673]],[[28,.096],[41,.447],[21,.633]]];
for(const [i,route] of quayWalks.entries()){
  const path=circuit(route);
  path.name='Arcade '+i;
  for(const [id,t] of parts[i])live.push(new Walking(id,{speed:[1.277,1.101,1.187][i]},path,t*path.length,random(0,198)));
}
for(const w of live)w.actor.local=true;
const present=a=>hour<0||onDuty(hour,a.hours);
journeys(app,new Float32Array([2,0]).buffer,{people,table,live,cycles,present},height);
const p={};
const free=(x,z)=>{
  p.x=x;p.z=z;p.y=height(x,z);barriers.resolve(p);return Math.hypot(x-p.x,z-p.z)<.004;
};
for(const {name,speed,knots,slots,schedule} of bankJobs(plan.walks||{})){
  const path=circuit(knots);path.name=name;
  for(const [i,[id,s]] of slots.entries()){
    const w=new Walking(id,{speed},path,s*path.length,random(0,198));
    w.actor.local=true;w.actor.hours=schedule[i];w.actor.present=present(w.actor);
    live.push(w);
  }
}
const active=live.filter(w=>w.actor.present!==false),bikes=cycles.filter(b=>b.actor.present);
const dist=(a,b)=>{
  const {s:x,z}=a;
  return Math.hypot(x-b.s,z-b.z);
};
function clear(w,b){
  const x=w.s-b.x,z=w.z-b.z;
  return Math.hypot(Math.max(0,Math.abs(x*b.c-z*b.s)-b.a),Math.max(0,Math.abs(x*b.s+z*b.c)-b.b));
}
const nocourtesy=argv.includes('--isolated');
const round=v=>+v.toFixed(3);
const record=new Map(),swarm=courtesy();
const near=a=>Math.abs(a.s-x0)<76&&Math.abs(a.z-z0)<76;
let probes=0,steps=0;
function hit(kind,now,u,v,d){
  const {actor:a}=u;
  const key=kind+' '+a.id+(v?' '+v.actor.id:'');
  let old=record.get(key);
  if(!old)record.set(key,old={kind,which:[u.path.name,v?.path?.name],n:0,depth:Infinity});
  old.n++;
  if(d<old.depth)Object.assign(old,{t:round(now),x:round(a.s),z:round(a.z),depth:round(d)});
}
let longest=0;
const halt=w=>{
 if(w.speed<.05){
   w.pause=(w.pause||0)+1;
   if(w.pause===111){
     console.log('waiting',w.path.name,w.actor.id,round(w.actor.s),round(w.actor.z),[...active,...bikes].filter(u=>w!==u&&dist(u.actor,w.actor)<3.3)
       .map(u=>[u.actor.id,round(u.actor.s),round(u.actor.z),round(u.speed)]));
   }
   longest=Math.max(longest,w.pause);
 }else w.pause=0;
};
const t=performance.now();
for(let j=0;j<=elapsed*30;j++){
  const now=j/30;
  steps++;
  if(!nocourtesy)swarm(active,bikes,now,sView,free);
  for(const w of active)w.advance(now,sView,height,free);
  if(j===0)for(const b of bikes)b.reset(now);
  for(const b of bikes)b.decide(sView,zeros,active,bikes);
  for(const b of bikes)b.step(now,sView);
  for(const b of bikes)halt(b);
  for(const w of active)halt(w);
  if(j<60||j%2)continue;
  for(let i=0;i<active.length;i++){
    const w=active[i],a=w.actor;
    if(!near(a))continue;
    if(visitor&&Math.abs(a.h-sView.y)<1.42){
      const gap=Math.hypot(a.s-x0,a.z-z0)-.477;
      if(gap<0)hit('visitor',now,w,null,gap);
    }
    if(!free(a.s,a.z))hit('fixture',now,w,null,0);
    for(let k=i+1;k<active.length;k++){
      probes++;
      const q=active[k],b=q.actor;
      if(Math.abs(a.h-b.h)>1.256||Math.abs(a.s-b.s)>.94||Math.abs(a.z-b.z)>.94)continue;
      const gap=dist(a,b)-.43;
      if(gap<0)hit('pedestrian',now,w,q,gap);
    }
    for(const b of bikes){
      probes++;
      if(Math.abs(a.h-b.actor.h)>1.256)continue;
      const gap=clear(a,b.body)-.217;
      if(gap<0)hit('rider',now,w,b,gap);
    }
  }
  for(let i=0;i<bikes.length;i++){
    const w=bikes[i],a=w.actor;
    if(!near(a))continue;
    for(let k=i+1;k<bikes.length;k++){
      const q=bikes[k],b=q.actor;
      if(Math.abs(a.h-b.h)>1.256||Math.abs(a.s-b.s)>4.81||Math.abs(a.z-b.z)>4.81)continue;
      const u=w.body,v=q.body;
      let gap=-Infinity;
      for(const [x,z] of [[u.c,-u.s],[v.c,-v.s],[u.s,u.c],[v.s,v.c]]){
        const r=q=>Math.abs(x*q.c-z*q.s)*q.a+Math.abs(x*q.s+z*q.c)*q.b;
        gap=Math.max(gap,Math.abs(x*(u.x-v.x)+z*(u.z-v.z))-r(u)-r(v));
      }
      if(gap<0)hit('traffic',now,w,q,gap);
    }
  }
}
console.log({hour,elapsed,steps,probes,actors:[active.length,bikes.length],ms:(performance.now()-t)/steps});
for(const type of ['visitor','pedestrian','fixture','rider','traffic']){
  const list=[...record].filter(r=>r[1].kind===type).sort((a,b)=>a[1].depth-b[1].depth);
  console.log(type,list.length,list.reduce((n,r)=>n+r[1].n,0)+' frames');
  for(const [k,r] of list.slice(0,16))console.log(k,r.n,r.depth,'at',r.x,r.z,r.t,r.which.join(' / '));
}
console.log('longest wait (s)',round(longest/30));
console.log('average m/s',bikes.map(w=>round((w.actual-w.distance)/elapsed)));
