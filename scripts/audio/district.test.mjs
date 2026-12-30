import { strict as assert } from 'node:assert'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { frame, transmission, relative } from '../../src/audio/acoustics.js'
import { INTAKE, SWIFT, SPINDLE, at, site, station, through, surfaceAt, viaHall, viaMoon, waterDepth } from '../../src/audio/sites.js'
import { gateMotion, progress, slidePosition, springField, wind } from '../../src/audio/district.js'
import { createField } from '../../src/audio/field.js'
import { OMEGA, TAU, smooth, toSHZ, toXYZ, upAt } from '../../src/base/space.js'
import { grade } from '../../src/fold/route.js'
import { banks,sampleRate } from '../../src/audio/cues.js'

function ear(b,x=0,z=0,y=1.62,front=-1) {
  const s=b.s+x
  const v=frame({zone:'street',position:toXYZ(s,.119+y,b.z+z),forward:{x:0,y:0,z:front},up:upAt(s)})
  const mask=transmission(v)
  site(v,mask)
  return {v,mask}
}

function scene() {
  const ctx={currentTime:0}
  const events=[],loops=new Map()
  const mix={
    ready:()=>true,openView(){},poll(){},
    once(v,name,gain,args) { events.push({name,gain,args,t:ctx.currentTime}) },
    set(t,key,bus,gain,pan,hz,rate,lag,origin,source) {
      loops.set(key,{bus,gain,pan,hz,rate,lag,origin,source:source??key})
    }
  }
  const field=createField(ctx,mix,()=>.52)
  const visit=(seconds,s,h,z,settings={})=>{
    ctx.currentTime=seconds
    return field.update({seconds,zone:'street',position:toXYZ(s,h,z),hour:8,transit:[],
      forward:{x:0,y:0,z:-1},up:upAt(s),...settings})
  }
  return {events,loops,field,visit}
}

test('night store and delivery run follow the float and release after leaving the bank',()=>{
  const {visit,loops}=scene()
  const hear=(t,hour,x=346.35,z=-358.7)=>visit(t,x,8.415,z,{hour})
  assert(hear(.01,7.7).nearDistrict)
  const west=loops.get('lower-weir')
  assert(west.gain>.1 && west.pan.distance<2)
  assert.equal(west.source,'rill')
  hear(.11,7.7,347.8,-361.7)
  const through=loops.get('lower-weir')
  assert(through.gain<west.gain*.12 && through.hz<west.hz*.16)
  hear(.21,8.1,362.73,-338.8)
  const east=loops.get('lower-main')
  assert(east.gain>.08 && east.pan.distance<2)
  hear(.31,14)
  assert.equal(loops.get('lower-main').gain,0)
  hear(.41,23.46)
  const motor=loops.get('first-lift')
  assert(motor.gain>.085&&motor.source==='pump')
  assert(!hear(.51,23.46,-642.33,-993.86).nearDistrict)
  assert.equal(loops.get('first-lift').gain,0)
  assert.equal(loops.get('lower-fill')?.gain??0,0)
})

test('metric sound emitters wrap onto the same cylinder as the visible site',()=>{
  for (const s of [-200,-119,-38.5,SPINDLE,805]) {
    const p=at(s,.343,-88.93)
    assert(toXYZ(s,.343,-88.93).distanceTo(p)<1e-8)
  }
  const size=readFileSync(new URL('../../public/audio/district.mp3',import.meta.url)).length
  const civic=readFileSync(new URL('../../public/audio/quay.mp3',import.meta.url)).length-612189
  assert(size+civic<1e6)
  const durations={cedar:3.113,dropHit:5.169,flowerRoll:1.335}
  for (const [cue,duration] of Object.entries(durations)) {
    assert.equal(banks.district.cues[cue][1]/sampleRate,duration)
  }
})

test('return pipes and market counters leak through openings with a continuous threshold',()=>{
  for (const b of [INTAKE,SWIFT]) {
    const emitter=station(b,0,.6,0)
    const path=(x,z,y)=>through(ear(b,x,z,y).v,b,emitter)
    assert.equal(path(0,b.d+2).gain,1)
    assert.equal(path(b.x+2,0).gain,1)
    const wall=path(b.x*.61,b.d+1.2)
    assert(wall.gain<.25)
    assert(wall.distance>Math.hypot(b.x*.61,b.d+1.2))
    assert(path(.03,0,b.h+1.5).gain<.055)
    assert(ear(b).mask.gain<.45)
    assert(ear(b,0,b.d).mask.gain>.91)
    let prev=0
    for (let j=0;j<660;j++) {
      const p=ear(b,0,b.d-5+j*.01)
      if (j) assert(Math.abs(p.mask.gain-prev)<.01)
      prev=p.mask.gain
    }
  }
})

test('the two return jets exchange ears and only the west jet responds to the bypass',()=>{
  const {visit,loops}=scene()
  visit(0,-119,1.69,-86.14)
  const west=loops.get('west'),east=loops.get('east')
  assert(west.pan.side<-.5 && east.pan.side>.5)
  assert(!loops.has('head'))
  visit(.1,-119,1.69,-86.14,{flush:1})
  assert(loops.get('west').gain>west.gain*1.8)
  assert.equal(loops.get('east').gain,east.gain)
  assert(loops.get('head').gain>.11)
  visit(.2,-119,1.69,-86.14,{forward:{x:0,y:0,z:1}})
  assert(loops.get('west').pan.side>.5 && loops.get('east').pan.side<-.5)
  assert.equal(loops.get('head').gain,0)
  visit(.3,-1.7,55.6,2.1,{zone:'home',radio:true})
  for (const key of ['west','east','head','delivery']) assert.equal(loops.get(key).gain,0)
  assert(loops.get('orchard').gain>.2)
})

test('the east gate follows actual roller velocity in either direction, rejecting cuts',()=>{
  const {visit,loops}=scene()
  const travel=3.113
  for (const fps of [17,30,60,96]) {
    let last=0,sum=0
    for (let tick=1;tick<travel*fps+1;tick++) {
      const t=tick/fps
      const x=smooth(0,travel,t)
      const v=gateMotion(last,x,1/fps)
      assert.equal(v,gateMotion(x,last,1/fps))
      sum+=v/fps
      last=x
    }
    assert(Math.abs(sum-2.312)<1e-7)
  }
  assert.equal(gateMotion(0,1,.025),0)
  for (let i=0;i<86;i++) {
    const t=i/25
    visit(t,59.97,1.651,-91.5,{cedar:smooth(0,travel,t)})
    if (i===39) {
      assert(loops.get('roller-1').gain>.061)
      assert(loops.get('roller-1').rate>1.06)
    }
  }
  assert.equal(loops.get('roller1').gain,0)
})

test('the escapement follows one mark per sixtieth of a revolution and skips clock jumps',()=>{
  const {visit,events}=scene()
  const duration=TAU/OMEGA
  for(let i=0;i<=Math.ceil(25*duration);i++) visit(i/25,-119,1.7,-96)
  const ticks=()=>events.filter(e=>e.name.startsWith('escapement'))
  assert.equal(ticks().length,60)
  assert.equal(ticks()[0].name,ticks()[2].name)
  assert.notEqual(ticks()[0].name,ticks()[1].name)
  visit(duration*3,-119,1.7,-96)
  assert.equal(ticks().length,60)
})

test('the brass sphere reaches its handoff before the carriage returns to its stop',()=>{
  for(const [t,expected] of [[0,.769],[.734,.769],[1.987,2.669],[3.24,4.569],[3.32,4.569],[4.91,.769]]) {
    const p={}
    slidePosition(p,t)
    const [s,h,z]=toSHZ(p).toArray()
    assert(Math.abs(h-.119-expected)<1e-6)
    assert(Math.abs(z+99.591)<1e-6)
    assert(s>=-109.717 && s<=-109.577)
  }
})

test('the visible rotor angle differentiates to the audible speed over a gust cycle',()=>{
  for(let t=0;t<120;t+=.125) {
    const numeric=(wind(t+.00001).angle-wind(t-.00001).angle)/.00002
    assert(Math.abs(numeric-wind(t).speed)<1e-7)
    assert(wind(t).speed>0)
  }
})

test('Swift House cleans up after closing then falls quiet by night',()=>{
  assert.equal(progress(3).cleanup,0)
  assert.equal(progress(6).trade,1)
  assert.equal(progress(12.33).trade,0)
  assert.equal(progress(12.33).cleanup,1)
  assert.equal(progress(14).cleanup,0)
  const {visit,loops,events}=scene()
  for(let i=0;i<280;i++) visit(i*.04,-38.5,1.72,-91.5)
  assert(loops.get('stall').gain>.051)
  assert(events.some(e=>e.name==='shears'))
  assert(events.some(e=>e.name.startsWith('swift')))
  const n=events.length
  for(let i=280;i<1120;i++) visit(i*.04,-38.5,1.72,-91.5,{hour:23})
  for(const k of ['stall','rinse']) assert.equal(loops.get(k).gain,0)
  assert(!events.slice(n).some(e=>/shears|wrap|swift/.test(e.name)))
})

test('walkway, expansion plates and span winds follow the surveyed footbridge',()=>{
  const {visit,loops}=scene()
  let i=0
  for(const [z,floor] of [[-143,'deck'],[-178,'metal'],[-232,'deck'],[-286,'metal'],[-304,'deck']]) {
    const state=visit(++i*.1,SPINDLE,grade(-132-z)+1.62,z,{place:'Spindle Bridge'})
    assert.equal(surfaceAt(state,'wood'),floor)
    if (z===-232) {
      const a=loops.get('stays-1'),b=loops.get('stays1')
      assert(a.pan<0 && b.pan>0)
      assert(a.gain>.057 && b.gain>.057)
      assert(Math.abs(a.rate-b.rate)>.05)
    }
  }
  visit(1,SPINDLE,1.72,-342)
  assert.equal(loops.get('stays1').gain,0)
  assert(loops.get('pear1').gain>.049)
  assert(loops.get('pear0').gain>.049)
})

test('a far-bank landing cannot inadvertently activate the home neighborhood',()=>{
  const {visit,loops}=scene()
  const v=visit(.1,8042,1.63,-95)
  assert(!v.nearDistrict)
  assert(!loops.has('delivery'))
  assert(relative(v,at(-119,1.63,-95)).distance>5100)
  assert(!visit(.4,0,55.6,1,{zone:'home'}).nearDistrict)
  assert(!visit(.5,0,55.6,-5.7,{zone:'balcony'}).nearDistrict)
  assert(visit(.6,4.53,65.68,-2.11).nearDistrict)
  assert(loops.get('bearing').gain>.034)
})

test('the first blossom receives sound from the moving bee only while its wings are beating',()=>{
  const {visit,loops}=scene()
  const elements=Array(16).fill(0)
  const p=at(35.62,1.314,-80.59)
  elements.splice(12,3,p.x,p.y,p.z)
  const stats={range:.232,wing:1,visiting:true}
  const bee={bee:{matrixWorld:{elements}},stats}
  const on=t=>visit(t,35.731,1.42,-80.417,{bee})
  on(0)
  assert(loops.get('mason').gain>.1 && loops.get('mason').pan.side<0)
  elements[12]+=.237
  on(.1)
  assert(loops.get('mason').pan.side>0)
  stats.wing=0
  on(.2)
  assert.equal(loops.get('mason').gain,0)
  stats.wing=.31
  on(.3)
  assert(loops.get('mason').gain>.02)
  stats.visiting=false
  on(.4)
  assert.equal(loops.get('mason').gain,0)
})

test('stone, grass and packed gravel meet at the garden thresholds',()=>{
  const surface=(s,z,m='concrete')=>surfaceAt({position:at(s,1.68,z),place:'Old Seed Garden'},m)
  assert.equal(surface(30.414,-84),'gravel')
  assert.equal(surface(30.414,-65.313),'concrete')
  assert.equal(surface(39,-91.5),'gravel')
  assert.equal(surface(60.896,-91.5),'concrete')
  assert.equal(surface(44,-80,'grass'),'grass')
})

test('civic tap cue is carried outside the neighborhood and lasts for the physical valve cycle',async()=>{
  const {jetPath}=await import('../../src/civic/flow.js')
  const {civicTap}=await import('../../src/civic/fountain.js')
  const {visit,field,events}=scene()
  const b=visit(0,720,1.62,-614.19)
  assert(!b.nearDistrict)
  const point=at(720.34,.733,-615.14)
  field.play('fountain',point)
  const event=events.at(-1)
  assert(event.name==='fountain' && event.args.position===point)
  assert(event.args.rate===1 && event.args.wet)
  assert.equal(banks.quay.cues.fountain[1]/sampleRate,civicTap.duration)
  const jet=jetPath({s:720.34,h:0,z:-615.14})
  const {valve,grille}=banks.quay.markers.fountain
  assert.equal(valve/sampleRate,.074)
  assert(Math.abs(jet.flight-(grille-valve)/sampleRate)<.5/sampleRate)
})

test('each Lido stall shelters its own listener and the rollers travel with the handle',async()=>{
  const {front,cells,changing}=await import('../../src/lido/cabana.js')
  const {S,H,Z,here}=await import('../../src/lido/site.js')
  const {field,visit,events,loops}=scene()
  const shutters=cells.map(x=>({x,z:front,position:0,locked:true,t:0,chunks:[],
    collision:{z:Z+front+.071},socket:here(x+.559,1.027,front+.071)}))
  const actions=[]
  const user={p:{x:0,z:0}}
  const controller=changing({shutters,app:{user,sound:field,actions:{add:a=>actions.push(a)}}})
  const state={lido:.24,cabins:controller.doors}
  let time=0
  for(const i of cells.keys()) {
    const door=shutters[i],action=actions[i]
    const s=S+door.x+.29,z=Z+front+1.273
    user.p={x:s,z}
    assert(action.enabled(user))
    const sample=()=>{
      const v=visit(time+=.04,s,H+1.632,z,state)
      const mask=transmission(v)
      site(v,mask,state)
      assert(v.cabin>.999)
      assert(Math.abs(loops.get('spring0').pan.side-v.mouth.side)<1e-6)
      return mask
    }
    const shut=sample()
    assert(shut.gain<.12 && shut.cutoff<2100)
    action.use()
    const slide=events.at(-1)
    assert.equal(slide.name,'slide')
    assert.equal(slide.args.seconds,1.047)
    const first=door.socket.clone(),emitter={}
    let previous=shut
    for(let j=0;j<27;j++) {
      controller.update(.04)
      slide.args.move(emitter,.04*(j+1))
      assert(door.socket.distanceTo(emitter)<1e-8)
      const mask=sample()
      assert(mask.gain>=previous.gain && mask.gain-previous.gain<.06)
      previous=mask
    }
    assert.equal(events.at(-1).name,'latch')
    assert(Math.abs(first.distanceTo(door.socket)-.946)<.001)
    assert(previous.gain>shut.gain*5)
    assert(previous.cutoff>shut.cutoff*5)
    const other=visit(time+=.04,s,H+1.632,Z+front-1.2,state)
    assert(!other.cabin)
  }
})

test('real clapper motion causes a single uninterrupted strike per tug, even on a double pull',async()=>{
  const {chime}=await import('../../src/seedgarden/hammer.js')
  const p=at(53.379,1.876,-110.412)
  for(const fps of [17,30,60,96]) {
    const {visit,field,events}=scene()
    const bell=chime(1.88,v=>field.play('brass-bell',p,Math.min(1.19,v/.519)))
    visit(0,53.31,1.734,-109.158)
    assert(bell.tug())
    let second=false
    for(let i=1;i<Math.ceil(6*fps);i++) {
      const t=i/fps
      visit(t,53.31,1.734,-109.158)
      if (t>.66 && !second) {
        assert(bell.tug())
        second=true
      }
      bell.advance(1/fps)
    }
    const strikes=events.filter(e=>/^brass/.test(e.name))
    assert.deepEqual(strikes.map(e=>e.name),['brass0','brass1'])
    assert(strikes.every(e=>e.args.rate===1 && e.args.position===p && e.args.hall))
    assert(Math.abs(strikes[0].t-.077)<1/fps+.002)
    assert(strikes[1].t-strikes[0].t<banks.district.cues.brass0[1]/sampleRate)
  }
})

test('the bell and tap project through the round openings, open front and timber screens',()=>{
  const room={s:52.64,z:-107.8}
  const atRoom=(x,y,z)=>at(room.s+x,.114+y,room.z+z)
  const center=atRoom(-2.7395,1.449,.244)
  const earAt=(x,y,z,p=center)=>viaMoon(ear(room,x,z,y-.005).v,p).gain
  assert.equal(earAt(-2.7395,1.449,-4.623),1)
  assert.equal(earAt(-2.7395,5.46,.244),1)
  assert.equal(earAt(-5.995,1.449,.244),1)
  assert.equal(earAt(1.733,1.63,7.213),1)
  assert(earAt(-.917,5.46,-2.194)<.19)
  const bell=atRoom(.739,1.762,-2.612)
  const behind=earAt(.739,1.62,-5.17,bell)
  assert(behind>.48 && behind<.78)
  assert(earAt(.739,.128,-3.756,bell)<behind*.51)
  assert.equal(earAt(.739,1.62,4.76,bell),1)
  let g=1
  for (let i=0;i<190;i++) {
    const h=earAt(.739,1.62,-3.24-.005*i,bell)
    assert(Math.abs(h-g)<.016)
    g=h
  }
  const {visit,field,events}=scene()
  visit(0,53.33,1.68,-109.191)
  field.play('brass-bell',bell)
  field.play('fountain',center)
  assert(events.slice(-2).every(e=>e.args.trace===viaMoon))
})

test('a moving one-shot follows its hall opening as the listener leaves the street',()=>{
  for (const hall of [INTAKE,SWIFT]) {
    const trace=viaHall(hall),source=station(hall,0,1.14,0)
    for (const x of [0,hall.x*.768]) {
      const {v}=ear(hall,x,hall.d+3.7)
      const first=through(v,hall,source)
      const second=trace(v,source.point)
      assert(Math.abs(first.gain-second.gain)<1e-5)
      assert(Math.abs(first.distance-second.distance)<1e-5)
      const last=trace(frame(),source.point)
      assert(last.gain<.6 && Number.isFinite(last.distance))
    }
  }
})

test('the warm pool depth comes from its sloping tiles and remains independent of head bob',()=>{
  for(const h of [1.37,1.61,1.71,1.872]) {
    const atRadius=(r,t)=>waterDepth(at(143+r*10.8*Math.cos(t),h,4+r*14.4*Math.sin(t)))
    for(let t=.12;t<6.27;t+=.71) {
      assert(Math.abs(atRadius(0,t)-.184)<1e-8)
      assert(Math.abs(atRadius(.674,t)-.184)<1e-8)
      assert(Math.abs(atRadius(.90,t)-.0335644)<.0001)
      assert(atRadius(.951,t)===0)
    }
  }
})

test('moving East Lido spray keeps the total power and centroid of the eight real jets',()=>{
  const {visit,loops}=scene()
  for(let i=0;i<62;i++) {
    let sum=0
    const jets=Array.from({length:8},(_,j)=>{
      const v=.31+.279*Math.sin(i*.3+j*.786)
      sum+=v
      const a=j*TAU/8+.414
      return [143+v*3.7*Math.cos(a),.259,4+v*3.7*Math.sin(a),v]
    })
    const projected=springField(jets,sum/8)
    const measured=projected.reduce((n,b)=>n+b.weight,0)
    assert(Math.abs(measured-sum/8)<1e-9)
    for(const k of [0,1,2]) {
      const center=projected.reduce((n,b)=>n+b.weight*toSHZ(b.location).toArray()[k],0)/measured
      const physical=jets.reduce((n,b)=>n+b[3]*b[k],0)/sum
      assert(Math.abs(center-physical)<1e-7)
    }
    visit(.05*i,143,1.716,6.3,{lido:sum/8,springs:jets})
    const source=loops.get('spring0')
    assert(source.pan.side>0 && source.gain>.016)
  }
  visit(3.21,143,1.71,7.11,{lido:.24})
  const idle=loops.get('spring2')
  visit(3.34,143,1.71,7.11,{lido:.96})
  assert(Math.abs(loops.get('spring2').gain/idle.gain-2)<1e-5)
  visit(4.1,143,1.71,7.11,{lido:0})
  for(const i of [0,1,2]) assert.equal(loops.get('spring'+i).gain,0)
})

test('wading covers heel transients at depth and puts falling spray on the trailing side',()=>{
  const {visit,events}=scene()
  const wet=(phase,r,more={})=>visit(.4*phase,143+10.8*r,1.68,4,
    {phase:phase*Math.PI,distance:.067,stride:1.61,surface:'wade',lido:.24,...more})
  wet(1,.937)
  wet(2,.53)
  const heels=events.filter(e=>e.name.startsWith('tile'))
  const splash=events.filter(e=>e.name==='water')
  const spray=events.filter(e=>e.name==='fountain')
  assert(splash.length===2 && spray.length===2 && heels.length===2)
  assert(heels[1].gain<heels[0].gain*.3)
  assert(splash[1].gain>splash[0].gain*1.81)
  assert(spray[1].args.delay>spray[0].args.delay)
  for(let i=0;i<2;i++) {
    assert(spray[i].args.pan*splash[i].args.pan<0)
    for (const {name,args} of [splash[i],spray[i]]) {
      const clip=banks.quay.cues[name]
      assert(args.slice.from>0 && args.slice.from+args.slice.length<clip[1]/sampleRate)
    }
  }
  wet(3,.67,{flying:true})
  wet(4,.67,{distance:0})
  assert(events.filter(e=>e.name==='water').length===2)
})
