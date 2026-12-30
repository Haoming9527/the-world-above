// Compare the records that reach WebGL with the independently decoded
// production roads, footings and kerb runs. No renderer or mock geometry.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {measure} from '../survey.mjs';
import {lots} from '../../../src/land/estate/lots.js';
import {estate} from '../../../src/land/estate/plans.js';
import {readSites} from '../../../src/land/estate/yards/grid.js';
import {gardensAtTheBend} from '../../../src/land/estate/yards/bend.js';
import {trees} from '../../../src/land/estate/trees.js';
import {alignments} from '../../../src/ways/alignment.js';
import {kerbRuns} from '../../../src/ways/kerbs.js';
import {indexStreets,apronEdges,streetAt} from '../../../src/ways/survey.js';
import {vergeSites} from '../../../src/ways/verges.js';
import {supportPlan} from '../../../src/sky/anchors.js';
import {serviceTrails} from '../../../src/sky/access.js';
import {columns,rows,x0,z0,step} from '../../../src/land/estate/frontages/index.js';

const file=path=>readFileSync(new URL('../../../public/'+path,import.meta.url));
const bytes=path=>Uint8Array.from(file(path)).buffer;
const survey=measure({river:true}),sites=lots(survey.homeCount);
for(let id=0;id<survey.homeCount;id++){
  if(!survey.excludes.has(id))sites.add(estate(survey,id));
}
const parcel=sites.finish(),front=parcel.frontages;
const bridges=JSON.parse(file('network/bridges.json'));
const approaches=apronEdges(alignments({bridges},survey.height));
const aprons=approaches.concat(serviceTrails(supportPlan(survey)));
const map=indexStreets(bytes('network/streets.bin'),aprons,bytes('estate/steps.bin'),vergeSites);
const lotsData=parcel.u.uLots.value.image.data;
const {table,count,peak,refs,at,clearance}=front;
assert.equal(parcel.u.uFrontages.value.x,front.head);
assert.equal(parcel.u.uFrontages.value.y,front.links);
assert.ok(count>0&&peak<64&&refs<262144);
assert.ok(front.bytes<=1024**2);
assert.ok(parcel.u.uLots.value.image.height<4096);

const failures=[];
function issue(id,test,value){
  if(failures.length<8)failures.push({id,test,value});
}
let wired=0,exposed=0,samples=0,worst=0,drains=0;
const kinds=[0,0,0,0,0,0],area=[0,0,0],visible=[0,0,0,0,0,0];
const checks=[0,0,0],edges=[];
for(let id=0;id<count;id++){
  const k=table+8*id;
  const [x,z,c,s,a,b,code,age]=lotsData.subarray(k,k+8);
  const activity=(code>>3)&7,kind=code&7;
  assert.ok([1,2,4].includes(activity)&&kind<6);
  assert.ok(a>=.85&&b>=.45&&age>=0&&age<=1);
  assert.ok(Math.abs(c*c+s*s-1)<1e-7);
  kinds[kind]++;
  const surface=Math.log2(activity);
  area[surface]+=4*a*b;
  // Verify cell coverage, including the whole filter margin. A passing
  // centre hit alone can miss broken addresses on either side of a bend.
  const rx=Math.abs(c)*a+Math.abs(s)*b+4.09;
  const rz=Math.abs(s)*a+Math.abs(c)*b+4.09;
  for(let j=Math.floor((z-rz-z0)/step);j<=Math.floor((z+rz-z0)/step);j++)
    for(let i=Math.floor((x-rx-x0)/step);i<=Math.floor((x+rx-x0)/step);i++){
      assert.ok(i>=0&&i<columns&&j>=0&&j<rows);
      const header=lotsData[front.head+j*columns+i];
      const offset=front.links+(header>>6),end=offset+(header&63);
      if(lotsData.subarray(offset,end).includes(k>>2))wired++;
      else issue(id,'missing address',[i,j]);
    }
  // A side return touches a private apron. A widening or verge touches
  // an existing path. Sample the actual packed edge, never a proposed one.
  for(let j=-4;j<=4;j++){
    const u=a*j*.202,v=activity===1?0:.002-b;
    const p=x+c*u+s*v,q=z-s*u+c*v;
    if(clearance(p,q)>0)issue(id,'outside own area',[p,q]);
    if(activity===2)edges.push([id,p,q]);
    else if(streetAt(map,p,q)<0)issue(id,'detached paving',[p,q]);
    checks[surface]++;
  }
  const nu=Math.ceil(2*a),nv=Math.ceil(2*b),h=survey.height;
  if(kind!==4&&a>6.5&&b>1.45){
    let fall=0;
    for(const w of [-.67*a,0,.67*a]){
      const p=x+c*w,q=z-s*w;
      fall+=h(p-s*b,q-c*b)-h(p+s*b,q+c*b);
    }
    if(Math.abs(fall)>.003&&(fall<0)!==!!(code&64))issue(id,'high drain',fall);
    drains++;
  }
  for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){
    const u=a*((2*i+1)/nu-1),v=b*((2*j+1)/nv-1);
    const p=x+c*u+s*v,q=z-s*u+c*v;
    const rate=Math.hypot(h(p+2,q)-h(p-2,q),h(p,q+2)-h(p,q-2))*.25;
    if(h(p,q)<1)issue(id,'low survey height',[p,q]);
    worst=Math.max(worst,rate);
    if(rate>.2)issue(id,'excessive grade',[p,q,rate]);
    samples++;
    const surface=at(p,q);
    if(surface>=0&&streetAt(map,p,q)<0){
      visible[surface]++;
      exposed++;
    }
    if((surface>=0)!==(clearance(p,q)<=0))issue(id,'inconsistent surface',[p,q]);
    if(p<438&&p> -294&&q> -550)issue(id,'Strand',[p,q]);
  }
}
// Mute just the extension to recover the pre-work placement probe.
// Do this before the pre-existing yard and wall clearances are attached.
front.clearance=()=>Infinity;
for(const [id,p,q] of edges){
  if(parcel.clearance(p,q)>0)issue(id,'no wall apron',[p,q,parcel.clearance(p,q)]);
}
readSites(bytes('estate/plots.bin'),survey,parcel,null,[]);
function stems(){
  const result=[];
  for(let j=0;j<trees.byteLength;j+=6){
    const s=trees.getInt16(j,true)/3,z=trees.getInt16(j+2,true)/3;
    if(clearance(s,z)<.19)issue(j,'tree reservation',[s,z]);
    if(parcel.clearance(s,z)>=.19)result.push(j);
  }
  return result;
}
function kerbs(){
  const visit=kerbRuns(map,parcel.clearance);
  const result=[];
  // Include all runs with a possible intersection, plus two cells for
  // the two neighbouring stones that establish each tapered end.
  for(let i=x0-128;i<x0+step*columns+128;i+=128)
    for(let j=z0-128;j<z0+step*rows+128;j+=128){
      visit(i,j,103,(s,z,c,d,first,last,road)=>{
        if(s>=i-64&&s<i+64&&z>=j-64&&z<j+64)result.push([s,z,c,d,first,last,road]);
      });
    }
  return result;
}
const previous=stems(),raised=kerbs();
front.clearance=clearance;
assert.deepEqual(stems(),previous);
assert.deepEqual(kerbs(),raised);
gardensAtTheBend({plant:(kind,x,z)=>{
  if(clearance(x,z)<.19)issue(kind,'north bank planting',[x,z]);
}});
assert.ok(kinds.every(n=>n>0)&&visible.every(n=>n>0));
console.log({
  count,peak,refs,bytes:front.bytes,kinds,wired,checks,
  area:area.map(Math.round),samples,exposed,visible,drains,worst,
  trees:previous.length,kerbs:raised.length,failures
});
assert.deepEqual(failures,[]);
