// The two pedestrian ways, the garden cut-through and the short shore
// spurs use the live street index. Exercise that exact packing, both
// forest densities and both sides of every trail. No graphics required.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {apronEdges,indexStreets,streetAt} from '../../../src/ways/survey.js';
import {alignments} from '../../../src/ways/alignment.js';
import {vergeSites} from '../../../src/ways/verges.js';
import {supportPlan} from '../../../src/sky/anchors.js';
import {serviceTrails} from '../../../src/sky/access.js';
import {expand} from '../../../src/forest/plan.js';
import {nearby} from '../../../src/forest/stream.js';
import {reachS} from '../../../src/riparian/west-shore.js';
import {seedBank,westernWalks} from '../../../src/riparian/west.js';
import {reach} from './reach.mjs';
import {trace,clearance} from './trace.mjs';
import {recruit} from './plants.mjs';

const file=p=>readFileSync(new URL('../../../public/'+p,import.meta.url));
const raw=p=>new Uint8Array(file(p)).buffer;
const site=reach(),paths=westernWalks();
assert.deepEqual(paths,trace(site),'Stale path survey');
const {roots}=recruit(site,paths);
const seeded=site.roots.slice();
seedBank(seeded);
const expected=site.roots.slice();
for(const p of roots){
  assert.equal(expected[p.id],0,'Occupied survey cell');
  expected[p.id]=p.code;
}
assert.deepEqual(seeded,expected,'Stale plant register');
const query=nearby(seeded);
for(const {s,z,h,name,trunk} of roots){
  assert.equal(query(s,z,0,(id,x,y,r,height)=>{
    assert.equal(id,name);
    assert.equal(height,h);
    assert.equal(r,trunk);
    assert.equal(s,x);
    assert.equal(z,y);
  }),1);
}
const woodland=[];
for(const compact of [false,true]){
  const a=expand(site.roots,compact),b=expand(seeded,compact);
  assert.equal(b.trees-a.trees,roots.length);
  assert.equal(a.tiles.length,b.tiles.length);
  let changed=0;
  for(let j=0;j<a.tiles.length;j++){
    const before=a.tiles[j].data,after=b.tiles[j].data;
    // Every original transition, age, colour and transform survives.
    for(let i=0,k=0;i<before.length;i+=8,k+=8){
      while(k<after.length&&after[k]!==before[i])k+=8;
      assert.ok(k<after.length,'Changed existing distant stand');
      for(let l=0;l<8;l++)assert.equal(after[k+l],before[i+l]);
    }
  }
  for(let i=0;i<a.density.length;i+=4){
    if(a.density[i]===b.density[i])continue;
    changed++;
    assert.ok(b.density[i]>a.density[i]);
  }
  assert.ok(changed>0&&changed<=roots.length);
  woodland.push({compact,stems:b.trees-a.trees,stands:b.stands-a.stands,texels:changed});
}

const network={bridges:JSON.parse(file('network/bridges.json'))};
const aprons=apronEdges(alignments(network,site.height)).concat(serviceTrails(supportPlan(site.survey)));
const roads=extra=>indexStreets(raw('network/streets.bin'),aprons.concat(extra),raw('estate/steps.bin'),vergeSites);
const old=roads([]),next=roads(paths);
const marker=(old.items-old.entrances)*4;
assert.equal(next.items-old.items,paths.length);
assert.deepEqual(old.xy.subarray(0,marker),next.xy.subarray(0,marker));
assert.deepEqual(old.xy.subarray(marker,(old.items+old.marks)*4),
  next.xy.subarray(marker+paths.length*4,(next.items+next.marks)*4));
for(let k=0;k<old.items*4;k+=4){
  const s=old.xy[k]+old.xy[k+2]/2,z=old.xy[k+1]+old.xy[k+3]/2;
  assert.equal(streetAt(old,s,z),streetAt(next,s,z),'Changed existing way at '+[s,z]);
}
assert.ok(next.xy.buffer.byteLength/(16*512)<=2048);
const minima={};
function lower(label,value){
  if(!(minima[label]<=value))minima[label]=value;
}
let length=0,samples=0,joins=0;
for(const [s,z,x,y,w] of paths){
  const d=Math.hypot(x-s,y-z),dx=(x-s)/d,dz=(y-z)/d;
  length+=d;
  const n=Math.ceil(d/.1);
  for(let i=0;i<=n;i++)for(const b of [0,-.5,.5,-1,1]){
    const X=s+dx*d*i/n+dz*b*w*.05,Z=z+dz*d*i/n-dx*b*w*.05;
    const yard=site.parcel.clearance(X,Z),h=site.height(X,Z);
    lower('apron',yard);
    lower('height',h);
    assert.ok(yard>0&&h> -1.975,'Walk obstruction');
    if(b===0)assert.ok(streetAt(next,X,Z)>=0);
    assert.equal(query(X,Z,.272),0);
    for(const p of site.columns)lower('pier',Math.hypot(p.s-X,p.z-Z)-p.r);
    for(const r of site.routes){
      const [a,g]=r.from(X,Z);
      if(a>=0&&a<=r.length&&Math.abs(g)<=r.radius+.25)lower('headroom',r.h(a,g)-1.5-h);
    }
    const grade=Math.abs(site.height(X+dx*.17,Z+dz*.17)-site.height(X-dx*.17,Z-dz*.17))/.34;
    lower('negativeGrade',-grade);
    samples++;
  }
}
for(const [s,z,x,y,w] of paths){
  for(const [X,Z] of [[s,z],[x,y]]){
    if(paths.filter(p=>p[4]===w&&(p[0]===X&&p[1]===Z||p[2]===X&&p[3]===Z)).length>1)continue;
    const other=paths.filter(p=>p[4]!==w);
    const join=streetAt(old,X,Z)>=0||site.parcel.frontages.clearance(X,Z)<w*.05||clearance(other,X,Z)<0;
    if(join)joins++;
    else assert.ok(w<=11&&site.height(X,Z)<-.8,'Stranded trail end');
  }
}
assert.equal(joins,8);
assert.ok(minima.pier>1.4&&minima.headroom>2.5&&minima.negativeGrade>-.24);
let error=0;
for(let u=450;u<=1420;u+=.125)error=Math.max(error,Math.abs(site.edge(-u)-reachS(u)));
assert.ok(error<4.5);
console.log(JSON.stringify({woodland,guidanceError:error,
  streetBytes:next.xy.buffer.byteLength-old.xy.buffer.byteLength,
  maxCell:[old.max,next.max],oldSegments:old.items,segments:paths.length,joins,length,samples,minima},null,2));
