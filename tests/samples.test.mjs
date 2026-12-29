import {coverageBudget} from '../src/view/samples.js';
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

