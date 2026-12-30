// Exercise the partition with the static and streamed solids in range
// of the Express. Compare every packed float, including the lease ID,
// turn, buried footing, packed horizon and shutter state.
import assert from 'node:assert/strict';
import {Group} from 'three';
import {measure} from './survey.mjs';
import {toXYZ} from '../../src/base/space.js';
import {estate,cladding as F} from '../../src/land/estate/plans.js';
import {lowRise,highRise} from '../../src/land/estate/landmarks.js';
import {Blocks} from '../../src/land/estate/blocks.js';
import {palette} from '../../src/land/estate/shade.js';
import {houses} from '../../src/land/estate/housing.js';

const parts=new Blocks(),survey=measure(),group=new Group(),site=new Set();
for(let i=0;i<survey.homeCount;i++){
  if(survey.excludes.has(i))continue;
  const a=estate(survey,i);
  if(Math.hypot(a.x-300,a.z+450)>700)continue;
  site.add(i);
  parts.site(a.x,a.level,a.z,a.yaw,a.seed);
  (a.higher?highRise:lowRise)(parts,a);
}
assert.ok([...houses.keys()].every(id=>site.has(id)));
const pages=[...parts.batches.values()];
const horizon=Uint16Array.from({length:4*survey.homeCount},(_,i)=>(i*371)&4095);
const material=palette({}),trim=new Set();
const pool=parts.finish((profile,extra)=>{
  const coat=material(profile,extra);
  if(extra)trim.add(coat);
  return coat;
},group,horizon);
assert.equal(trim.size,1);
pool.update(toXYZ(300,55,-450),3,null);

const walls=[F.lime,F.ceramic,F.tower,F.shed,F.brick,F.terrace,F.shop,F.shaft,F.lantern,F.loft];
const expected=new Map();
function count(data,profile,near,delta,extra){
  const bytes=Buffer.from(data.buffer,data.byteOffset,data.byteLength);
  for(let i=0;i<data.length;i+=20){
    const kind=data[i+12]&31;
    const id=profile+'/'+near+'/'+bytes.toString('base64',4*i,4*(i+20));
    const n=(expected.get(id)??0)+delta;
    if(delta<0){
      assert.equal(extra,profile===0&&!walls.includes(kind));
      assert.ok(n>=0);
    }
    if(n)expected.set(id,n);
    else expected.delete(id);
  }
}
for(const {data,profile,level} of pages)count(new Float32Array(data),profile,!!level,1);
for(const mesh of group.children){
  if(mesh.userData.depthOnly)continue;
  const {geometry:g,material:m}=mesh;
  const fields=g.attributes.fSite.data;
  assert.equal(fields.stride,20);
  count(fields.array.subarray(0,g.instanceCount*20),m.defines.PROFILE,
    !!mesh.userData.detailLevel,-1,trim.has(m));
}
assert.equal(expected.size,0);
console.log({sites:site.size,solids:parts.partCount,packets:pool.calls});
