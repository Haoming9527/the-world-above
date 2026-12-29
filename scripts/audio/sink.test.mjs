import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { frame,SINK } from '../../src/audio/acoustics.js'
import { basinPoint,basinFlight,createSink } from '../../src/audio/sink.js'
import { FLIGHT,path } from '../../src/kitchen/water.js'
import { HIT_Y,SOURCE_Y } from '../../src/kitchen/wash.js'

const view=frame({position:{x:2.709,y:55.622,z:1.79}})
function setup() {
  const events=[],samples=[]
  const sink=createSink({
    once(v,n,g,opt) {events.push({n,g,opt})},
    set(t,n,route,g,p){samples.push({t,n,route,g,p})}
  },(lo,hi)=>(lo+hi)*.5)
  const step=(t,on,v=view)=>sink(v,{waterOn:on},t,t,v.zone==='home'?1:0)
  return {samples,events,step}
}
const near=(a,b,tolerance=1e-7)=>assert(Math.abs(a-b)<tolerance,`${a} expected within ${tolerance} of ${b}`)

test('Studio basin uses the actual jet flight and Coriolis offset',()=>{
  near(basinFlight,FLIGHT)
  const place=basinPoint()
  near(place.x,SINK.x-path(FLIGHT).z)
  near(place.y,SINK.y+HIT_Y-1.18)
  near(place.z,SINK.z)
  near(HIT_Y-SOURCE_Y,path(FLIGHT).y)
  assert.deepEqual(place,basinPoint([SINK.x,SINK.y,SINK.z]))
})

test('After the valve closes, the final parcel lands before the basket drains',()=>{
  for(const fps of [21,30,47,60,96]) {
    const {samples,events,step}=setup()
    for(let i=0;i<fps*5;i++)step(i/fps,i>=fps&&i<fps*3)
    const start=samples.find(v=>v.g>0)
    const end=samples.find(v=>v.g===0)
    for(const lag of [start.t-1,end.t-3])assert(lag>=FLIGHT-1e-8&&lag<=FLIGHT+1/fps)
    assert.equal(start.route,'speaker')
    assert(start.p.side>0&&start.p.vertical<0)
    assert.equal(events.length,1)
    assert.equal(events[0].n,'tap')
    assert.deepEqual(events[0].opt.position,basinPoint())
    assert(events[0].opt.slice.from>.12)
  }
})

test('A short spurt stops naturally and skips the longer drain recording',()=>{
  const {samples,events,step}=setup()
  for(let i=0;i<61;i++)step(i/40,i>=11&&i<16)
  assert.equal(samples.filter(v=>v.g>0).length,5)
  assert.equal(samples.at(-1).g,0)
  assert.equal(events.length,0)
})

test('Jumping or muting across a tap change emits no belated basin splash',()=>{
  for(const jump of [64,.16]) {
    const {samples,events,step}=setup()
    for(let i=0;i<53;i++)step(i/40,i>1)
    step(jump,false)
    assert.equal(samples.at(-1).g,0)
    assert.equal(events.length,0)
  }
  const {samples,events,step}=setup()
  for(let i=0;i<82;i++)step(i/40,i>1&&i<50,i<42?view:frame({zone:'street'}))
  assert.equal(samples.at(-1).g,0)
  assert.equal(events.length,0)
})
