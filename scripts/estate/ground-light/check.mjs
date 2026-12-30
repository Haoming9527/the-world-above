import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {skyCover,register} from '../../../src/land/estate/diffuse.js';
import {trees,species} from '../../../src/land/estate/trees.js';
import {readSites} from '../../../src/land/estate/yards/grid.js';
import {GROVE} from '../../../src/grove/index.js';
import {C} from '../../../src/base/space.js';
import {assemble} from './site.mjs';

const {parcel,survey}=assemble();
const initial=parcel.u.uLots.value.image.data;
const {head,begin,root,top,stats}=register(parcel,trees,species);
const registered=parcel.u.uLots.value.image.data;
assert.deepEqual(registered.subarray(0,initial.length),initial);
const sites=readFileSync(new URL('../../../public/estate/plots.bin',import.meta.url));
const courts=readSites(sites.buffer.slice(sites.byteOffset,sites.byteOffset+sites.byteLength),survey,parcel,null,[]);
const data=parcel.u.uLots.value.image.data;
assert.deepEqual(data.subarray(0,registered.length),registered);
assert.equal(courts.head,registered.length);
assert.equal(top*4096+4*stats.side*stats.side*4,courts.head);

// Scan the full sparse integer directory. Check both the 5-bit short list
// and the extended lists used by the more densely planted canal frontage.
let references=0,dense=0,occupied=0,planted=0;
const buildings=new Set(),roots=new Set();
for(let z=0;z<640;z++)for(let x=0;x<512;x++){
  const group=data[head+128*(z>>2)+(x>>2)];
  if(!group)continue;
  const marker=data[group+(x&3)+4*(z&3)];
  if(!marker)continue;
  occupied++;
  const first=marker<0?1-marker:begin+(marker>>5);
  const count=marker<0?data[-marker]:(marker&31);
  if(marker<0)dense++;
  assert.ok(count>0&&count<=stats.max&&first===begin+references+dense);
  references+=count;
  let planting=false;
  for(let j=first;j<first+count;j++){
    const key=data[j];
    assert.equal(Number.isInteger(key),true);
    if(key<0){
      planting=true;
      const index=-key-root;
      assert.ok(index>=0&&index<stats.trees);
      const record=-4*key,tag=data[record+2],stem=tag-Math.floor(tag);
      assert.ok(tag>=0&&tag<Object.keys(skyCover.profiles).length&&stem>0&&stem<1);
      assert.ok(data[record+3]>0);
      roots.add(index);
    }else{
      assert.ok(!planting,'The distant solar walk stops at the first planting');
      const index=(key-81920)/3;
      assert.ok(Number.isInteger(index)&&index<parcel.count&&data[4*key+2]>0);
      buildings.add(index);
    }
  }
}
for(let j=0;j<trees.byteLength;j+=6){
  const s=trees.getInt16(j,true)/3,z=trees.getInt16(j+2,true)/3;
  assert.ok(Math.abs(data[4*(root+j/6)]-s)<.001);
  assert.ok(Math.abs(data[4*(root+j/6)+1]-z)<.001);
  const kind=species[trees.getUint8(j+4)],size=trees.getUint8(j+5)/159;
  const pitch=GROVE[kind],entry=skyCover.profiles[kind];
  const k=4*(root+j/6),tag=data[k+2],index=Math.floor(tag);
  assert.equal(Object.keys(skyCover.profiles)[index],kind);
  assert.ok(Math.abs(tag-index-pitch.trunk*size)<.000001);
  assert.ok(Math.abs(data[k+3]*(pitch.radius*size)**2-entry[1])<.000001);
  if(parcel.clearance(s,z)>=.19)planted++;
}
assert.equal(references+dense,stats.span);
assert.equal(roots.size,stats.trees);
assert.equal(buildings.size,parcel.count-survey.excludes.size);
assert.ok(top*4096>=begin+stats.span);
// As a window moves by a quarter of its width, its usable overlap is
// 37.5% of the width each way. Leave room for bilinear interpolation.
for(const side of [128,256])for(let k=0;k<4;k++){
  const pitch=C/(512*side)*4**k;
  assert.equal(Number.isInteger(C/(pitch*side)),true);
  assert.ok(.375*side-10*4**k/pitch>=7);
}

// Independent quadrature of d*y/(pi*(d*d+x*x+y*y)^2) over the wall.
function projection(d,along,w,h){
  const r=Math.hypot(d,h);
  const span=x=>Math.atan2(2*w*x,x*x+along*along-w*w);
  return (span(d)-d/r*span(r))/(2*Math.PI);
}
let error=0;
for(const [d,along,w,h] of [[.12,0,1,1],[.7,.5,4,3],[3,6,5,10],[7,-4,10,23],[21,52,12,29]]){
  const n=512,dx=2*w/n,dy=h/n;
  let energy=0;
  for(let i=0;i<n;i++)for(let j=0;j<n;j++){
    const x=along-w+(i+.5)*dx,y=(j+.5)*dy;
    energy+=d*y*dx*dy/(Math.PI*(d*d+x*x+y*y)**2);
  }
  const fraction=projection(d,along,w,h);
  assert.ok(fraction>0&&fraction<.5);
  error=Math.max(error,Math.abs(fraction-energy));
}
assert.ok(error<.00001);
console.log(JSON.stringify({occupied,references,dense,buildings:buildings.size,planted,quadratureError:error,...stats},null,2));
