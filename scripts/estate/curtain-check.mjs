// Rebuild both sources for each compound and decode what the fragment
// shader actually receives. This runs with Node and needs no GL context.
import assert from 'node:assert/strict';
import {measure} from './survey.mjs';
import {estate,cladding as F} from '../../src/land/estate/plans.js';
import {design} from '../../src/land/estate/near.js';
import {glazing} from '../../src/land/estate/joinery.js';
import {seat,pitch,depth} from '../../src/land/estate/folds.js';
import {corePlans} from '../../src/land/estate/cores.js';
import {Blocks} from '../../src/land/estate/blocks.js';
import {lots,LIP} from '../../src/land/estate/lots.js';
import {highRise} from '../../src/land/estate/landmarks.js';
import {R,toXYZ} from '../../src/base/space.js';

const lite=glazing().attributes.position;
const survey=measure(),parts=new Blocks(),book=lots(survey.homeCount),high=[];
for(let id=0;id<survey.homeCount;id++){
  if(survey.excludes.has(id))continue;
  const a=estate(survey,id);
  if(a.higher){
    high.push(a);
    parts.site(a.x,a.level,a.z,a.yaw,a.seed);
    highRise(parts,a);
  }
  book.add(a);
}
const cores=corePlans(parts,high,survey.homeCount);
const {u}=book.finish(cores.data);
const lotsData=u.uLots.value.image.data,start=4*u.uCoreBegin.value;
assert.equal(start,4*(u.uMirrorBegin.value+4*survey.homeCount));
assert.ok(start+cores.data.length<=lotsData.length);
assert.ok(cores.data.every(Number.isFinite));
const heads=new Map(high.map(a=>[lotsData[start+a.id],a]));
assert.equal(heads.size,high.length);
assert.ok(!heads.has(0));
for(let i=0;i<survey.homeCount;i++){
  const h=lotsData[start+i];
  if(h)assert.equal(heads.get(h)?.id,i);
}
const values=i=>lotsData.subarray(start+4*i,start+4*i+4);
const close=(u,v,eps=.001)=>assert.ok(Math.abs(u-v)<eps,`${u} vs ${v}`);
let total=0,windows=0,drums=0,flats=0,adjacent=0;
for(const [head,a] of heads){
  const [x,y,z,n]=values(head+1),[c,s,j,k]=values(head+2);
  const [extent,H,side,owner]=values(head+3);
  assert.equal(owner,a.id);
  assert.ok(n>=1&&Number.isInteger(n));
  const origin=toXYZ(a.x,a.level,a.z);
  close(origin.x,x);close(origin.y,y);close(origin.z,z);
  close(Math.cos(a.x/R),c);close(Math.sin(a.x/R),s);
  close(Math.cos(a.yaw),j);close(Math.sin(a.yaw),k);
  const near=Array.from(values(head)).filter(Boolean);
  assert.equal(new Set(near).size,near.length);
  assert.ok(!near.includes(head));
  for(const ptr of near)assert.ok(heads.has(ptr));
  adjacent+=near.length;
  const {details,facades}=design(survey,a.id);
  for(let r=0;r<n;r++){
    const index=head+4+3*r;
    const [cx,cy,cz,profile]=values(index);
    const [w,h,d,kind]=values(index+1);
    assert.ok(w>0&&h>0&&d>0&&Math.abs(cx)+w<=extent&&Math.abs(cz)+d<=side);
    assert.ok(cy+h<=2*H+.001);
    assert.ok(details.some(p=>!p.level&&p.kind===kind&&p.profile===profile&&
      Math.max(Math.abs(p.x-cx),Math.abs(p.z-cz),Math.abs(p.lift-(cy-h)),
        Math.abs(.5*p.w-w),Math.abs(.5*p.h-h),Math.abs(.5*p.d-d))<.001),
      'No building at indexed volume '+a.id+'/'+r);
    total++;
  }
  for(const f of facades){
    if(f.kind!==F.tower&&f.kind!==F.terrace)continue;
    assert.equal(f.foundation,0);
    for(let row=0;row<f.floors;row++)for(let col=0;col<f.cols;col++){
      const packed=Math.fround(16384*row+256*f.side+col);
      assert.equal(packed>>14,row);
      assert.equal((packed>>8)&63,f.side);
      assert.equal(packed&255,col);
      windows++;
    }
    if(f.kind===F.tower){
      const drum=f.side>=4,span=drum?f.opening.height:f.opening.width;
      const toe=seat(span);
      if(drum)drums++;else flats++;
      assert.ok(toe>0&&toe<=depth&&toe/span<=pitch+.000001);
      assert.ok(LIP+toe<.470);
      // End points of the real unit have the two optical setbacks.
      const offsets=[];
      for(let i=0;i<lite.count;i++){
        const fraction=drum?1-lite.getY(i):.5+lite.getX(i);
        offsets.push(LIP+toe-(lite.getZ(i)+toe*fraction));
      }
      close(Math.min(...offsets),.128);
      close(Math.max(...offsets),.128+toe);
    }
  }
}
assert.equal(total,cores.sections);
assert.ok(flats&&drums&&adjacent&&windows);
console.log({towers:high.length,volumes:total,adjacent,windows,drums,flats,bytes:cores.data.byteLength});
