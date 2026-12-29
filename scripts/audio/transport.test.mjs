import test from 'node:test'
import assert from 'node:assert/strict'
import { frame, transmission, radioPath, indexRiver, doppler } from '../../src/audio/acoustics.js'
import { flyby, passengerLevels } from '../../src/audio/travel.js'
import { createField } from '../../src/audio/field.js'
import { toXYZ } from '../../src/base/space.js'
import { itinerary, river } from './itinerary.mjs'
import { banks } from '../../src/audio/cues.js'

function monitor() {
  const ctx={currentTime:0}, events=[], tracks={}
  const mixer={
    ready:()=>true,
    openView(){},
    poll(){},
    once(_,cue,gain,options) {
      assert(Number.isFinite(gain))
      events.push({cue,time:ctx.currentTime,options})
    },
    set(now,key,route,gain,side,hz,rate) {
      for (const value of [gain,hz,rate]) assert(value==null || Number.isFinite(value))
      assert(gain>=0)
      tracks[key]={now,gain,side,hz,rate}
    }
  }
  const field=createField(ctx,mixer,()=>.29)
  return {
    events,tracks,play:field.play,
    update(time,state) {
      ctx.currentTime=time
      return field.update(state)
    }
  }
}

test('full river survey follows the water level, quay edge and far meanders', () => {
  const shore=indexRiver(river)
  for (const [s,z] of river) {
    const pos=toXYZ(s,1.7,z)
    assert(Math.abs(shore(frame({position:pos})).distance-4.2)<.001)
  }
  const quay=z=>shore(frame({position:toXYZ(0,-1.5,z)})).distance
  assert(quay(-132)<1.01)
  assert(Math.abs(quay(-122)-Math.sqrt(101))<.04)
  assert(quay(40)>171)
  assert(shore(frame({position:toXYZ(0,1110,-232)})).distance>180)
})

test('source and observer velocities are independent, jumps cannot bend pitch', () => {
  const pos=(x,y=1,z=7)=>({x,y,z})
  const v=frame({position:pos(0)})
  const prior={source:pos(50),listener:pos(0)}
  const advance=flyby(v,pos(49.24),19,prior,.04)
  assert(Math.abs(advance.pitch-doppler(-19))<.0001)
  assert(advance.rel.distance>49.24)
  const retreat=flyby(v,pos(50.76),19,prior,.04)
  assert(retreat.pitch<1 && retreat.rel.distance<50.76)
  const walking=flyby(frame({position:pos(.08)}),pos(50),0,prior,.04)
  assert(Math.abs(walking.pitch-doppler(0,2))<.0001)
  assert.equal(flyby(v,pos(-50),19,prior,.04).pitch,1)
  assert.equal(flyby(v,pos(49.24),19,prior,200).pitch,1)
  assert.equal(flyby(frame({position:pos(12)}),pos(50),0,prior,.04).pitch,1)
  const cut=monitor()
  const source={kind:'rail',id:'T',speed:19,position:pos(32)}
  const data={position:pos(0),zone:'street',transit:[source],seconds:2}
  cut.update(.01,data)
  source.position=pos(31.24); data.seconds+=.04
  cut.update(.05,data)
  assert(cut.tracks.rail.rate>1)
  source.position=pos(30.48); data.seconds+=133
  cut.update(.09,data)
  assert.equal(cut.tracks.rail.rate,1)
})

test('closed coach and cabin attenuate the exterior, with a continuous opening', () => {
  for (const kind of ['rail','boat']) {
    let gain=0, cutoff=0
    const ride={kind,speed:0}
    for(let i=0;i<=256;i++) {
      const transfer=transmission(frame({aboard:{...ride,gate:i/256}}))
      assert(transfer.gain>gain && transfer.cutoff>cutoff)
      assert(transfer.gain<1 && transfer.cutoff<16000)
      gain=transfer.gain
      cutoff=transfer.cutoff
    }
    assert(transmission(frame({aboard:ride})).gain<gain*.26)
    const home={zone:'home',radio:true}
    assert.deepEqual(radioPath(frame({...home,aboard:ride})),radioPath(frame(home)))
    assert.deepEqual(transmission(frame({...home,aboard:ride})),transmission(frame(home)))
  }
})

test('at a constant speed of 25 m/s, bore reflections add about 3 dB to the wheels', () => {
  const levels=(speed,tunnel=0,kind='rail')=>passengerLevels({speed,tunnel,kind})
  assert.equal(levels(0).bogie,0)
  assert.equal(levels(0,0,'boat').screw,0)
  const open=levels(25), bore=levels(25,1)
  const diff=20*Math.log10(Math.hypot(bore.bore,bore.bogie)/open.bogie)
  assert(diff>2.5 && diff<3.5)
  assert.equal(bore.motorRate,open.motorRate)
  assert(levels(12).motorRate<open.motorRate && levels(50).motorRate>open.motorRate)
  assert(levels(8,0,'boat').bow>levels(2,0,'boat').bow)
})

test('discontinuous timetable edits cannot play a spurious closing warning', () => {
  const field=monitor()
  const train={kind:'rail',trainId:'R01',speed:0,gate:1}
  const data={zone:'street',transit:[],aboard:train,seconds:3}
  field.update(.04,data)
  train.gate=.9; data.seconds=182
  field.update(.08,data)
  assert(!field.events.length)
  train.gate=1; data.seconds+=.04
  field.update(.12,data)
  train.gate=.962; data.seconds+=.04
  field.update(.16,data)
  field.play('intercom')
  assert.equal(field.events.filter(e=>e.cue==='intercom').length,1)
})

test('real R01 and Gannet profiles give one closing signal and one fender impact per run', () => {
  for(const fps of [17,25,60,96]) {
    const route=itinerary(fps), field=monitor()
    for (const [i,state] of route.frames.entries()) {
      state.river=river
      field.update(i/fps,state)
      if(state.aboard) assert.equal(field.tracks[state.aboard.kind].gain,0,'duplicate exterior vehicle')
    }
    const events=key=>field.events.filter(e=>e.cue===key)
    const close=events('intercom'), fender=events('dock')
    assert.equal(close.length,1)
    assert(close[0].time>32.1 && close[0].time<32.5)
    assert.equal(fender.length,1)
    assert(fender[0].time>110 && fender[0].time<111)
    assert(field.tracks.orchard.gain>.1)
    for(const name of ['deck','metal','rubber']) {
      const hits=field.events.filter(e=>e.cue.startsWith(name))
      assert(hits.length>2 && hits.every(({cue})=>banks.line.cues[cue]))
    }
  }
})
