import {coverageBudget,plateBudget} from '../src/view/samples.js';
import {integrationInterval} from '../src/optics/integration.js';
import {test} from 'node:test';
import assert from 'node:assert/strict';

test('Choose matching colour and depth sample counts with explicit compact support',()=>{
  const choices=new Int32Array([8,4,2]);
  assert.deepEqual(coverageBudget(choices,choices,8,6),[2,2,4,4]);
  assert.deepEqual(coverageBudget(choices,[4],8,6),[0,0,4,4]);
  assert.deepEqual(coverageBudget([4],[2],8,6),[0,0,0,0]);
  assert.deepEqual(coverageBudget([2],choices,8,6),[2,2,2,2]);
  assert.deepEqual(coverageBudget([],[],8,6),[0,0,0,0]);
  for(const [memory,cores] of [[4,8],[8,4],[undefined,12],[32,undefined]]){
    assert.deepEqual(coverageBudget(choices,choices,memory,cores),[0,0,4,4]);
  }
});

test('A missed compact exposure ages history without changing 60 Hz playback',()=>{
  let previous=0;
  for(let i=0;i<130;i++){
    const dt=i*.001;
    assert.equal(integrationInterval(dt,false),dt);
    const now=integrationInterval(dt,true);
    assert.ok(now>=previous&&now<=dt);
    if(i<=18)assert.equal(now,dt);
    if(i>=35)assert.ok(Math.abs(now-previous-.001)<1e-9);
    previous=now;
  }
  const history=seconds=>Math.exp(-14.1*integrationInterval(seconds,true));
  assert.ok(history(1/30)>.75&&history(1/30)<.79);
  assert.ok(history(.1)<.31);
});


test('A small display with spare coverage can render more rays without changing the delivery size',()=>{
  const counts=[2,2,4,4];
  assert.deepEqual(plateBudget(499,1080,0,counts,8192,1),{w:749,h:1620,samples:4});
  assert.deepEqual(plateBudget(1080,499,0,counts,8192,1),{w:1620,h:749,samples:4});
  assert.deepEqual(plateBudget(499,1080,0,counts,8192,0),{w:499,h:1080,samples:2});
  for(const [samples,tier,limit] of [
    [[0,0,4,4],0,8192],[[2,2,2,2],1,8192],[counts,2,4096],[counts,3,4096],[counts,0,1100]]){
    assert.deepEqual(plateBudget(499,1080,tier,samples,limit,1),{w:499,h:1080,samples:samples[tier]});
  }
});

test('Dropping adaptive resolution consistently releases the extra scene pixels',()=>{
  const counts=[2,2,4,4];
  for(const tier of [0,1])for(const [w,h] of [[499,1080],[748,995],[392,2361],[696,1600],[1092,1310]]){
    let area=Infinity;
    for(let n=100;n>=60;n--){
      const d=n/100,x=Math.round(w*d),y=Math.round(h*d);
      const plate=plateBudget(x,y,tier,counts,3072,d);
      const cost=plate.w*plate.h*plate.samples;
      assert.ok(plate.w>=x&&plate.h>=y);
      assert.ok(plate.w<=3072&&plate.h<=3072);
      if(plate.samples===4)assert.ok(plate.w*plate.h<=(tier===0?1310720:1572864));
      if(n===60)assert.deepEqual(plate,{w:x,h:y,samples:2});
      assert.ok(cost<=area);
      area=cost;
    }
  }
});
