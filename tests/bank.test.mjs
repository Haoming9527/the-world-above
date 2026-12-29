import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {indexStreets} from '../src/ways/survey.js';
import {promenade} from '../src/land/estate/routes/promenade.js';
import {bankJobs} from '../src/citylife/bank.js';
import {circuit} from '../src/citylife/route.js';
import {onDuty} from '../src/citylife/hours.js';

const file=readFileSync(new URL('../public/estate/steps.bin',import.meta.url));
const surveyed=indexStreets(new ArrayBuffer(0),[],file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength));
const app={land:{height:()=>0,city:{amenities:[]}},ways:{roads:{map:surveyed}}};
const {walks}=promenade(app);
const jobs=bankJobs(walks);
test('three continuous walks connect to the north end of the bridge and have morning visitors',()=>{
  assert.equal(jobs.length,3);
  const roster=jobs.flatMap(j=>j.slots.map(([id])=>id));
  assert.equal(roster.length,26);
  assert.equal(new Set(roster).size,roster.length);
  for(const job of jobs){
    assert.ok(job.schedule.some(q=>onDuty(6.3,q)),job.name);
    assert.equal(job.schedule.length,job.slots.length);
    assert.ok(job.knots.every(([x,z,r])=>Number.isFinite(x+z+r)));
  }
});
for(const {name,knots} of jobs)test(name+' keeps outgoing and returning foot traffic clear at every fork',()=>{
  const path=circuit(knots),bins=new Map();
  let least=Infinity,mark;
  for(let t=0;t<path.length;t+=.043){
    const p=path.at(t),x=Math.floor(p.x),z=Math.floor(p.z);
    for(let i=x-1;i<=x+1;i++)for(let j=z-1;j<=z+1;j++){
      const list=bins.get(i*65536+j);
      if(!list)continue;
      for(const q of list){
        if(Math.min(t-q.t,path.length-t+q.t)<1.4)continue;
        const d=Math.hypot(p.x-q.x,p.z-q.z);
        if(d<least){least=d;mark=[p.x,p.z]}
      }
    }
    const key=x*65536+z;
    if(!bins.has(key))bins.set(key,[]);
    bins.get(key).push({x:p.x,z:p.z,t});
  }
  // Two 430 mm shoulder widths, 48 mm of sway on each person.
  assert.ok(least>.526,name+' clearance '+least+' m at '+mark);
});
