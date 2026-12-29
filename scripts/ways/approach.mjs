// Sweep each new surface against the actual survey and tree register.
// Exercise both the coarser site graph and the exact map consumed by
// grass, acoustics and the kerb generator.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {abutments,nurseryEnds} from '../../src/ways/nursery.js';
import {alignments} from '../../src/ways/alignment.js';
import {indexStreets,apronEdges,streetAt} from '../../src/ways/survey.js';
import {measure} from '../estate/survey.mjs';
import {estate} from '../../src/land/estate/plans.js';
import {lots} from '../../src/land/estate/lots.js';
import {readPlan} from '../../src/forest/plan.js';
import {serviceTrails} from '../../src/sky/access.js';
import {supportPlan} from '../../src/sky/anchors.js';
import {vergeSites} from '../../src/ways/verges.js';
import {nearby} from '../../src/forest/stream.js';

const file=id=>readFileSync(new URL('../../public/'+id,import.meta.url));
const raw=key=>Uint8Array.from(file(key)).buffer;
const ground=measure({river:true});
const occupied=lots(ground.homeCount);
for(let i=0;i<ground.homeCount;i++)if(!ground.excludes.has(i))occupied.add(estate(ground,i));
const leases=occupied.finish();
const query=nearby(readPlan(gunzipSync(file('forest/plots.bin'))));
const routes=alignments({bridges:JSON.parse(file('network/bridges.json'))},ground.height);
const r=routes.find(t=>t.id==='nursery');
const s=raw('network/streets.bin');
for(const [i,[s,z]] of abutments.entries()){
  const u=i?r.length:0;
  assert.ok(Math.hypot(s-r.S(u),z-r.Z(u))<.001);
}
const service=serviceTrails(supportPlan(ground)),steps=raw('estate/steps.bin');
const index=align=>indexStreets(s,apronEdges(align).concat(service),steps,vergeSites);
const old=index(routes.map(v=>v===r?{...r,id:'original'}:v));
const map=index(routes);
let count=0,hits=0,paving=0,grade=0,room=Infinity,sag=0,gradeDown=0,turn=0;
let tree=null,land=null,runoff=0,section=0;
for(const [i,rows] of nurseryEnds().entries()){
  const d=i?1:-1;
  let c=d*r.ds,w=d*r.dz;
  for(let j=1;j<rows.length;j++){
    const [a,b]=rows[j-1],[x,z]=rows[j];
    const L=Math.hypot(x-a,z-b);
    const u=(x-a)/L,v=(z-b)/L;
    turn=Math.max(turn,Math.acos(Math.min(1,c*u+w*v)));
    c=u;w=v;
    for(let k=0;k<=32;k++)for(let m=-51;m<=51;m++){
      const along=k*L/32,side=m*.1;
      const s=a+u*along-v*side,t=b+v*along+u*side;
      const h=ground.height(s,t);
      const slope=Math.abs(h-ground.height(s+u*.11,t+v*.11))/.11;
      grade=Math.max(grade,slope);
      gradeDown=Math.max(gradeDown,Math.abs(h-ground.height(s-v*.11,t+u*.11))/.11);
      sag=Math.max(sag,-h);
      const space=leases.clearance(s,t);
      if(space<room){room=space;land=[s,t]}
      count++;
      assert.ok(streetAt(map,s,t)>=0);
      if(streetAt(old,s,t)>=0)paving++;
      if(query(s,t,.2)){hits++;tree??=[s,t]}
    }
  }
  // Test the crest up to the end of the grade on both banks.
  const [lastX,lastZ]=rows.at(-1);
  const highway=map.xy;
  let best=0,ds=0,dz=0;
  for(let k=0;k<4*map.count;k+=4){
    const u=highway[k],v=highway[k+1],dx=highway[k+2],dy=highway[k+3];
    const m=Math.hypot(dx,dy);
    if(m<50||m<best)continue;
    const start=Math.hypot(u-lastX,v-lastZ);
    const end=Math.hypot(u+dx-lastX,v+dy-lastZ);
    if(Math.min(start,end)>.001)continue;
    const sign=start<end?1:-1;
    ds=dx/m*sign;dz=dy/m*sign;best=m;
  }
  assert.ok(best>75);
  for(let row=0;row<500;row++)for(let q=-51;q<=51;q++){
    const s=lastX+row*.1*ds-q*.1*dz,t=lastZ+row*.1*dz+q*.1*ds;
    const h=ground.height(s,t);
    runoff=Math.max(runoff,Math.abs(h-ground.height(s-.11*dz,t+.11*ds))/.11);
    section=Math.max(section,Math.abs(h-ground.height(s+.11*ds,t+.11*dz))/.11);
    assert.ok(streetAt(map,s,t)>=0);
    if(query(s,t,.2))hits++;
  }
  // The last chord meets the centre of the surveyed street.
  const [x,z]=rows.at(-1);
  assert.equal(streetAt(old,x,z),1);
}
console.log({count,paving,runoff,section,hits,tree,room,land,grade,gradeDown,sag,turnDegrees:turn*180/Math.PI,maxBucket:map.max});
assert.ok(count>100000&&paving<count);
assert.equal(hits,0);
assert.ok(room>1&&sag<.01);
assert.ok(grade<.07&&section<.07);
assert.ok(gradeDown<.03&&runoff<.032);
assert.ok(turn<.1&&map.max<256);

