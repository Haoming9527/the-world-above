import {test} from 'node:test';
import assert from 'node:assert/strict';
import {bellGesture,stroke,touch,trip,returnAt,release,rearm,end} from '../src/riding/bell.js';

const repeatDelay=rearm-touch/2;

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
  function at(time){
    assert.ok(time>=now);
    step(time-now);
  }
  return {b,hand,step,at};
}

test('The reach precedes a short press, spring return and slower withdrawal',()=>{
  assert.ok(.22<touch&&touch<.28);
  assert.ok(.05<trip-touch&&trip-touch<.08);
  assert.ok(.015<returnAt-trip&&returnAt-trip<.04);
  assert.ok(.06<release-returnAt&&release-returnAt<.10);
  assert.ok(.24<end-release&&end-release<.32);
  assert.equal(rearm,(release+end)/2);
  assert.ok(.39<repeatDelay&&repeatDelay<.47);
  const {hand,b,step,at}=rig();
  step(touch/2,1);
  assert.equal(hand.reach,.5);
  at(touch);
  assert.equal(hand.reach,1);
  assert.equal(hand.pressure,0);
  at((touch+trip)/2);
  assert.ok(Math.abs(hand.pressure-.5)<1e-12);
  assert.equal(b.strikes,0);
  at(trip);
  assert.equal(b.strikes,1);
  assert.equal(hand.turn,-stroke);
  at(returnAt);
  assert.equal(hand.turn,-stroke);
  at((returnAt+release)/2);
  assert.ok(Math.abs(hand.pressure-.5)<1e-12);
  at(release);
  assert.equal(hand.reach,1);
  assert.equal(hand.pressure,0);
});

test('Bell starts once at the mechanical trip, independent of frame rate',()=>{
  for(const fps of [15,24,30,48,60,90,120,144]){
    const {b,hand,step}=rig();
    for(let frame=1;frame<=fps;frame++){
      step(1/fps,Number(frame===1));
      assert.equal(b.strikes,Number(frame/fps>=trip));
      if(frame/fps<touch)assert.ok(hand.reach<1);
      if(frame/fps>end)assert.equal(hand.reach,0);
    }
    assert.ok(Math.abs(b.lastRing-Math.ceil(fps*trip)/fps)<1e-9);
  }
});

test('Slack gathers behind the cuff and relaxes after release on the simulation clock',()=>{
  const samples=[touch/2,touch,trip,release,rearm,end,end+.35];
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
      if(time===end)assert.ok(hand.reach<1e-12);
    }
    const [outbound,contact,chime,hold,inbound,rest,settled]=results;
    assert.ok(.26<outbound&&outbound<.34);
    assert.ok(.86<contact&&contact<.92);
    assert.ok(.96<chime&&chime<.99&&hold>chime);
    assert.ok(.64<inbound&&inbound<.73);
    assert.ok(.06<rest&&rest<.13);
    assert.equal(settled,0);
    reference??=results;
    results.forEach((value,i)=>assert.ok(Math.abs(value-reference[i])<.001));
  }
});

test('Buffered taps coalesce and the hand withdraws halfway before pressing again',()=>{
  for(const [first,second,when] of [[1,1,.047],[2,0,0],[1,7,.047],[1,1,release],[1,1,rearm-.01]]){
    const {b,hand,step,at}=rig();
    step(when,first);
    step(0,second);
    at(rearm-.001);
    assert.ok(hand.reach>.5&&hand.reach<.51);
    at(rearm);
    assert.equal(b.strikes,1);
    assert.ok(Math.abs(hand.reach-.5)<1e-12);
    assert.ok(hand.cloth>hand.reach);
    assert.equal(hand.pressure,0);
    at(rearm+.001);
    assert.ok(hand.reach>.5&&hand.reach<.51);
    at(rearm+touch/4);
    assert.ok(hand.reach>.5&&hand.reach<1);
    at(repeatDelay+touch);
    assert.equal(hand.reach,1);
    assert.ok(hand.pressure<1e-12);
    at(repeatDelay+trip-.001);
    assert.equal(b.strikes,1);
    at(repeatDelay+trip+.001);
    assert.equal(b.strikes,2);
    assert.equal(hand.turn,-stroke);
    at(repeatDelay+end+.5);
    assert.equal(hand.reach,0);
    assert.equal(b.strikes,2);
  }
});

test('A tap after the hand has withdrawn halfway reverses from its current position',()=>{
  for(const t of [rearm,rearm+.01,(rearm+end)/2,end-.01,end,end+.03]){
    const {b,hand,step}=rig();
    step(t,1);
    const before=hand.reach;
    step(0,1);
    assert.ok(Math.abs(hand.reach-before)<1e-12);
    step(.01);
    assert.ok(hand.reach>before);
    step(touch-.01);
    assert.equal(hand.reach,1);
    step(end-touch);
    assert.equal(b.strikes,2);
    assert.equal(hand.reach,0);
  }
});

test('Holding the simulation clock holds the gesture, and parking clears queued strikes',()=>{
  const {b,hand,step}=rig();
  step((touch+trip)/2,2);
  const before=hand.turn,fold=hand.cloth;
  assert.ok(before<0&&before>-stroke);
  for(let i=0;i<40;i++)step(0);
  assert.equal(hand.turn,before);
  assert.equal(hand.cloth,fold);
  assert.equal(b.strikes,0);
  step((trip-touch)/2+.001);
  assert.equal(b.strikes,1);
  b.bell=0;b.riding=false;
  step(0);
  assert.equal(hand.reach,0);
  assert.equal(hand.cloth,0);
  b.riding=true;
  step(1);
  assert.equal(b.strikes,0);
  step(trip,1);
  assert.equal(b.strikes,1);
});
