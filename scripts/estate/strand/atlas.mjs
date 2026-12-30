import {strict as assert} from 'node:assert';
import {itinerary} from './links.mjs';
import {measure} from '../survey.mjs';
import {district,pathDistance} from '../../../src/land/estate/yards/strand/plan.js';
import {placeCourts} from '../../../src/land/estate/yards/strand/courts.js';
import {columns,rows,width,buildGrid,tx,tz,cell,casterBits} from '../../../src/land/estate/yards/strand/page.js';
const survey=measure(),p=district(survey);placeCourts(survey,p);
const grid=buildGrid(p.surface),base=4;
const data=new Float32Array(grid.memory+base);
const ray=grid.pack(data,base);
const n=columns*rows;
let firstRay=base+grid.memory-8*grid.shadows,maxRays=0;
let pairs=0,divergence=0,samples=0,peak=0,joins=0,pitched=0;
const nearest=(x,z)=>{
 let hard=2,gravel=2,bed=2,stone=2;
 for(const item of p.surface){
   if(item.kind>5)continue;
   if(Math.abs(x-item.s)+Math.abs(z-item.z)>item.w+item.d+3.2)continue;
   const d=pathDistance(item,x,z);
   if(item.kind===2.5)gravel=Math.min(gravel,d);
   else if(item.kind===3.5)stone=Math.min(stone,d);
   else if(item.kind<=3)hard=Math.min(hard,d);
   else bed=Math.min(bed,d);
 }
 return [Math.max(-2,Math.min(hard,gravel)),Math.max(-2,Math.min(bed,stone)),hard,gravel,stone];
};
for(let index=0;index<n;index++){
 const at=data[base+index];
 const mask=data[ray+index],first=base+4*(mask>>casterBits),count=mask&((1<<casterBits)-1);
 if(mask){
   assert.equal(first,firstRay,'Non-contiguous shadow data');
   assert.ok(count>0&&mask<(1<<24));
   maxRays=Math.max(maxRays,count);
   firstRay+=8*count;
 }
 if(mask)assert.ok(first>ray+n-1&&first+8*count<=data.length);
 if(!at)continue;
 assert.equal(at%4,0);
 const col=index%columns,row=Math.floor(index/columns);
 for(let k=0;k<width;k++){
   for(const other of [index+1,index+columns]){
     const next=data[base+other];
     if(!next||other>=n||(other===index+1&&col===columns-1))continue;
     const s=other===index+1?width:1;
     const left=at+2*(k*s+(width-1)*(s===1?width:1));
     const right=next+2*k*s;
     pairs++;
     if(data[left]!==data[right]||data[left+1]!==data[right+1])divergence++;
   }
   const j=(index+17*k)%width;
   const pair=data[at+(k*width+j)*2];
   const actual=nearest(col*cell-tx+j*cell/(width-1),row*cell-tz+k*cell/(width-1));
   const err=Math.max(Math.abs((pair&4095)/1024-2-actual[0]),Math.abs((pair>>12)/1024-2-actual[1]));
   const weights=data[at+(k*width+j)*2+1];
   const [,,hard,gravel,stone]=actual;
   if(hard<-.14&&gravel<-.05){
     joins++;
     assert.equal((weights>>16)&15,0,'Gravel on laid paving');
   }
   if(stone<-.1){
     pitched++;
     assert.ok(weights&64,'Lost a pitched face');
   }
   if(stone>.1&&actual[1]<-.1)assert.equal(weights&64,0,'Pitching in a planted bed');
   samples++;peak=Math.max(peak,err);
 }
}
assert.equal(firstRay,data.length);
console.log({maxRays,pairs,divergence,samples,peak,joins,pitched,bytes:grid.memory*4});
assert.ok(joins>0&&pitched>0);
assert.equal(divergence,0);
assert.ok(peak<=.001);

// Compare actual bilinear reconstruction with the exact plans at highly
// oblique margins and junctions. Round corners are continuous shared
// stones, so the largest differences should occur at acute intersections.
const unroll=(x,z,shift=0)=>{
  const chart=(x+tx)/cell,axis=(z+tz)/cell;
  const at=data[base+Math.floor(chart)+Math.floor(axis)*columns];
  if(!at)return 2;
  const u=(chart%1)*(width-1),v=(axis%1)*(width-1);
  const i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j;
  function sample(x,z){return ((data[at+2*(x+z*width)]>>shift)&4095)/1024-2}
  return (sample(i,j)*(1-a)+sample(i+1,j)*a)*(1-b)+
    (sample(i,j+1)*(1-a)+sample(i+1,j+1)*a)*b;
};
const margins=[];
for(const row of p.surface){
 if(row.kind>3)continue;
 for(let t=-.452;t<.45;t+=.0357)for(const sign of [-1,1]){
  const x=row.s+t*row.w*row.c+.5*sign*row.d*row.si;
  const z=row.z-t*row.w*row.si+.5*sign*row.d*row.c;
  const expected=nearest(x,z)[0];
  if(Math.abs(expected)>.15)continue;
  margins.push(Math.abs(unroll(x,z)-expected));
 }
}
margins.sort((a,b)=>a-b);
const percentile=q=>margins[Math.floor(q*margins.length)];
console.log({edgeProbes:margins.length,median:percentile(.5),p95:percentile(.95),p99:percentile(.99),maximum:margins.at(-1)});
assert.ok(percentile(.95)<.045&&margins.at(-1)<.243);

let top=-2,worst=2,total=0;
for(const [name,points] of itinerary(survey)){
 for(let j=1;j<points.length;j++){
  const [x,z]=points[j-1],[u,v]=points[j];
  const d=Math.hypot(u-x,v-z);
  if(d<.001)continue;
  const n=Math.ceil(d/.064);
  for(const sign of [-1,0,1])for(let i=0;i<=n;i++){
    const s=x+(u-x)*i/n+sign*(v-z)*.334/d;
    const t=z+(v-z)*i/n-sign*(u-x)*.334/d;
    top=Math.max(top,unroll(s,t));worst=Math.min(worst,unroll(s,t,12));
    total++;
  }
 }
}
console.log({routeProbes:total,largestStoneOffset:top,narrowestWellOffset:worst});
assert.ok(top<.043&&worst>-.023);

