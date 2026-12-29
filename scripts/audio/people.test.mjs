import test from 'node:test'
import { strict as assert } from 'node:assert'
import { readFile } from 'node:fs/promises'
import { createNeighbors,footfall,transient,paving } from '../../src/audio/people.js'
import { at,site,waterDepth } from '../../src/audio/sites.js'
import { frame,transmission } from '../../src/audio/acoustics.js'
import { decodeResidents } from '../../src/residents/load.js'
import { Walking,circuit } from '../../src/citylife/route.js'
import { toSHZ,toXYZ,upAt } from '../../src/base/space.js'
import { S,H,Z,rx,rz,grade,water } from '../../src/lido/site.js'

function listen(s=0,z=-23,h=1.71,place='Tamarind Quay',zone='street') {
  const position=toXYZ(s,h,z)
  const v=frame({position,zone,up:upAt(s),place})
  site(v,transmission(v))
  return v
}

function recorder() {
  const events=[],beds=new Map()
  let t=0
  const update=createNeighbors({
    set(now,key,route,gain,pan){beds.set(key,{gain,pan})},
    once(view,key,gain,opts){events.push({key,t,gain,opts})}
  },(low,high)=>.577*low+.423*high,.014)
  const tick=(view,state,time)=>{
    t=time
    update(view,{...state,seconds:time},time)
  }
  return {events,beds,tick}
}

test('contact estimates fit the sole patches on the eight rendered body types',async()=>{
  const data=await decodeResidents(await readFile(new URL('../../public/residents/quay.bin',import.meta.url)))
  const width=data.bones*8+8
  for(const model of data.models) {
    const person={actor:{s:0,h:0,z:0},look:model}
    for(const number of [0,1]) {
      const index=width*(1+data.walk*number/2)-8+number*4
      const [x,y,z]=model.motion.slice(index,index+3)
      const p=toSHZ(footfall(person,number,0))
      assert(Math.abs(y)<.001)
      assert(Math.hypot(x-p.x,z-p.z)<.0135)
    }
  }
})

test('a nearby walker sounds only actual heel contacts, including across a short pause',()=>{
  for(const fps of [17,30,60,96]) {
    const {events,tick}=recorder()
    const look={height:1.705,stride:1.266,phase:.057,speed:1.13}
    const street=circuit([[-1.68,-7],[-1.68,-49],[1.66,-49],[1.66,-7]])
    const walker=new Walking(13,look,street,9.72,77.418)
    const by=listen(-.47,-23)
    const far={x:8432,y:4,z:-561}
    const pending=new Set()
    let number=0
    for(let i=0;i<9*fps;i++) {
      const t=i/fps
      const actor=walker.advance(t,far,()=>.119,()=>true)
      tick(by,{passers:[walker]},t)
      tick(by,{passers:[walker]},t)
      if (events.length===number) continue
      const {key,opts}=events.at(-1)
      const current=2*(actor.travel/look.stride+look.phase)
      const step=Math.round(current)
      assert(!pending.has(step))
      pending.add(step)
      const s=Number(key.slice(-1))
      const eta=(step-current)*look.stride*.5/look.speed
      const err=Math.abs(eta-(opts.delay+transient[s]/opts.rate+.014))
      assert(err<.041)
      assert(opts.position.y>.117 && opts.wet)
      number++
    }
    assert(number>=14 && number<=17)
    for(let i=0;i<120;i++)tick(by,{passers:[walker]},9+i/20)
    assert.equal(events.length,number)
    walker.advance(36.21,far,()=>.119,()=>true)
    tick(by,{passers:[walker]},36.21)
    assert.equal(events.length,number)
  }
})

test('crowded paving admits only two near feet and falls silent beyond eight metres',()=>{
  const {tick,events}=recorder()
  const passers=Array.from({length:60},(_,id)=>({
    actor:{id,walk:1,seat:0,s:.42+id*.13,h:.119,z:-22.8,travel:0},
    look:{height:1.686,stride:1.27,phase:.01}
  }))
  const ear=listen()
  for(let i=0;i<26;i++){
    for (const {actor} of passers) actor.travel=1.27*i/25
    tick(ear,{passers},i/25)
  }
  assert.equal(events.length,4)
  const n=events.length
  for(const v of [
    listen(-11),listen(0,-23,55.65),listen(0,-23,1.71,'Apartment','home'),
    listen(0,-23,1.71,'Balcony','balcony'),listen(0,-23,1.71,'Tamarind · Platform 1')
  ]) {
    for (let i=0;i<51;i++) {
      for(const {actor} of passers) actor.travel+=1.27/25
      tick(v,{passers},1.1+i/25)
    }
  }
  assert.equal(events.length,n)
})

test('uninitialized walkers cannot displace an audible passer',()=>{
  const {tick,events}=recorder()
  const ear=listen()
  const actor={walk:1,s:.01,h:.119,z:-23,travel:0}
  const look={height:1.686,stride:1.27,phase:.01}
  const passer={look,actor:{...actor,s:1.94}}
  const passers=[{}, {actor}, {actor,look:{phase:0}}, {actor:{...actor,h:undefined},look}, passer]
  for(let i=0;i<26;i++){
    passer.actor.travel=actor.travel=look.stride*i/25
    tick(ear,{passers},i/25)
  }
  assert.equal(events.length,2)
  assert(events.every(e=>e.opts.position.x>1.8))
})

test('a rustle comes from the occupied bench alone',()=>{
  const {tick,events,beds}=recorder()
  const actor={seat:1,s:3.63,h:8.1,z:-47.241}
  const platforms=[{H:10,name:'Street'},{H:8.1,name:'Tamarind',
    detail:{local:{visible:true},platforms:[{seats:[{users:[actor]}]}]}}]
  const ear=listen(2.08,-47.33,9.76,'Tamarind  ·  Platform 2')
  for(let i=0;i<250;i++)tick(ear,{platforms},i/20)
  assert.equal(events.length,1)
  assert(events[0].key==='paper' && events[0].gain<.08)
  assert.equal(events[0].opts.position.z,actor.z)
  assert(beds.get('travellers').pan>.12)
  actor.seat=0
  for(let i=250;i<2520;i++)tick(ear,{platforms},i/20)
  assert.equal(events.length,1)
  assert.equal(beds.get('travellers').pan,0)
})

test('the real Lido surface and audible water depth agree on dry and submerged tiles',()=>{
  for(let i=0;i<65;i++)for(let j=0;j<47;j++){
    const x=rx*1.2*(2*i/64-1),z=rz*1.2*(2*j/46-1)
    const p=at(S+x,H+grade(x,z)+1.62,Z+z)
    assert(Math.abs(Math.max(0,water-grade(x,z))-waterDepth(p))<1e-9)
  }
})

test('A seat takes weight after the cloth moves, a cancelled or unrelated view never does',()=>{
  const {tick,events}=recorder()
  const standing=listen(-2,1.122,55.63,'17D','home')
  const focus={eye:at(-2,55.12,1),entering:true,back:'Stand up',amount:0}
  let t=2
  tick(standing,{focus:{...focus,amount:1,optics:{fStop:7.1}}},t+=.04)
  for(const back of ['Look up','Leave telescope','Step back']) {
    tick(standing,{focus:{...focus,amount:1,back}},t+=.04)
  }
  assert.equal(events.length,0)
  for(const arrived of [false,true]) {
    focus.entering=true
    for(let i=0;i<22;i++) {
      focus.amount=Math.min(arrived?1:.62,i/15)
      tick(standing,{focus},t+=.04)
    }
    focus.entering=false
    while (focus.amount>0) {
      focus.amount-=1/15
      tick(standing,{focus},t+=.04)
    }
    tick(standing,{},t+=.04)
  }
  assert.deepEqual(events.map(s=>s.key),['paper','paper','paper','wood4','paper'])
  assert(Math.abs(events[3].opts.position.y-(focus.eye.y-.678))<1e-8)
  assert(events[3].t-events[2].t>.23)
})

test('Spindle deck, expansion plates and garden paving are classified under each foot',()=>{
  for(const [s,z,name,kind] of [
    [81.51,-201,'Spindle','deck'],[84.41,-178.061,'Spindle','metal'],
    [84.1,-286.106,'Spindle','metal'],[81.2,-333.61,'Spindle','concrete'],
    [78.1,-283.44,'Spindle','concrete'],[-134,103,'Pine path','grass'],
    [-127.05,112.1,'Pine path','tile'],[-134.01,112.11,'Lower garden','tile'],
    [-136.71,88.21,'Pine path','grass'],[-76.3,82.12,'Lower garden','concrete'],
    [67.409,135.36,'Hollow','grass'],[131.72,2.495,'Lido','tile']
  ])assert.equal(paving(at(s,.11,z),name),kind)
})

test('An off-shift pedestrian and an empty station bench never make sounds',()=>{
  const {tick,events}=recorder()
  const ear=listen(0,-23)
  const walker={actor:{present:false,walk:1,s:0,h:.119,z:-22,yaw:0,travel:0},look:{height:1.7,stride:1.26,phase:0}}
  const bench={present:false,seat:1,s:2,h:8.12,z:-47.19}
  const platform=listen(2.08,-47.33,9.76,'Tamarind  ·  Platform 2')
  const platforms=[{H:8.1,name:'Tamarind',detail:{platforms:[{seats:[{users:[bench]}]}]}}]
  for(let i=0;i<400;i++){
    walker.actor.travel=i/22
    tick(ear,{passers:[walker]},i/25)
  }
  for(let i=0;i<412;i++)tick(platform,{platforms},16+i/25)
  assert.equal(events.length,0)
})
