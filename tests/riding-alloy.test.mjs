import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {joints} from '../src/civic/articulation.js';
import {F} from '../src/cycles/workshop.js';
import {chainGeometry} from '../src/riding/chain.js';

test('Only the swept grip tube carries flag 8 on both frames, with unchanged steel and 16-bit indices',()=>{
  const expected=F.steel.rgb.map(value=>Math.round(.86*value*65535));
  const market=chainGeometry(),courier=chainGeometry(true);
  assert.equal(market.index,courier.index);
  assert.ok(market.index.array instanceof Uint16Array);
  const {skinIndex,position,normal,uv,color}=market.attributes;
  const covered=g=>{
    const {start,count}=g.drawRange,verts=new Set();
    for(let i=start;i<start+count;i+=3){
      const a=g.index.getX(i),b=g.index.getX(i+1),c=g.index.getX(i+2);
      const tagged=Number(skinIndex.getW(a)===8)+Number(skinIndex.getW(b)===8)+Number(skinIndex.getW(c)===8);
      if(!tagged)continue;
      assert.equal(tagged,3,'all corners must select the same finish');
      verts.add(a).add(b).add(c);
    }
    return verts;
  };
  const tube=covered(market);
  assert.deepEqual(covered(courier),tube);
  const rows=new Map();
  for(const i of tube){
    assert.equal(skinIndex.getX(i),joints.steer);
    assert.deepEqual([...color.array.subarray(3*i,3*i+3)],expected);
    const side=Math.sign(position.getX(i));
    const run=.254*(uv.getX(i)*1024-268)/232;
    const phase=(uv.getY(i)*1024-780)/232;
    assert.ok(run>.015&&run<.236&&phase>-.001&&phase<1.001);
    // Subtract the 11.7 mm radius. Every sample around a ring must
    // return to one point on the curved centreline, including the seam.
    const n=new Vector3().fromBufferAttribute(normal,i);
    const centre=new Vector3().fromBufferAttribute(position,i).addScaledVector(n,-.0117);
    const row=rows.get(side*run)??{centre,turns:new Set()};
    assert.ok(centre.distanceTo(row.centre)<1e-6);
    row.turns.add(Math.round(40*phase));
    rows.set(side*run,row);
  }
  const gripAxis=new Vector3(.089,.020,.099).normalize();
  for(const side of [-1,1]){
    let front=Infinity,back=-Infinity;
    const half=[...rows].filter(([key])=>Math.sign(key)===side);
    assert.equal(half.length,25);
    for(const [,row] of half){
      assert.equal(row.turns.size,41);
      const {x,y,z}=row.centre;
      const gap=-.0196-gripAxis.dot(new Vector3(Math.abs(x)-.218,y-1.083,z-.223));
      front=Math.min(front,gap);back=Math.max(back,gap);
    }
    assert.ok(front<-.013&&back>.16,'the tube extends behind the collar lip');
  }
});
