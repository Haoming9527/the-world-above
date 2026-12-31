// Bicycle rear roots, wheelbases and gearing from the rendered riders.
// Two pressure sources travel with each of the nearest passing riders.
// Short excitation buffers are made only if someone actually passes.
import { RIM, clamp, pressure, ramp } from './acoustics.js'
import { at } from './sites.js'
import { flyby } from './travel.js'

const radius=.350, rear=22, crank=50
const rate=16000, toothRate=50, spacing=rate/toothRate
const tau=Math.PI*2,circuit=tau*RIM
const rollReference=tau*radius*toothRate/rear
const range=12.7

export function cycleSamples() {
  const tread=new Float32Array(40960)
  const belt=new Float32Array(120*spacing)
  let seed=424686
  function jitter() {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    return seed/2147483648-1
  }
  // Two sizes of pavement texture put broad energy below 700 Hz
  // and a softer tail above it. Let the patch overlap little stones.
  let coarse=0,silk=0,shell=0,deep=0,grain=0
  const overlap=1472
  for(let i=-overlap;i<tread.length;i++) {
    const w=jitter()
    coarse+=.235*(w-coarse)
    silk+=.712*(w-silk)
    shell+=.135*(coarse-shell)
    deep+=.067*(shell-deep)
    grain=jitter()>.9988?.354+.121*jitter():grain*.989
    const y=((coarse-shell)*.583+(shell-deep)*.299)*(1+grain*.556)+(silk-coarse)*(.126+grain)
    // Equal power overlap with a short continuation of this signal.
    if (i<0)tread[tread.length+i]=y
    else if (i>=tread.length-overlap) {
      const a=(tread.length-i)/overlap*Math.PI*.5
      tread[i]=y*Math.sin(a)+tread[i]*Math.cos(a)
    } else tread[i]=y
  }
  // One entire circuit of the 120-tooth synchronous belt. Brief rubber
  // contacts excite a damped pulley rather than an exposed metal chain.
  const noise=new Float32Array(spacing),contact=new Float32Array(spacing)
  for(let i=0;i<spacing;i++) {
    const t=i/rate
    const attack=ramp(0,.00048,t)
    noise[i]=attack*Math.exp(-421*t)
    contact[i]=attack*(.227*Math.sin(tau*591*t)*Math.exp(-355*t)+
      .171*Math.sin(tau*1672*t)*Math.exp(-511*t))
  }
  for(let tooth=0;tooth<120;tooth++) {
    const i0=tooth*spacing+Math.round(4*jitter())
    const power=.76+.22*jitter()+.1*Math.sin(3*tau*tooth/120)
    let low=0,fast=0
    for(let i=0;i<spacing;i++) {
      fast+=.733*(jitter()-fast)
      low+=.336*(fast-low)
      const y=(fast-low)*noise[i]+contact[i]
      belt[(belt.length+i0+i)%belt.length]+=power*y
    }
  }
  return {tread,belt}
}

export function primeCycles(ctx,mix) {
  if (mix.ready('tread')||ctx.state==='closed') return
  for(const [name,pcm] of Object.entries(cycleSamples())) {
    const buffer=ctx.createBuffer(1,pcm.length,rate)
    buffer.getChannelData(0).set(pcm)
    mix.install({[name]:{buffer,offset:0,duration:buffer.duration,loop:true,gain:1,generated:true}})
  }
}

export function cycleMotion(rider,previous) {
  const {actor:a,look}=rider
  const frame=clamp(look?.bikeFrame||1,.78,1.22)
  const {trike,speed}=a.cycle
  const roll=speed/(rollReference*frame)
  const phase=a.travel*rear/(radius*frame*crank)+(look?.phase||0)*tau
  // Match the renderer's freewheel on approach to a stop and reconnect
  // once the crank can turn again. Trikes use the same final gearing.
  const driven=speed>=2.5||speed>=.921&&previous&&
    (speed>previous.speed||previous.driven&&speed===previous.speed)
  const fwd=(trike?1.49:1.14)*frame*(trike?1/3:.5)
  const x=Math.sin(a.yaw),z=Math.cos(a.yaw)
  const up=Math.tan(a.pitch||0)
  const ds=x/(1-a.h/RIM)
  return {speed,roll,phase,driven:!!driven,
    patch:at(a.s+ds*fwd,a.h+.033+up*fwd,a.z+z*fwd),
    hub:at(a.s+ds*.133,a.h+frame*(trike?.259:radius)+up*.133,a.z+z*.133)}
}

export function createCyclists(ctx,mix) {
  const nearby=new Map()
  let serial=0,prepared=false
  function emit(rider,view,now,t) {
    const a=rider.actor
    let old=nearby.get(a)
    const elapsed=t-old?.time
    if (!(elapsed>0 && elapsed<.31) || Math.abs(a.travel-old.travel)>elapsed*8+.023)old=null
    const motion=cycleMotion(rider,old)
    const patch=flyby(view,motion.patch,motion.speed,old,elapsed)
    const hub=flyby(view,motion.hub,motion.speed,old&&{source:old.hub,listener:old.listener},elapsed)
    const {speed,driven,roll,phase}=motion
    const energy=clamp(speed/5,0,1.18)*ramp(.134,.893,speed)
    const d=patch.rel.distance
    const level=energy*(1-ramp(6.42,range,d))*pressure(d,2.371)*(1-.812*(view.hall||0))
    const id=a.id
    const pedal=driven?1+.123*Math.cos(2*phase-.7):1
    const cadence=.957+.061*Math.cos(a.travel/(radius*(rider.look?.bikeFrame||1)))
    const wheel=level*(a.cycle.trike?.251:.216)*cadence
    const mesh=driven?level*.177*pedal*(1-ramp(3.7,8.42,d)):0
    const origin=now-(17.761+(a.travel||0)/rollReference)%12
    mix.set(now,'wheel'+id,'point',wheel,patch.rel,3900+411*speed,
      (.511+.49*speed/5)*patch.pitch,.049,origin,'tread')
    mix.set(now,'belt'+id,'point',mesh,hub.rel,3570,roll*hub.pitch,.033,origin,'belt')
    nearby.set(a,{serial,time:t,travel:a.travel,speed,driven,source:motion.patch,hub:motion.hub,
      listener:{x:view.position.x,y:view.position.y,z:view.position.z}})
  }

  return function cyclists(view,state,now) {
    const fleet=state.cyclists
    if (!nearby.size&&!fleet?.length)return
    serial++
    if (fleet?.length&&view.zone==='street'&&!view.ride&&!view.platform) {
      const p=view.position
      const s=view.arc??RIM*Math.atan2(p.x,RIM-p.y)
      const h=view.alt??RIM-Math.hypot(p.x,RIM-p.y)
      let first,second,approach=false,lo=range*range,hi=lo
      for (const rider of fleet) {
        const a=rider.actor
        if(!a || a.present===false || !(a.cycle?.speed>.134) ||
          Math.abs(a.z-p.z)>23 || Math.abs(a.h-h)>range ||
          !Number.isFinite(a.z+a.h+a.s+a.travel+a.yaw+a.cycle.speed))continue
        const u=a.s-s
        const arc=(u-circuit*Math.round(u/circuit))*(1-a.h/RIM)
        if (Math.abs(arc)>23)continue
        approach=true
        if(Math.abs(arc)>range+1.1 || Math.abs(a.z-p.z)>range+1.1)continue
        const dx=arc+.54*Math.sin(a.yaw)
        const dz=a.z-p.z+.54*Math.cos(a.yaw)
        const d=dx*dx+dz*dz+(a.h-h)**2
        if(d>=hi)continue
        if(d<lo) {
          second=first
          hi=lo
          first=rider
          lo=d
        } else {
          second=rider
          hi=d
        }
      }
      if (!prepared && approach && globalThis.requestIdleCallback) {
        prepared=true
        globalThis.requestIdleCallback(()=>primeCycles(ctx,mix),{timeout:1732})
      }
      if(first) {
        primeCycles(ctx,mix)
        emit(first,view,now,state.seconds??now)
        if(second)emit(second,view,now,state.seconds??now)
      }
    }
    for(const [a,record] of nearby) {
      if(record.serial===serial)continue
      mix.set(now,'wheel'+a.id,'point',0)
      mix.set(now,'belt'+a.id,'point',0)
      nearby.delete(a)
    }
  }
}
