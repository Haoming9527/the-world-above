import {strict as assert} from 'node:assert';
import {readFileSync} from 'node:fs';
import {measure} from '../survey.mjs';
import {district,pathDistance} from '../../../src/land/estate/yards/strand/plan.js';
import {drainage,drainagePlan,plateFloor} from '../../../src/land/estate/yards/strand/drainage.js';
import {bents} from '../../../src/land/estate/yards/strand/supports.js';
import {columns,rows,cell,tx,tz} from '../../../src/land/estate/yards/strand/page.js';

const survey=measure({river:true}),plan=district(survey);
const {plates,pipes}=drainagePlan(survey.height);
// Inspect emitted geometry independently of the surface survey. Each
// inclined plate contributes one footprint and one or more cast pieces.
const posts=[],records=[],castings=[];
const app={land:survey,quay:{m:{steelBlue:'sleeve',rail:'iron'}},
  ward:{access:{register:(...entry)=>records.push(entry)}}};
drainage(app,{
  set(f){this.frame=f;return this},
  detail(){return this},
  post(material,u,y,v,r,h){
    const p=this.frame.intrinsic(u,0,v);
    posts.push({material,p,r,low:y-.5*h,high:y+.5*h});
  },
  box(material,u,y,v,w,h,d){
    const index=records.length-1;
    (castings[index]??=[]).push({u,v,w,d,top:y+.5*h});
  }
});
assert.equal(records.length,plates.length);
for(const [index,plate] of plates.entries()){
  const {f,w,d,top}=plate;
  const [x0,x1,z0,z1,floor]=records[index];
  const parts=castings[index];
  assert.ok(parts.length>0&&Math.abs(Math.max(...parts.map(g=>g.top))-top)<1e-7);
  for(const {u,v,w:a,d:b} of parts)assert.ok(Math.abs(u)+.5*a<=.5*w+1e-6&&Math.abs(v)+.5*b<=.5*d+1e-6);
  for(const u of [-.5,.5])for(const v of [-.5,.5]){
    const p=f.intrinsic(u*w,top,v*d);
    assert.ok(p.x>x0&&p.x<x1&&p.z>z0&&p.z<z1);
    assert.ok(Math.abs(p.y-floor(p.x,p.z))<1e-8);
  }
}
const stats={};
for(const kind of ['grate','key','slot']){
  let low=Infinity,high=-Infinity,error=0;
  const parts=plates.filter(g=>g.kind===kind);
  assert.ok(parts.length);
  for(const plate of parts){
    const {f,w,d,top}=plate,floor=plateFloor(plate);
    for(let i=-6;i<=6;i++)for(let j=-6;j<=6;j++){
      const x=i*w/12,z=j*d/12;
      const p=f.intrinsic(x,top,z),gap=p.y-survey.height(p.x,p.z);
      low=Math.min(low,gap);high=Math.max(high,gap);
      error=Math.max(error,Math.abs(p.y-floor(p.x,p.z)));
      const q=f.intrinsic(x,kind==='key'?top-.19:-.124,z);
      assert.ok(q.y<survey.height(q.x,q.z),'Casting detached from substrate');
    }
    for(const side of [-1,1]){
      const p=f.intrinsic(side*(.5*w+.01),top,0);
      assert.equal(floor(p.x,p.z),-Infinity,'Footing extends past plate');
    }
  }
  assert.ok(low>0&&high<(kind==='key'?.069:kind==='slot'?.026:.055)&&error<1e-8);
  stats[kind]={parts:parts.length,low,high,error};
}
assert.equal(stats.grate.parts,bents.length);
assert.equal(pipes.length,bents.length);
let extensions=0;
for(const {base,station,u,v,ground} of pipes){
  // The sleeve overlaps the buried standard boot and the surface
  // collar even on the downhill side of the most deeply cut pier.
  const boot=base.intrinsic(u,ground,v);
  const stack=posts.filter(({p})=>Math.hypot(p.x-boot.x,p.z-boot.z)<.004);
  assert.ok(stack.every(p=>p.r<.159&&p.high>p.low));
  const collar=stack.find(p=>p.low<ground&&p.high>ground&&p.material==='iron');
  assert.ok(collar);
  // The lower lip of the weatherproof stack is .42 - .552 m in
  // tracks/structure.js. Crossing both lip and collar closes the run.
  const lip=.42-.552;
  const sleeve=stack.find(p=>p.material==='sleeve');
  if(sleeve){
    extensions++;
    assert.ok(sleeve.low<collar.low&&sleeve.high>lip);
    assert.ok(stack.some(p=>p.material==='iron'&&p.low<lip&&p.high>sleeve.high));
  }else assert.ok(ground>lip);
  assert.ok(Math.abs(boot.y-survey.height(boot.x,boot.z))<.004);
  const {f}=plates.find(g=>g.station===station);
  const drain=f.intrinsic(0,0,0);
  const reach=Math.hypot(boot.x-drain.x,boot.z-drain.z);
  assert.ok(reach>.39&&reach<.47);
}
assert.equal(extensions,3);
for(const row of plan.surface){
  if(row.kind>5)continue;
  const half=(a,b)=>.5*(Math.abs(a)*row.w+Math.abs(b)*row.d)+2;
  for(const sign of [-1,1]){
    const x=tx+row.s+sign*half(row.c,row.si),z=tz+row.z+sign*half(row.si,row.c);
    assert.ok(x>0&&x<cell*columns&&z>0&&z<cell*rows,'Surface crossed the atlas edge');
  }
}
const lanes=plan.lines.filter(q=>q.name.startsWith('terrace '));
const length=lanes.reduce((sum,{points:p})=>sum+p.slice(1).reduce((a,[x,z],i)=>
  a+Math.hypot(x-p[i][0],z-p[i][1]),0),0);
let plants=0;
if(process.env.SITES){
  const live=JSON.parse(readFileSync(process.env.SITES));
  for(const {s,z,species} of live.plants){
    if(s<155||z< -544||z> -275||species==='grass')continue;
    plants++;
    let surface=1e3,well=1e3;
    for(const row of plan.surface){
      if(row.kind>5)continue;
      const touch=pathDistance(row,s,z);
      if(row.kind<=3.5)surface=Math.min(surface,touch);
      else well=Math.min(well,touch);
    }
    assert.ok(surface>.129||well<.15,'Unprotected root '+[species,s,z]);
  }
  assert.ok(plants>150,'Run watch.mjs --inventory on the dev build first');
}
console.log({lanes:lanes.length,length,plants,extensions,...stats});
