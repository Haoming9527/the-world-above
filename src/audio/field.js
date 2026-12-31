import { createTraffic } from './travel.js'
import { createPlaces } from './places.js'
import { createCyclists } from './cyclists.js'
import { createRidingAudio } from './riding.js'
import { createNeighbors } from './people.js'
import { createDomestic } from './domestic.js'
import { createSink } from './sink.js'
import { createMinute } from './minute.js'
import { meiReply } from './mei.js'
import { site, surfaceAt, viaMoon, waterDepth } from './sites.js'
import { createDistrict, districtPlay } from './district.js'
import { frame, relative, pressure, clamp, ramp, strideAdvance,
  transmission, perchAt, radioPath } from './acoustics.js'

const TERRAIN = {
  wood: [.184,5100], tile: [.19,8750], concrete: [.19,8750], grass: [.19,8750],
  gravel: [.19,8750], deck: [.194,6760], metal: [.173,7750], rubber: [.145,3170],
  wade: [.109,2570]
}
// Transient peaks inside the licensed small-waves recording in quay.mp3.
// Separate cues put the entering foot on one side and falling spray behind.
const SPLASH=[3.32,28.06,14.96,20.62,1.64,7.60,21.28]
const DROPS=[5.028,8.682,2.136,3.186,3.57,6.744,7.344]
const appliances = { x: 3.85, y: 54.85, z: 3.27 }
const volume = { chime:.23, bell:.15, call:.245, switch:.174, latch:.24,
  slide:.258, door:.245, liftDoor:.243, glass:.174, paper:.14, tap:.156, wings:.21, sparrow:.118 }
const aliases = { close:'slide', open:'slide', slider:'slide', balcony:'slide',
  elevator:'chime', arrival:'chime', ding:'chime', button:'call', panel:'call',
  lift:'liftDoor', liftOpen:'liftDoor', liftClose:'liftDoor', key:'latch',
  click:'switch', cup:'glass', tea:'glass', page:'paper', faucet:'tap' }
function take(list, last, rnd) {
  const next = Math.floor(rnd() * (list-1))
  return next >= last ? next + 1 : next
}

export function createField(ctx, mix, rng = Math.random) {
  let view = frame()
  let phase = .17, foot = 1, lastStep = 0, landing = 0
  let nextBird = ctx.currentTime + 3.1, lastSong = 5
  let nextInsect = ctx.currentTime + 6.3
  let lastChirp = 2, broadcastAt, stroke = 0
  let prev = -1, sceneTime = 0
  const rand = (lo, hi) => lo + (hi-lo)*rng()

  const traffic = createTraffic(mix,rand)
  const places = createPlaces(mix,rand)
  const district = createDistrict(mix,rand)
  const neighbors = createNeighbors(mix,rand,(ctx.baseLatency||0)+(ctx.outputLatency||0))
  const cyclists = createCyclists(ctx,mix)
  const riding = createRidingAudio(ctx,mix)
  const minute = createMinute(ctx,mix)
  const sink = createSink(mix,rand)
  const fittings = createDomestic(ctx,mix)

  function wade(state,run,velocity) {
    const deep=ramp(0,.184,waterDepth(state.position))
    const pan=foot*rand(.092,.162)
    const wet=velocity*(.51+.49*Math.sqrt(deep))
    const [base,cutoff]=TERRAIN.wade
    mix.once(view,'tile'+lastStep,base*(1-.79*deep)*velocity,{
      pan,wet:true,rate:rand(.84,1.052),hz:cutoff-1620*deep
    })
    mix.once(view,'water',.216*wet,{
      pan,wet:true,rate:rand(.878,1.086)-.129*deep+.048*run,hz:6430-2540*deep,
      slice:{from:SPLASH[lastStep]-.052,length:.413,rise:.139,body:.451}
    })
    mix.once(view,'fountain',(.136+.053*run)*wet,{
      pan:-pan*.867,wet:true,delay:rand(.052,.092)+.047*deep,
      rate:rand(.893,1.147),hz:9130,
      slice:{from:rand(.341,3.418),length:.411,rise:.086,body:.508}
    })
    if (deep+run>.2) mix.once(view,'rill',(.091+.057*deep)*wet,{
      pan:pan*rand(.53,1.93),wet:true,delay:rand(.173,.309)+run*.063,
      rate:rand(.782,1.214),hz:7530,
      slice:{from:DROPS[lastStep]-.012,length:.159,rise:.073,body:.59}
    })
  }

  function play(name, worldXYZ, gain=1, durationOverrideSeconds) {
    if (name==='mei-reply') return meiReply(ctx,mix,view,worldXYZ,gain)
    if (name==='plummet-release' || name==='plummet-strike') {
      minute.play(view,name,worldXYZ,gain)
      return
    }
    if (name==='brass-bell') {
      // A second tug is a fresh impulse. Neither call stops the remaining
      // vibration, retunes the bell or schedules a rebound of its own.
      mix.once(view,'brass'+stroke++%2,.148*clamp(gain,0,1.7),{
        position:worldXYZ,hall:true,trace:viaMoon,radius:3.28,hz:10430,rate:1
      })
      return
    }
    if (districtPlay(mix,view,name,worldXYZ,gain,durationOverrideSeconds)) return
    const key = aliases[name] || name
    if (key==='intercom' || key==='dock') {
      traffic.signal(view,ctx.currentTime,key,worldXYZ,gain)
      return
    }
    let cue = key
    if (key === 'sparrow') {
      lastChirp = take(3,lastChirp,rng)
      cue += lastChirp
    }
    mix.once(view, cue, (volume[key] || .20)*clamp(gain,0,1.7), {
      position:worldXYZ, seconds:durationOverrideSeconds,
      // The Lido door carries a mutable handle point as the leaf slides.
      move:key==='slide' && view.lido && worldXYZ?.x!==undefined
        ? p=>{p.x=worldXYZ.x;p.y=worldXYZ.y;p.z=worldXYZ.z} : undefined,
      rate:key === 'chime' || key === 'bell' ? 1 : rand(.985, 1.015),
      wet:key === 'wings' || key === 'sparrow'
    })
  }

  function steps(state) {
    const { distance=0, stride=0, surface='concrete' } = state
    if (state.flying || state.bike) return
    if (Number.isFinite(state.phase)) {
      // Account for the leading sole texture before the impact peak.
      const strike = Math.floor(state.phase/Math.PI + .17)
      const changed = strike > landing && strike - landing === 1
      landing = strike
      if (!changed || distance <= 0 || distance > 1.5 || stride < .03) return
    } else {
      const step = strideAdvance(phase, distance, stride)
      phase = step.phase
      if (!step.hit) return
    }
    let floor = Object.hasOwn(TERRAIN,surface) ? surface : 'concrete'
    floor=surfaceAt(state,floor)
    if (!state.surface && state.aboard) floor = state.aboard.kind==='rail' ? 'rubber' : 'deck'
    if ((floor==='deck' || floor==='rubber' || floor==='metal') && !mix.ready(floor+'0')) {
      floor=floor==='metal'?'concrete':'wood'
    }
    const run = ramp(1.7, 4.1, stride)
    const velocity = .67 + .33*ramp(.12, 1.24, stride) + run*.39
    lastStep = take(7,lastStep,rng)
    foot *= -1
    if (floor==='wade') {
      if (state.position) return wade(state,run,velocity)
      floor='tile'
    }
    const [warmth,hz] = floor==='gravel' && state.place==='Old Seed Garden'
      ? [.168,5810] : TERRAIN[floor]
    mix.once(view, floor+lastStep, warmth*velocity*rand(.90,1.09), {
      pan:foot*rand(.074,.147), rate:rand(.928, 1.042) + .122*run,
      hz, hall:view.hall>.5, wet:view.zone==='street' && !view.ride && !(view.cabin>.35) && !/archive|reading room/i.test(view.place)
    })
  }

  // Place birds at fixed local perches for the whole phrase. The position
  // continues to pan away if you turn your head or walk past the animal.
  function wildlife(now) {
    if (view.ride || view.hall>.42 || view.cabin>.35 || view.bridge>.31 || view.clearance > 122 || view.zone==='hall' || view.zone==='elevator') return
    if (now > nextBird && view.chorus > .124 && mix.ready('bird0')) {
      const perch = view.zone==='home' || view.zone==='balcony'
      const x = rand(8,25) * (rng()<.5 ? -1 : 1)
      const z = perch ? rand(-18,-7)-view.position.z : rand(-18,18)
      const y = view.clearance < 7 ? rand(.7,6) : rand(-4,6)
      lastSong = take(6,lastSong,rng)
      mix.once(view, 'bird'+lastSong, rand(.106,.149)*(.65+.35*view.chorus), {
        position:perchAt(view,x,y,z), wet:true, radius:14,
        rate:rand(.92,1.045), hz:rand(6050,8750)
      })
      nextBird = now + rand(6.9,17.6)/(.4+.6*view.chorus)
    }
    if (now > nextInsect && view.day < .435 && mix.ready('cricket')) {
      mix.once(view, 'cricket', rand(.027,.052)*(1-view.day), {
        position:perchAt(view,rand(-13,13),-Math.min(1.38,view.clearance*.85),rand(-12,10)),
        wet:true, radius:7, rate:rand(.86,1.018)
      })
      nextInsect = now + rand(8.3,24.5)
    }
  }

  function update(state) {
    steps(state)
    riding.events(state)
    const now = ctx.currentTime
    const dt = now-prev
    if (dt < 1/47) return view
    prev = now
    sceneTime = state.seconds ?? now
    view = frame(state)
    const { zone, slide, day, height, ground, chorus, sunset, awning } = view
    const home = zone === 'home'
    const hall = zone==='hall'
    const elevator = zone==='elevator'
    const balcony = zone === 'balcony'
    const mask = transmission(view)
    site(view,mask,state)
    mix.openView(mask,now)

    // Breathing of a vast air-handling system. The moving source nearest
    // the room is separate from the low, diffuse sound of the whole shell.
    const s = sceneTime
    const cycle = .91 + .078*Math.sin(s*.31) + .068*Math.cos(s*.19)
    const gust = .92 + .07*Math.sin(s*.67) + .135*Math.cos(s*.192)
    const air = home ? .049 : elevator ? .061 : hall ? .068 : .076+.041*ramp(45,215,height)
    mix.set(now,'air','room', air*cycle*(1-.48*(view.cabin||0)), 0, home ? 1380 : 2310, elevator ? .85 : 1)
    const open = 1-.598*awning
    const canopy = 1-.797*(view.bridge||0)-.583*(view.roof||0)-.414*(view.pier||0)
    const trees = canopy*(view.platform?.476:1)*(.612+.388*day)*(1-.296*(view.orchard||0))
    const hush = 1-.373*(view.pines||0)-.313*(view.orchard||0)
    mix.set(now,'city','sky', (.065+.116*day)*pressure(height,270)*hush*(1-.412*awning), 0, 1550/(1+height*.002))
    mix.set(now,'leaves','sky', .164*gust*ground*open*trees, .026*Math.cos(s*.13), 1310+9590*day, 1)
    mix.set(now,'dawn','sky', .087*chorus*ground*cycle*open*trees, 0, 6680)
    mix.set(now,'insects','sky', .039*(1-day+.21*sunset)*ground*cycle*trees, .12*Math.sin(s*.13), 8310, .96)
    places(view,state,now)
    district(view,state,now)
    neighbors(view,state,now)
    cyclists(view,state,now)
    riding.update(view,state,now)
    minute.update(view,sceneTime,now,state.plummet)
    const indoor = home ? 1 : balcony ? .12*slide : hall ? .086 : 0
    const appliance = relative(view,appliances)
    mix.set(now,'fridge','room', .062*pressure(appliance.distance,1.85)*indoor*cycle, appliance.side*.63, 1620)
    fittings(view,state,now,s,indoor)
    sink(view,state,now,s,indoor)
    if (view.radio && broadcastAt === undefined && mix.ready('orchard')) broadcastAt = now
    if (broadcastAt !== undefined) {
      const speaker = radioPath(view,state.front,state.bath)
      mix.set(now,'orchard','speaker',view.radio ? speaker.gain : 0, speaker.path,
        speaker.cutoff,1,view.radio ? .039 : .012,broadcastAt)
    }
    const velocity = clamp(Math.abs(state.lift || 0))
    mix.set(now,'car','room', .226*velocity*(elevator ? 1 : .114), 0, 3350, .74+.33*velocity,.063)
    traffic.update(view,now,state,dt)
    wildlife(now)
    mix.poll(view,now)
    return view
  }
  return { play, update }
}
