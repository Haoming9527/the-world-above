// Sweep a row of discs at 6 cm intervals through the actual accessible
// solids. For trikes this includes the outboard hubs of the rear axle.
import {readFileSync} from 'node:fs';
import {Barriers} from '../../src/controls/physics.js';
import {quayWalks} from '../../src/citylife/index.js';
import {walks,lanes} from '../../src/citylife/lines.js';
import {additionalShifts,alongside} from '../../src/citylife/commute.js';
import {bankPaths} from '../../src/citylife/bank.js';
import {course} from '../../src/citylife/course.js';
import {circuit} from '../../src/citylife/route.js';
import {deckHeight as height} from './surface.mjs';

const data=JSON.parse(readFileSync(process.argv[2]||'../private/quarter/occupied/plan.json'));
const {fixed}=data;
const barriers=new Barriers();
for(const p of fixed)barriers.put(p,(p.r??Math.hypot(p.a,p.b))+1.42);
const f=n=>Math.round(n*100)/100;
let total=0,count=0,conflicts=0;
function validate(name,mode,path){
  const bad=new Map();
  total+=path.length;
  const q={};
  const check=(x,z,r,h)=>{
    count++;
    const list=barriers.grid.get(Math.floor(x/8)*65536+Math.floor(z/8))||[];
    for(const o of list){
      if(o.low>h+(mode?2.1:1.87)||o.high<h+.125)continue;
      const a=o.x-x,b=o.z-z;
      const d=o.r!==undefined?Math.hypot(a,b)-o.r:Math.hypot(Math.max(0,Math.abs(a*o.c-b*o.s)-o.a),Math.max(0,Math.abs(a*o.s+b*o.c)-o.b));
      const near=d-r;
      if(near<0){
        if(!bad.has(o)||bad.get(o).d>near)bad.set(o,{d:near,where:[q.x,q.z],body:[o.x,o.z,o.a||o.r,o.b||0]});
      }
    }
  };
  for(let u=0;u<path.length;u+=.064){
    path.at(u,q);const {x,z,tx,tz}=q;
    const y=height(x,z);
    if(mode===0)check(x,z,.419,y);
    else{
      const trike=mode===2;
      for(const dx of [-.167,.033,.326,.706,1.069,trike?1.47:1.28]){
        const r=dx>.764?.312:trike?.584:.474;
        check(x+tx*dx,z+tz*dx,r,y);
      }
    }
  }
  conflicts+=bad.size;
  console.log(name,Math.round(path.length),'m',bad.size,'catches');
  for(const [o,{d,body,where}] of [...bad].slice(0,19))console.log(' ',f(d),where.map(f).join(','),'→',body.map(f).join(','));
}
for(const [i,knots] of quayWalks.entries())validate('Arcade '+i,0,circuit(knots));
for(const [label,speed,parts,knots] of walks){
  const path=circuit(knots);
  validate(label,0,path);
  additionalShifts((id,name,station,hours,pair)=>{
    if(name===label&&pair)validate(name+' '+id,0,alongside(path,pair));
  });
}
for(const [label,,,knots] of bankPaths(data.walks||{}))validate(label,0,circuit(knots));
for(const [label,type,speed,parts,knots] of lanes)validate(label,type,course(knots));
console.log({km:total/1e3,count,conflicts});
if(conflicts)process.exitCode=1;

