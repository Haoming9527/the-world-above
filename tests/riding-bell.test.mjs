import {test} from 'node:test';
import assert from 'node:assert/strict';
import {bellGesture,stroke} from '../src/riding/bell.js';

function rig(){
  const b={riding:true,bell:0,strikes:0,lastRing:-Infinity};
  const hand=bellGesture();
  let now=0;
  function step(dt,taps=0){
    b.bell+=taps;
    now+=dt;
    hand.update(b,dt,now);
    assert.ok(hand.reach>=0&&hand.reach<=1);
    assert.ok(hand.cloth>=0&&hand.cloth<=1);
    assert.ok(hand.turn>=-stroke&&hand.turn<=0);
    assert.equal(hand.pressure,-hand.turn/stroke);
    if(hand.turn)assert.equal(hand.reach,1,'The thumb must reach the button before moving it');
  }
  return {b,hand,step};
}

test('Bell starts once at the mechanical trip, independent of frame rate',()=>{
  for(const fps of [15,24,30,48,60,90,120,144]){
    const {b,hand,step}=rig();
    for(let frame=1;frame<=fps;frame++){
      step(1/fps,Number(frame===1));
      assert.equal(b.strikes,Number(frame/fps>=.181));
      if(frame/fps<.125)assert.ok(hand.reach<1);
      if(frame/fps>.492)assert.equal(hand.reach,0);
    }
    assert.ok(Math.abs(b.lastRing-Math.ceil(fps*.181)/fps)<1e-9);
  }
});

test('Slack gathers behind the cuff and relaxes after release on the simulation clock',()=>{
  const samples=[.125,.19,.277,.492,.86];
  let reference;
  for(const fps of [1,15,24,30,60,144]){
    const {hand,step}=rig();
    let now=0;
    const results=[];
    step(0,1);
    for(const time of samples){
      while(now<time){
        const next=Math.min(time,now+1/fps);
        step(next-now);
        now=next;
      }
      results.push(hand.cloth);
      if(time===.492)assert.ok(hand.reach<1e-12);
    }
    const [touch,chime,hold,release,settled]=results;
    assert.ok(.64<touch&&touch<.82);
    assert.ok(.92<chime&&chime<.97&&hold>chime);
    assert.ok(.08<release&&release<.18);
    assert.equal(settled,0);
    reference??=results;
    results.forEach((value,i)=>assert.ok(Math.abs(value-reference[i])<.001));
  }
});

test('The spring buffers a rapid second ring and coalesces key chatter',()=>{
  for(const taps of [[1,1],[2,0],[1,7]]){
    const {b,hand,step}=rig();
    step(.047,taps[0]);step(.003,taps[1]);step(.132);
    assert.equal(b.strikes,1);
    assert.equal(hand.turn,-stroke);
    step(.102);
    assert.equal(hand.reach,1);
    assert.equal(b.strikes,1);
    step(.05);
    assert.equal(b.strikes,2);
    assert.equal(hand.turn,-stroke);
    step(1);
    assert.equal(hand.reach,0);
    assert.equal(b.strikes,2);
  }
});

test('A tap during recovery reverses the reach from its current position',()=>{
  for(const t of [.277,.287,.32,.37,.418,.48,.51]){
    const {b,hand,step}=rig();
    step(t,1);
    const before=hand.reach;
    step(0,1);
    assert.ok(Math.abs(hand.reach-before)<1e-12);
    step(.13);
    assert.equal(hand.reach,1);
    step(.2);step(.4);
    assert.equal(b.strikes,2);
    assert.equal(hand.reach,0);
  }
});

test('Holding the simulation clock holds the gesture, and parking clears queued strikes',()=>{
  const {b,hand,step}=rig();
  step(.151,2);
  const before=hand.turn,fold=hand.cloth;
  for(let i=0;i<40;i++)step(0);
  assert.equal(hand.turn,before);
  assert.equal(hand.cloth,fold);
  assert.equal(b.strikes,0);
  step(.043);
  assert.equal(b.strikes,1);
  b.bell=0;b.riding=false;
  step(0);
  assert.equal(hand.reach,0);
  assert.equal(hand.cloth,0);
  b.riding=true;
  step(1);
  assert.equal(b.strikes,0);
  step(.196,1);
  assert.equal(b.strikes,1);
});
