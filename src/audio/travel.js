import { clamp, doppler, pressure, ramp, relative, SOUND_SPEED } from './acoustics.js'

const vehicles = {
  rail: { radius:20, gain:.388, cut:7300, speed:19, limit:620 },
  boat: { radius:11, gain:.213, cut:9200, speed:6, limit:210 },
  drone:{ radius:7, gain:.14, cut:5600, speed:11, limit:180 }
}

function point(position) {
  return {x:position.x??position[0],y:position.y??position[1],z:position.z??position[2]}
}

// Estimate the emission position one sound flight earlier. Source and ear
// velocities are measured separately against the air. A seek, change of
// vehicle, collision correction or camera cut invalidates that estimate.
export function flyby(view, position, speed, old, elapsed) {
  const raw=relative(view,position)
  const result={rel:raw,pitch:1}
  if (!old || !(elapsed>0 && elapsed<.32) || raw.distance<.15) return result
  const {x,y,z}=position, p=view.position
  const dx=x-old.source.x,dy=y-old.source.y,dz=z-old.source.z
  const lx=p.x-old.listener.x,ly=p.y-old.listener.y,lz=p.z-old.listener.z
  if (Math.hypot(dx,dy,dz)>elapsed*(speed+2.4)+.012 ||
      Math.hypot(lx,ly,lz)>elapsed*((view.ride?.speed||0)+8.6)+.06) return result
  const weight=raw.distance/(SOUND_SPEED*elapsed)
  const emitter={x:x-dx*weight,y:y-dy*weight,z:z-dz*weight}
  result.rel=relative(view,emitter)
  const u=emitter.x-p.x,v=emitter.y-p.y,w=emitter.z-p.z
  const k=1/Math.max(.001,result.rel.distance*elapsed)
  result.pitch=doppler((dx*u+dy*v+dz*w)*k,(lx*u+ly*v+lz*w)*k)
  return result
}

// Locally the passenger and vehicle move together. The bogie, motors and
// hull therefore follow ground speed directly, with no extra Doppler term.
export function passengerLevels(ride, load=0) {
  const {speed:s,tunnel,kind}=ride
  const moving=ramp(.08,1.54,s)
  if (kind==='rail') {
    const motion=moving*Math.sqrt(clamp(s/27,0,1.48))
    return {
      bogie:.259*motion*(1+.163*tunnel), rollRate:.728+.016*s,
      traction:moving*(.039+.089*load), motorRate:.492+.038*s,
      bore:.195*motion*tunnel
    }
  }
  const run=clamp(s/12.4)
  return {
    screw:(.067+.102*run+.059*load)*moving, motorRate:.481+.95*run,
    bow:.031+.174*Math.sqrt(run), washRate:.775+.395*run
  }
}

function own(ride, source, distance) {
  if (ride?.kind!==source.kind) return false
  if (ride.trainId!=null) return ride.trainId===source.id
  if (ride.kind==='boat' && source.id==='Gannet') return true
  return distance<(ride.kind==='rail'?39:13) && Math.abs(ride.speed-source.speed)<.25
}

export function createTraffic(mix,rand) {
  const nearest=new Map(), heard=new Map()
  let oldRide, previousTime, load=0, joint=67, spray=0, side=1, afloat=false
  let nextSweep=16

  function signal(view, now, key, position, gain=1) {
    if (!mix.ready(key) || now-(heard.get(key)??-Infinity)<1.83) return
    heard.set(key,now)
    const chime=key==='intercom'
    mix.once(view,key,(chime ? .205:.224)*clamp(gain,0,1.7),{
      position,wet:!!position&&!view.ride,pan:chime?-.082:.183,
      radius:chime?6.1:8.8,hz:chime?4950:4160
    })
  }

  function passing(view,now,transit,step) {
    for (const kind in vehicles) {
      const rule=vehicles[kind], old=nearest.get(kind)
      let closest=null, id=null, best=Infinity, speed=0, active=0
      for (let i=0;i<(transit?.length||0);i++) {
        const source=transit[i]
        if (source.kind!==kind || !source.position) continue
        const d=relative(view,source.position).distance
        if (d>=rule.limit || own(view.ride,source,d)) continue
        const key=source.id??i
        const s=clamp(Math.abs(source.speed??rule.speed),0,60)
        const power=.048+.952*ramp(.17,.63*rule.speed,s)
        // A quiet moored vessel must not mask a loud one passing behind it.
        const score=(d+rule.radius)*(old?.id===key ? .89:1)/(.183+power)
        if (score>=best) continue
        closest=source
        best=score
        id=key
        speed=s
        active=power
      }
      if (!closest) {
        nearest.delete(kind)
        // Only isolated test scenes without any timetable get a synthetic
        // far crossing. An explicitly empty transit list means silence.
        if (!transit && kind==='rail' && !view.ride) {
          if (now>nextSweep+15) nextSweep=now+rand(44,79)
          if (now>=nextSweep) {
            const t=now-nextSweep
            const n=ramp(0,3,t)*(1-ramp(11,15,t))
            mix.set(now,'rail','street',.062*n*view.ground,.63-.082*t,1400,.98+.064*Math.tanh(6.8-t))
            continue
          }
        }
        mix.set(now,kind,'street',0)
        continue
      }
      const source=point(closest.position)
      const same=old?.id===id && step>0
      const {rel,pitch}=flyby(view,source,speed,same?old:null,step)
      const {distance:d,side,front}=rel
      const rate=pitch*(.78+.22*clamp(speed/rule.speed,0,1.8))
      const gain=active*rule.gain*pressure(d,rule.radius)*(1-ramp(rule.limit*.6,rule.limit,d))
      const hz=rule.cut*(.76+.24*front)*(.285+.715*active)/(1+.008*d)
      mix.set(now,kind,'street',gain,side*.82,hz,rate,.093)
      if (kind==='rail' && same && !view.ride && d<38 && speed<.5 &&
          old.gate>=.977 && closest.door<.977 && old.gate-closest.door<.32) {
        signal(view,now,'intercom',source,.68)
      }
      nearest.set(kind,{id,source,listener:point(view.position),gate:closest.door})
    }
  }

  function board(view,now,transit,step) {
    const a=view.ride
    const same=a && oldRide?.kind===a.kind && oldRide.trainId===a.trainId && step>0
    if (oldRide && oldRide.kind!==a?.kind) {
      const cues=oldRide.kind==='rail'?['bogie','traction','bore']:['screw','bow']
      for (const key of cues) mix.set(now,key,'room',0,0,5400,1,.079)
    }
    if (!same) {
      joint=67
      spray=3.21
      load=0
      afloat=false
    }
    const old=oldRide
    // A separate, offset voice reuses the distant voices buffer. Keep
    // nearby conversations behind wheel noise and soft at a station.
    const chatter = a ? (.029+.006*Math.sin(.41*now))*(1-.31*ramp(2,15,a.speed)) : 0
    if (a || oldRide) mix.set(now,'aisle','room',chatter,.198,1560,.934,.106,-8.31)
    oldRide=a
    if (!a) return
    const {kind,speed,gate,tunnel}=a
    const rail=kind==='rail'
    const physical=same && Math.abs(speed-old.speed)<2.6*step+.218
    if (physical) {
      const effort=clamp(Math.abs(speed-old.speed)/(step*(rail ? .91:.54)))
      load+=(effort-load)*(1-Math.exp(-step/.26))
    } else load=0
    const level=passengerLevels(a,load)
    const gateMotion=physical && Math.abs(old.gate-gate)<.34
    const closing=gateMotion && old.gate>=.977 && gate<.977
    const opening=gateMotion && old.gate<=.023 && gate>.023
    if (opening || closing) {
      if (closing && rail) signal(view,now,'intercom')
      mix.once(view,'slide',rail ? .132:.147,{pan:.313,hz:3070,seconds:rail?1.81:1.97})
    }
    if (rail) {
      mix.set(now,'bogie','room',level.bogie,.012,1110+27*speed,level.rollRate)
      mix.set(now,'traction','room',level.traction,-.114,1560,level.motorRate)
      mix.set(now,'bore','room',level.bore,.126,2640+510*tunnel,level.rollRate*.951)
      if (physical) joint-=speed*step
      if (joint<0) {
        joint=rand(81,214)
        mix.once(view,'joint',.096*Math.sqrt(clamp(speed/23)),{
          pan:rand(-.21,.212),rate:clamp(.61+.019*speed,.71,1.36),hz:1680
        })
      }
    } else {
      mix.set(now,'screw','room',level.screw,-.136,1240,level.motorRate)
      mix.set(now,'bow','room',level.bow,.143,2580+84*speed,level.washRate)
      if (speed>1.24) afloat=true
      if (physical && afloat && speed<.15) {
        const hull=transit?.find(v=>v.kind==='boat' && v.id===(a.trainId??'Gannet'))
        const p=hull?.position
        const atFender=p && Math.abs(p.x-13)<.6 && Math.abs(p.z+145.15)<.072
        if (atFender || opening) {
          signal(view,now,'dock')
          afloat=false
        }
      }
      if (physical) spray-=step*(.704+.087*speed)
      if (spray<0) {
        spray=rand(2.63,6.54)
        side*=-1
        mix.once(view,side>0?'slap0':'slap1',.073+.075*ramp(.8,11,speed),{
          pan:side*rand(.38,.77),rate:rand(.852,1.144),hz:4260
        })
      }
    }
  }

  function update(view,now,state,dt) {
    const t=state.seconds??now
    const shift=t-previousTime
    const step=dt>0 && dt<.32 && shift>0 && shift<.32 && Math.abs(shift-dt)<.129 ? shift : 0
    previousTime=t
    passing(view,now,state.transit,step)
    board(view,now,state.transit,step)
  }
  return { signal, update }
}
