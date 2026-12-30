// Resolve the same wall cuts, site plan and sampler addresses as a live
// build. A deliberately unaligned initial directory exercises padding.
import {readFileSync,writeFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';
import {measure} from '../survey.mjs';
import {district,gateways,pathDistance} from '../../../src/land/estate/yards/strand/plan.js';
import {placeCourts} from '../../../src/land/estate/yards/strand/courts.js';
import {layStones} from '../../../src/land/estate/yards/strand/field.js';
import {readSites} from '../../../src/land/estate/yards/grid.js';
import {Barriers} from '../../../src/controls/physics.js';
const survey=measure(),p=district(survey);
const raw=readFileSync(new URL('../../../public/estate/plots.bin',import.meta.url));
const crop=gateways(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength));
const tips=Buffer.from(crop);
const register=new Barriers(),courts=placeCourts(survey,p);
const atlas=layStones({parts:[]},p);
const start=[.063,.093,.154,.301,.171];
const parcel={u:{uLots:{value:{image:{data:start},dispose(){}}}},clearance:()=>Infinity};
const grid=readSites(crop,survey,parcel,register,[],atlas);
assert.equal(courts.places.length,42);
assert.deepEqual(courts.places.slice(38).map(({kind,s,z})=>[kind,s,z]),
  [...p.works.clock.benches,...p.works.shelter.benches].map(([s,z])=>['bench',s,z]));
assert.equal(p.figures.length,9);
assert.equal(p.figures.filter(q=>q.door).length,2);
assert.equal(p.plots.length,8);
assert.ok(atlas.max<128);
assert.ok(atlas.memory*4<4096000);
const data=parcel.u.uLots.value.image.data;
assert.ok(data.every(Number.isFinite));
assert.deepEqual(data.slice(0,start.length),new Float32Array(start));
const end=16+12*grid.stats.edgeCount;
assert.deepEqual(raw.subarray(end),tips.subarray(end),'Existing seats and public structures');
let changes=0,smallest=1e3,margin=1e3;
const slabs=[];
for(let i=0;i<grid.stats.edgeCount;i++){
 const [s,z,c,si,w,d,k]=grid.fields.subarray(i*8,i*8+7);
 const a=16+12*i;
 if(!tips.subarray(a,a+12).equals(raw.subarray(a,a+12))){
   changes++;
   assert.deepEqual(raw.subarray(a+8,a+12),tips.subarray(a+8,a+12));
   const ds=raw.readInt16LE(a+4)-raw.readInt16LE(a),dz=raw.readInt16LE(a+6)-raw.readInt16LE(a+2);
   assert.ok(w*2<Math.hypot(ds,dz)/3&&w>.16);
   smallest=Math.min(smallest,2*w);
   for(let j=0;j<=4;j+=4){
      const x=tips.readInt16LE(a+j)-raw.readInt16LE(a),y=tips.readInt16LE(a+j+2)-raw.readInt16LE(a+2);
      assert.ok(Math.abs(x*dz-y*ds)/Math.hypot(ds,dz)<.708,'Half tick gate deviation');
   }
 }
 if(s< -280||s>353||z> -246||z< -469)continue;
 slabs.push({id:i,a:[s-c*w,z+si*w],b:[s+c*w,z-si*w],w:2*d,k});
}
for(const {id,x,z,a,w,d} of p.figures){
 const score={s:x,z,c:Math.cos(a),si:Math.sin(a),w,d,r:0};
 for(const row of slabs){
   const [s,t]=row.a,[u,v]=row.b;
   if(Math.hypot(s-x,t-z)>Math.hypot(u-s,v-t)+Math.hypot(w,d)+3)continue;
   const n=Math.ceil(Math.hypot(u-s,v-t)/.045);
   for(let k=0;k<=n;k++){
    const dist=pathDistance(score,s+(u-s)*k/n,t+(v-t)*k/n)-row.w*.5;
    assert.ok(dist>.62,'Occupied porch '+id+' vs wall '+row.id);
    margin=Math.min(margin,dist);
   }
 }
}
console.log({changes,smallest,margin,shapes:p.surface.length,peak:atlas.max,refs:atlas.refs,bytes:4*atlas.memory});
if(process.env.OUT){
 const safe=JSON.stringify({...p,slabs},(k,v)=>['mass','lease'].includes(k)?undefined:v);
 writeFileSync(process.env.OUT,safe);
}

