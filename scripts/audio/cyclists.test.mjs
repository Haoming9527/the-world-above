import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { createCyclists,cycleMotion,cycleSamples } from '../../src/audio/cyclists.js'
import { frame } from '../../src/audio/acoustics.js'
import { course } from '../../src/citylife/course.js'
import { Rider } from '../../src/citylife/rider.js'
import { FRONT,REAR,PITCH,BELT_TEETH } from '../../src/cycles/drive.js'
import { rideDimensions } from '../../src/civic/ride.js'
import { toSHZ,toXYZ } from '../../src/base/space.js'

function bicycle(id=23,type=1,scale=1) {
  const track=course([[-30,0,4],[30,0,4],[30,-20,4],[-30,-20,4]],()=>.119)
  const rider=new Rider(id,track,0,type,2,5)
  rider.look={bikeFrame:scale,phase:.27}
  rider.reset(0)
  return rider
}
function trace() {
  const moves=[],bank={}
  const ctx={state:'running',createBuffer(n,len,hz){
    const data=new Float32Array(len)
    return {duration:len/hz,length:len,numberOfChannels:n,getChannelData:()=>data}
  }}
  const play=createCyclists(ctx,{
    ready:key=>!!bank[key],
    install:clips=>Object.assign(bank,clips),
    set(t,key,route,gain,p,hz,ratio){moves.push({t,key,route,gain,p,hz,ratio})}
  })
  return {moves,bank,update:(v,riders,t)=>play(v,{seconds:t,cyclists:riders},t)}
}
const tau=Math.PI*2
const ear=frame({zone:'street',position:toXYZ(0,1.754,2.2)})
const near=(x,y,tol=1e-6)=>assert(Math.abs(x-y)<tol,`${x} expected near ${y}`)

test('The pulse train tracks the modeled belt teeth and crank for all frame sizes',()=>{
  const {belt,tread}=cycleSamples()
  for(const y of [belt,tread]) {
    assert(y.every(x=>Number.isFinite(x)&&Math.abs(x)<.84))
    const step=y.reduce((u,x,i)=>u+(x-y.at(i-1))**2,0)/y.length
    assert((y[0]-y.at(-1))**2<step*6)
  }
  assert.equal(belt.length*50/16000,BELT_TEETH)
  for(const type of [1,2])for (const scale of [.858,.933,1,1.086]) {
    const rider=bicycle(27,type,scale)
    const shape=type===1?rideDimensions.bicycle:rideDimensions.trike
    const start=cycleMotion(rider)
    const offset=toSHZ(start.patch).x-rider.actor.s
    near(offset,shape.wheelbase*scale/(type===1?2:3)/(1-.119/2560))
    for (const v of [1.75,3.02,4.261,5.48]) {
      rider.actor.cycle.speed=v
      rider.actor.travel=v
      const motion=cycleMotion(rider,start)
      near((motion.phase-start.phase)*FRONT/PITCH,v*REAR/(shape.radius*scale*PITCH))
      near(motion.roll*50,v*REAR/(shape.radius*scale*PITCH))
    }
  }
})

test('Curbside pressure and direction follow a real rider through the crossing',()=>{
  const none={x:10000,y:42,z:3},motion={x:0,y:0,z:0}
  for (const fps of [17,30,60,96]){
    const rider=bicycle()
    const {update,moves,bank}=trace()
    for(let i=1;i<=9*fps;i++) {
      rider.decide(none,motion,[],[rider])
      rider.step(i/fps,none)
      update(ear,[rider],i/fps)
    }
    const passes=moves.filter(m=>m.key==='wheel23')
    assert.equal(Object.keys(bank).length,2)
    assert.equal(passes.at(-1).gain,0)
    assert(passes[0].p.side<-.94&&passes.at(-2).p.side>.94)
    assert(passes[4].ratio>1.011&&passes.at(-6).ratio<.996)
    const loudest=passes.reduce((prev,row)=>row.gain>prev.gain?row:prev)
    // Tread variation can move the loudest instant within a revolution.
    // Verify pressure at the true closest approach separately.
    const closest=passes.filter(m=>m.gain>0).reduce((x,y)=>x.p.distance<y.p.distance?x:y)
    const perpendicular=Math.hypot(2.2,1.754-.119-.033)
    near(closest.p.distance,perpendicular,.006)
    assert(Math.abs(closest.p.side)<.063)
    const pressure=2.371/Math.hypot(closest.p.distance,2.371)
    const expected=.216*pressure*(.957+.061*Math.cos(5*closest.t/.35))
    near(closest.gain,expected)
    assert(loudest.gain/closest.gain<1.14&&Math.abs(loudest.t-closest.t)<Math.PI*.35/5+1/fps)
    assert(moves.every(row=>row.route==='point'))
  }
})

test('Braking disengages the belt, acceleration reengages it, and both sources stop at rest',()=>{
  const rider=bicycle()
  rider.reset(5.1)
  const {moves,update}=trace()
  const prior=[3.43,2.6,2.46,1.6,.91,.41,.11,.61,.88,1.124,1.31,3.092]
  const on=[1,1,0,0,0,0,0,0,0,1,1,1]
  for (let i=0;i<prior.length;i++){
    rider.actor.cycle.speed=prior[i]
    update(ear,[rider],.05*i)
    const belt=moves.findLast(s=>s.key==='belt23')
    const wheel=moves.findLast(s=>s.key==='wheel23')
    assert.equal(Number(belt.gain>0),on[i])
    assert.equal(wheel.gain>0,prior[i]>.134)
  }
})

test('Rider count is bounded and absent, hidden, platform and indoor riders stay silent',()=>{
  const fleet=Array.from({length:66},(_,i)=>bicycle(i,1,.976))
  fleet.forEach((r,i)=>r.reset(4+i*.03))
  const {update,moves,bank}=trace()
  update(frame(),fleet,0)
  update({...ear,platform:true},fleet,.032)
  update({...ear,ride:{kind:'boat'}},fleet,.061)
  update(ear,[{}, {actor:{cycle:{}}}],.092)
  assert.equal(Object.keys(bank).length,0)
  update(ear,fleet,.13)
  assert.equal(moves.filter(m=>m.gain>0).length,4)
  for(const r of fleet)r.actor.present=false
  update(ear,fleet,.16)
  assert.equal(moves.slice(4).filter(m=>m.gain===0).length,4)
  update(ear,fleet,.18)
  assert.equal(moves.length,8)
})
