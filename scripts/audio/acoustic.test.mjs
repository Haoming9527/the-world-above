import { strict as assert } from 'node:assert'
import test from 'node:test'
import { SOUND_SPEED, doppler, frame, transmission, relative, pressure,
  strideAdvance, nearWater, radioPath, RECEIVER } from '../../src/audio/acoustics.js'

test('axis-relative listener turns and an overhead observer', () => {
  const position = {x:0,y:55,z:0}
  const a = frame({position})
  const b = frame({position,forward:{x:0,y:0,z:1}})
  assert.equal(relative(a,[1,55,0]).side,1)
  assert.equal(relative(b,[1,55,0]).side,-1)
  assert.equal(relative(a,[0,55,-1]).front,1)
  const overhead = frame({position:{x:0,y:5065,z:0},up:{x:0,y:-1,z:0}})
  assert.equal(relative(overhead,[-1,5065,0]).side,1)
  assert.equal(relative(overhead,[0,5064,0]).vertical,1)
  assert.equal(overhead.height,a.height)
  assert.equal(overhead.ground,a.ground)
})

test('a point emitter obeys inverse distance away from the near field', () => {
  const delta = 20*Math.log10(pressure(300,.5)/pressure(150,.5))
  assert(Math.abs(delta+6.0206)<.001)
  assert.equal(pressure(0,.3),1)
  assert(nearWater(frame({position:{x:0,y:1.6,z:-132}})).distance < 4.2)
  assert(nearWater(frame({position:{x:0,y:1.6,z:0}})).distance > 132)
})

test('radio cabinet direction, apertures and partition diffraction', () => {
  const receiver = (x,z,zone='home',gap=1) =>
    radioPath(frame({position:{x,y:55.62,z},zone,slide:gap}),gap,gap)
  const front = receiver(RECEIVER.x,RECEIVER.z-1)
  const rear = receiver(RECEIVER.x,RECEIVER.z+1,'home',0)
  assert(front.cutoff > 7000 && front.gain > .21)
  assert(rear.cutoff < 1000 && rear.gain < .013)
  assert(receiver(RECEIVER.x,RECEIVER.z+1).gain > rear.gain*5)
  assert(receiver(-2,3.61).path.side>0) // opening to the right
  assert(receiver(0,5,'hall').gain > receiver(0,5,'hall',0).gain * 9)
  assert(receiver(0,-5,'balcony').gain > receiver(0,-5,'balcony',0).gain * 12)
  const sill = receiver(0,-3.8)
  assert.deepEqual(sill,receiver(0,-3.8,'balcony'))
  assert.equal(receiver(0,6,'elevator').gain,0)
  assert.equal(receiver(0,5,'street').gain,0)
})

test('sparrow uses a single localized, unrepeated syllable per trigger', async () => {
  const {createField} = await import('../../src/audio/field.js')
  const heard = []
  const field = createField({currentTime:0},{
    once(view,name,gain,args) { heard.push({name,gain,args}) }
  },()=>.645)
  const perch = {x:1,y:55,z:-6}
  for(let i=0;i<7;i++) field.play('sparrow',perch)
  assert.equal(heard.length,7)
  for (const [i,cue] of heard.entries()) {
    assert.match(cue.name,/^sparrow[012]$/)
    assert.notEqual(cue.name,heard[i-1]?.name)
    assert(cue.gain>0 && cue.args.wet)
    assert.equal(cue.args.position,perch)
  }
})

test('aperture, transmission and perspective follow a continuous route', () => {
  const aperture = (z,slide,zone='home') => transmission(frame({position:{x:0,y:55.6,z},slide,zone}))
  const inside = aperture(1.2,1)
  const shut = aperture(1.2,0)
  // Residential medians approximately 10 and 28 dB A-weighted. The filter
  // provides additional rejection of upper frequencies behind closed glass.
  assert(Math.abs(20*Math.log10(inside.gain)+10)<.5)
  assert(Math.abs(20*Math.log10(shut.gain)+28)<2)
  assert(shut.cutoff<inside.cutoff*.2)
  assert.equal(aperture(-3.8,1).gain, aperture(-3.801,1,'balcony').gain)
  let previous = 0
  for (let i=0;i<=1000;i++){
    const now=aperture(-3,i/1000).gain
    assert(now>=previous && now<=1)
    previous=now
  }
})

test('Doppler sign, speed of sound and time of flight', () => {
  assert(SOUND_SPEED >344 && SOUND_SPEED<345)
  assert(137/SOUND_SPEED>.39 && 137/SOUND_SPEED<.40)
  assert(doppler(-19)>1 && doppler(19)<1)
  assert.equal(doppler(0),1)
  assert(doppler(-1000)<1.2)
})

test('gait uses measured travel and remains stable across frame rates', () => {
  for (const fps of [18,24,30,60,90,144]) {
    let phase=.53, count=0
    for (let i=0;i<fps*12;i++) {
      const next=strideAdvance(phase,1.53/fps,1.53)
      phase=next.phase
      if (next.hit) count++
    }
    assert.equal(count,26)
    assert.deepEqual(strideAdvance(phase,0,1.5),{ phase, hit:false })
    assert.deepEqual(strideAdvance(phase,54,1.5),{ phase, hit:false })
  }
})

test('a sound from the next terrace stays above the opposite district', async () => {
  const { perchAt } = await import('../../src/audio/acoustics.js')
  const origin = frame({position:{x:0,y:5118.4,z:10},up:{x:0,y:-1,z:0}})
  const p = perchAt(origin,20,3,10)
  assert(Math.abs(frame({position:p}).height-4.6)<.001)
  assert(p.x<0 && p.y<origin.position.y && p.z===20)
})

test('the actual walking controller stays in phase and goes quiet at a wall', async () => {
  const { createField }=await import('../../src/audio/field.js')
  const { Player, Barriers }=await import('../../src/controls/physics.js')
  const { PerspectiveCamera }=await import('three')
  const { HOME }=await import('../../src/base/space.js')
  const obstacles=new Barriers()
  obstacles.box(0,-1.25,8,.1,HOME,HOME+3)
  const player=new Player(new PerspectiveCamera(),obstacles)
  player.pose([0,HOME,1.5],0,0)
  const ctx={currentTime:0}, strikes=[]
  const mixer={openView(){},set(){},poll(){},ready(){return false},
    once(_view,name) { strikes.push([name,player.phase/Math.PI,ctx.currentTime]) }}
  const field=createField(ctx,mixer,()=>.42)
  const dt=1/60
  for(let i=0;i<7/dt;i++){
    ctx.currentTime+=dt
    player.tick(dt,{x:0,z:-1,run:false},{support(){return true}})
    field.update({position:player.world, forward:player.forward, up:player.up,
      phase:player.phase, distance:player.distance, stride:player.speed,
      seconds:ctx.currentTime, dt, surface:'wood', transit:[]})
  }
  assert(strikes.length>=2)
  assert.equal(strikes.length, Math.floor(player.phase/Math.PI+.17))
  assert(strikes.every(([name,phase,time])=>name.startsWith('wood') &&
    phase%1 >= .829 && phase%1 <= .89 && time < 2.2))
  assert(player.distance<.0001)
})
