import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Vector3,Texture} from 'three';
import {createCycles} from '../src/cycles/index.js';
import {Bench,F} from '../src/cycles/workshop.js';
import {HUB,WHEELBASE,wheel} from '../src/cycles/wheels.js';
import {DRIVE_LINE,BB} from '../src/cycles/drive.js';
import {joints} from '../src/civic/articulation.js';
import {createRide} from '../src/civic/ride.js';
import {chainGeometry} from '../src/riding/chain.js';
import {fixAxles,hardware} from '../src/riding/hardware.js';

const bench=new Bench(0,true);
hardware(bench);
const parts=new Map();
for(const [k,[id,start]] of bench.ranges.entries()){
  if(!parts.has(id))parts.set(id,[]);
  const end=bench.ranges[k+1]?.[1]??bench.count;
  for(let i=start;i<end;i++)parts.get(id).push(new Vector3().fromArray(bench.pos,3*i));
}

test('Wheel fasteners stay fixed in each dropout without splitting any triangles',async()=>{
  const cycles=await createCycles({loader:{load:()=>new Texture()}});
  for(const index of [0,1]){
    const bike=await createRide(cycles,{index});
    const g=bike.body.children[0].levels[0].object.children[0].geometry;
    const {position,skinIndex}=g.attributes,ids=skinIndex.clone();
    fixAxles(ids,position);
    const ends=new Set();
    for(let i=0;i<ids.count;i++)if(ids.getX(i)!==skinIndex.getX(i)){
      const front=skinIndex.getX(i)===joints.front;
      assert.ok(front||skinIndex.getX(i)===joints.rear);
      assert.equal(ids.getX(i),front?joints.fork:joints.frame);
      const z=position.getZ(i)-(front?0:WHEELBASE);
      assert.ok(Math.hypot(position.getY(i)-HUB,z)<.0141);
      if(Math.abs(position.getX(i))>.06)ends.add((front?1:2)*Math.sign(position.getX(i)));
    }
    assert.equal(ends.size,4);
    for(let i=0;i<g.index.count;i+=3){
      const a=g.index.getX(i),b=g.index.getX(i+1),c=g.index.getX(i+2);
      if(ids.getX(a)===skinIndex.getX(a)&&ids.getX(b)===skinIndex.getX(b)&&ids.getX(c)===skinIndex.getX(c))continue;
      assert.equal(ids.getX(a),ids.getX(b));
      assert.equal(ids.getX(b),ids.getX(c));
    }
    bike.dispose();
  }
});

test('Spoke heads and retaining collars line up with the original rim and hub drillings',()=>{
  for(const rear of [false,true]){
    const hub=parts.get(rear?joints.rear:joints.front);
    const wires=[],valves=[];
    class Survey extends Bench {
      pipe(s,a,b,r,...rest){
        if(s===F.steel&&r===.00103)wires.push(a);
        if(s===F.steel&&r===.003)valves.push(b);
        super.pipe(s,a,b,r,...rest);
      }
    }
    wheel(new Survey(0,true),false,rear);
    assert.equal(wires.length,32);
    assert.equal(valves.length,1);
    for(const [x,y,z] of wires){
      assert.ok(hub.some(p=>x*p.x>0&&Math.hypot(p.y-y,p.z-z)<.0014));
    }
    const stem=new Vector3(...valves[0]);
    assert.ok(hub.some(p=>p.distanceTo(stem)<.007));
  }
});

test('The close-range hardware stays in the shared buffer and clears moving surfaces',()=>{
  assert.ok(bench.count<=4096);
  const g=chainGeometry();
  assert.equal(g,chainGeometry());
  for(const points of parts.values())for(const p of points)assert.ok(g.boundingSphere.containsPoint(p));
  for(const id of [joints.front,joints.rear]){
    const {skinIndex,position}=g.attributes;
    let k=0;
    for(let i=0;i<skinIndex.count;i++)if(skinIndex.getX(i)===id){
      assert.ok(parts.get(id)[k++].equals(new Vector3().fromBufferAttribute(position,i)));
    }
    assert.equal(k,parts.get(id).length);
  }
  for(const p of parts.get(joints.driven)){
    assert.ok(p.x>DRIVE_LINE+.008&&p.x<.063);
    assert.ok(Math.hypot(p.y-HUB,p.z-WHEELBASE)>.0142);
  }
  for(const [id,z,disc] of [[joints.frame,WHEELBASE,-.055],[joints.fork,0,-.041]]){
    const hose=parts.get(id).filter(p=>{
      const r=Math.hypot(p.y-HUB,p.z-z);
      return r>.060&&r<.115;
    });
    assert.ok(hose.length&&hose.every(p=>p.x<disc-.002));
  }
  for(const s of [-1,1]){
    const face=parts.get(joints.crank).filter(p=>s*p.x>.1&&Math.hypot(p.y-BB[1],p.z-BB[2])<.005);
    assert.ok(face.length&&face.every(p=>s*p.x>.085+.016));
  }
});
