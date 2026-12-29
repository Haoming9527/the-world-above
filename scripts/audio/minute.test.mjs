import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { createMinute,minuteLengths,minuteSamples } from '../../src/audio/minute.js'
import { minute,modes } from '../../src/audio/bronze.js'
import { frame,relative,transmission } from '../../src/audio/acoustics.js'
import { at,site } from '../../src/audio/sites.js'
import { flight,arrest } from '../../src/plummet/dynamics.js'
import { BAR,BALL,LIFT,carriageHeight } from '../../src/plummet/measure.js'
import { regulator } from '../../src/plummet/clock.js'

const drop=at(BALL.s,BALL.h,BALL.z)
const contact=at(flight.hit.s,BALL.landing,BALL.z)
const face=at(BAR.s,BAR.h,BAR.z)
const listener=frame({zone:'street',position:at(-131.86,1.736,102.37),place:'Pine Prospect'})
site(listener,transmission(listener))
const near=(a,b,tolerance=1e-6)=>assert(Math.abs(a-b)<tolerance,`${a} expected within ${tolerance} of ${b}`)
const sr=24000
function setup() {
  const clips={},shots=[],moves=[]
  const ctx={state:'running',createBuffer(n,len,rate) {
    const data=new Float32Array(len)
    return {length:len,numberOfChannels:n,duration:len/rate,getChannelData:()=>data}
  }}
  const mix={
    ready:name=>!!clips[name],
    install:entries=>Object.assign(clips,entries),
    once(view,name,gain,options){shots.push({name,gain,options})},
    set(t,key,route,gain,p,hz,rate,tau,origin,source){moves.push({t,key,route,gain,p,hz,rate,tau,origin,source})}
  }
  return {engine:createMinute(ctx,mix),clips,shots,moves}
}

test('Cast bar and cushion agree with the actual plummet dimensions and arrest',()=>{
  near(minute.arc,flight.hit.s)
  near(minute.fall,flight.stop)
  near(minute.arrest,arrest)
  assert(BAR.delay>0&&BAR.delay<arrest)
  const f=4.730040745**2/(2*Math.PI*BAR.length**2)*BAR.thickness*Math.sqrt(103.4e9/(12*8770))
  assert(modes[0][0]<f&&modes[0][0]>f*.986)
  assert(modes.every(([hz,tau])=>hz<sr*.45&&tau>0))
  const pcm=minuteSamples()
  for(const [name,seconds] of Object.entries(minuteLengths)) {
    const a=pcm[name]
    assert.equal(a.length,Math.round(seconds*sr))
    assert(a.every(Number.isFinite))
    near(a.at(-1),0)
    near(a.reduce((max,x)=>Math.max(max,Math.abs(x)),0),.865)
  }
  const crossings=[]
  const signal=pcm.cast
  for(let i=sr;i<sr*3;i++)if(signal[i]<=0&&signal[i+1]>0)crossings.push(i)
  near((crossings.length-1)*sr/(crossings.at(-1)-crossings[0]),modes[0][0],.07)
  const energy=sec=>signal.subarray(sr*sec,sr*(sec+1)).reduce((sum,x)=>sum+x*x,0)
  near(10*Math.log10(energy(2)/energy(1)),-20*Math.LOG10E/modes[0][1],.04)
})

test('Manual and scheduled strokes each emit one plate and one saddle at their own origins',()=>{
  for(const fps of [17,25,60,96]) {
    const {engine,shots,clips}=setup()
    const clock=regulator(
      ()=>engine.play(listener,'plummet-release',drop,1),
      ()=>engine.play(listener,'plummet-strike',contact,1)
    )
    assert(clock.call())
    assert(!clock.call())
    let first
    for(let i=1;i<65*fps;i++) {
      clock.advance(1/fps)
      engine.update(listener,i/fps,i/fps,clock.time)
      if(i===20*fps)first=clips.cast
    }
    assert.equal(first,clips.cast)
    assert.deepEqual(Object.keys(clips).sort(),['cast','saddle'])
    const sequence=['latch','escapement1','saddle','cast','car']
    assert.deepEqual(shots.map(s=>s.name),[...sequence,...sequence])
    for(let i of [0,5]){
      assert.equal(shots[i].options.position,drop)
      assert.equal(shots[i+2].options.position,contact)
      assert.deepEqual(shots[i+3].options.position,face)
      near(shots[i+3].options.delay,BAR.delay)
      near(shots[i+4].options.delay,.71)
    }
  }
})

test('The hoist descends empty, waits for the ball and raises under load',()=>{
  const {engine,moves}=setup()
  for(const age of [7,13,20,31,34,51])engine.update(listener,600+age,275+age,age)
  assert.equal(moves.length,5)
  const [down,wait,up,across,idle]=moves
  for(const [t,row] of [[7,down],[20,up]]) {
    near(row.p.distance,relative(listener,at(minute.arc,carriageHeight(t),LIFT.z)).distance)
    near(row.origin,275)
    assert.equal(row.source,'traction')
    assert.equal(row.route,'point')
  }
  assert.equal(wait.gain+idle.gain,0)
  assert(up.gain>down.gain && up.rate<down.rate)
  assert(across.gain>0&&across.rate<up.rate)
})

test('A remote drop never wakes the studio, vehicle or sound generator',()=>{
  const {engine,clips,shots,moves}=setup()
  for(const v of [frame(),frame({zone:'street',position:at(62,2,107)}),
    frame({position:listener.position,aboard:{kind:'rail',speed:10}})]) {
    site(v,transmission(v))
    engine.play(v,'plummet-release',drop,1)
    engine.play(v,'plummet-strike',contact,1)
    engine.update(v,5,5,5)
  }
  assert.deepEqual(clips,{})
  assert.deepEqual(shots,[])
  assert.deepEqual(moves,[])
  engine.update(listener,5,5,5)
  engine.update(frame(),5.1,5.1,5.1)
  engine.update(frame(),5.2,5.2,5.2)
  assert.equal(moves.length,2)
  assert(moves[0].gain>0)
  assert.equal(moves[1].gain,0)
})
