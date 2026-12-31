import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {toSHZ} from '../src/base/space.js';
import {promenade} from '../src/harbour/concourse.js';
import {stair,ramp} from '../src/harbour/plan.js';
import {rainBeds} from '../src/harbour/avenue.js';
import {passageWear} from '../src/harbour/wear.js';
import {channelFall} from '../src/harbour/channel.js';
import {quayVerge} from '../src/quarter/nursery.js';
import {ribbons} from '../src/quay/plinth.js';
import {COURT} from '../src/quay/address.js';
import {GROVE} from '../src/grove/index.js';

test('the paving is continuous with the ferry walk and follows the traffic',()=>{
  const m=new T.MeshStandardMaterial();
  const app={scene:new T.Scene(),quay:{light:{decorate(){}}}};
  const spans=[];
  const p=ribbons(app,{rect(...args){spans.push(args)}});
  promenade(p,{limestone:m,paving:m,brick:m});
  p.commit();
  assert.equal(spans.length,1);
  assert.deepEqual(spans[0].slice(0,5),[-190,110.001,-132,-118,COURT]);
  const a=new T.Vector3(),b=a.clone(),c=a.clone(),mid=a.clone();
  function deckHeight({x,z}){
    // Only the bed and two sloping cheeks of the drain leave the
    // common walking datum. Its seat must support the 88 mm cover.
    const d=.142-Math.abs(z+124.048);
    if(d<=0)return COURT;
    if(d<.0025)return COURT-.0018*d/.0025;
    if(d<.004)return COURT-.0018;
    if(d<.008)return COURT-.0018*(.008-d)/.004;
    return COURT-channelFall(x)*Math.min(1,(d-.008)/.09);
  }
  const intrinsic=new T.Vector3();
  const elevation=p=>deckHeight(toSHZ(p,intrinsic));
  for(const {geometry:g} of p.root.children){
    const {position,color}=g.attributes;
    for(let j=0;j<position.count;j++){
      a.fromBufferAttribute(position,j);
      assert(Math.abs(toSHZ(a,mid).y-deckHeight(mid))<.00001);
      for(let k=0;k<3;k++)assert(color.getComponent(j,k)>0);
    }
    for(let j=0;j<g.index.count;j+=3){
      a.fromBufferAttribute(position,g.index.getX(j));
      b.fromBufferAttribute(position,g.index.getX(j+1));
      c.fromBufferAttribute(position,g.index.getX(j+2));
      mid.copy(a).add(b).add(c).multiplyScalar(1/3);
      // The fall tapers to zero on the last approach to a crossing.
      // Its chord must still follow the cylinder to submillimetre accuracy.
      const height=(elevation(a)+elevation(b)+elevation(c))/3;
      assert(Math.abs(toSHZ(mid).y-height)<.00013);
      assert(b.sub(a).cross(c.sub(a)).y>0);
    }
  }
  const stairhead=(stair.a+stair.b)/2,ramphead=(ramp.b+ramp.e)/2;
  for(const z of [-130,-128,-126.6,-123,-118]){
    assert(passageWear(stairhead,z)<passageWear(5.84,z));
  }
  assert(passageWear(ramphead,-131)<passageWear(ramphead+4,-131));
  for(const {spot,sign,z,fixture,s} of rainBeds){
    if(fixture!=='fountain'||s< -32||s>48)continue;
    const tap=spot-.081*sign;
    assert(passageWear(tap,z+.461)<passageWear(tap,z+2.377));
  }
  for(const x of [-61,0,71])assert.equal(passageWear(x,-110),1);
  for(const x of [-49,60])assert.equal(passageWear(x,-126),1);
});

test('uncut pockets clear the cycle route, walk, pear and market edge at maturity',()=>{
  const turf=[],set={
    shrub(species,x,z,h,angle,shade,variant,pad){
      const {radius,height}=GROVE[species];
      assert(pad>radius*h/height+.13);
      assert(x+pad< -7.064&&z-pad> -118);
      assert(Math.max(x+14,-110-z)>pad);
      assert(Math.hypot(x+10.773,z+111.52)>pad+.2);
      return true;
    }
  };
  assert(quayVerge(set,turf)>0);
  assert(turf.every(p=>p.depth>0&&p.width>0&&Number.isFinite(p.angle)));
});
