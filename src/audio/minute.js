// The Falling Minute. Synthesize the damper and the bronze bar once, at
// the first audible cycle. The plate and catch have separate emitters.
import { at } from './sites.js'
import { clamp,pressure,ramp,relative,doppler } from './acoustics.js'
import { BAR,BALL,LIFT,carriageHeight,travel } from '../plummet/measure.js'
import { minute,modes } from './bronze.js'

const rate=24000
const face=at(BAR.s,BAR.h,BAR.z)
export const minuteLengths={saddle:.486,cast:5.581}
const seconds=t=>Math.round(t*rate)

// Exact unforced update of a damped sine between samples. Inject the
// finite contact force during the first few samples of each mode.
function ring(x,delay,force,hz,tau,gain) {
  const start=seconds(delay),end=Math.min(x.length,start+seconds(8.5*tau))
  const w=2*Math.PI*hz/rate,r=Math.exp(-1/(rate*tau))
  const a=2*r*Math.cos(w),b=r*r,c=gain*Math.sin(w)
  let u=0,v=0
  for(let i=start;i<end;i++) {
    const y=a*u-b*v+(i-start<force.length?c*force[i-start]:0)
    v=u
    u=y
    x[i]+=y
  }
}

function pulse(duration) {
  const n=duration*rate
  const q=Float32Array.from({length:Math.round(n)},(_,i)=>Math.sin(Math.PI*(i+.5)/n)**1.5)
  const sum=q.reduce((a,b)=>a+b)
  return q.map(y=>y/sum)
}

function normalized(x) {
  let peak=0
  for(let i=0;i<x.length;i++) peak=Math.max(peak,Math.abs(x[i]))
  const scale=.865/peak,end=Math.min(x.length*.18,seconds(.296))
  for(let i=0;i<x.length;i++) x[i]*=scale*Math.min(1,(x.length-i-1)/end)
  return x
}

export function minuteSamples() {
  const cast=new Float32Array(seconds(minuteLengths.cast))
  const saddle=new Float32Array(seconds(minuteLengths.saddle))
  const pad=pulse(minute.contact)
  for(const [hz,tau,drive] of modes) ring(cast,0,pad,hz,tau,drive)
  // The relief valve opens on impact and the shoe stops after 630 mm.
  // A short pulse at each end excites the same damped bedplate modes.
  const stop=pulse(.00214)
  for(const [hz,tau,drive] of [[78,.057,.84],[131,.043,.64],[247,.031,.69],[557,.025,.24]]) {
    ring(saddle,.002,stop,hz,tau,drive)
    ring(saddle,minute.arrest,stop,hz,tau,-.37*drive)
  }
  let seed=71297,low=0,hiss=0
  for(let i=0;i<saddle.length;i++) {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    const noise=seed/2147483648-1,t=i/rate
    hiss+=.32*(noise-hiss)
    low+=.041*(hiss-low)
    const motion=1-ramp(.001,minute.arrest+.021,t)
    saddle[i]+=(hiss-low)*motion*ramp(0,.0027,t)*1.36
    if(t<.036) cast[i]+=.239*(noise-hiss)*Math.exp(-t/.004)*ramp(0,.00039,t)
  }
  return {cast:normalized(cast),saddle:normalized(saddle)}
}

function prime(ctx,mix) {
  if(ctx.state==='closed'||mix.ready('cast')) return
  for(const [name,pcm] of Object.entries(minuteSamples())) {
    const buffer=ctx.createBuffer(1,pcm.length,rate)
    buffer.getChannelData(0).set(pcm)
    mix.install({[name]:{buffer,offset:0,duration:buffer.duration,loop:false,gain:1,generated:true}})
  }
}

// Follow the drive carriage rather than the freely falling sphere. The
// last part of the cycle moves the ball sideways to the release jaws.
function winch(t) {
  const cross=travel(t,.17,2.03)-travel(t,LIFT.top,LIFT.slide)
  return at(BALL.s+(minute.arc-BALL.s)*cross,carriageHeight(t),LIFT.z)
}

export function createMinute(ctx,mix) {
  let start,mark,live=false
  function play(view,name,position,gain) {
    const drop=name==='plummet-release'
    mark=drop?0:minute.fall
    if (view.ride || relative(view,position).distance>91 || !['street','away'].includes(view.zone)) return
    const force=clamp(gain,0,1.52)
    if (drop) {
      mix.once(view,'latch',.168*force,{position,wet:true,radius:12.2,hz:6410,rate:1.136})
      mix.once(view,'escapement1',.116*force,{position,wet:true,radius:11.8,hz:7650,rate:.867,delay:.016})
      // The falling sphere gives the main thread 1.7 seconds to prepare.
      if (!mix.ready('cast') && globalThis.requestIdleCallback)
        globalThis.requestIdleCallback(()=>prime(ctx,mix),{timeout:815})
      else prime(ctx,mix)
      return
    }
    prime(ctx,mix)
    mix.once(view,'saddle',.252*force,{position,wet:true,radius:12.51,hz:3780})
    mix.once(view,'cast',.257*force,{position:face,wet:true,radius:11.87,hz:9750,delay:BAR.delay})
    // The accumulator brings the catch back to datum before the hoist
    // arrives. A short low-passed fragment supplies the quiet pressure hiss.
    mix.once(view,'car',.081*force,{position,wet:true,radius:10.84,hz:1410,delay:.71,
      slice:{from:4.41,length:1.23,rise:.29,body:.733}})
  }
  function update(view,seconds,now,regulator) {
    if (mark!==undefined) {
      start=seconds-mark
      mark=undefined
    }
    if (start===undefined && !Number.isFinite(regulator) && !live) return
    const age=Number.isFinite(regulator)?regulator:seconds-start
    let active=false
    if (age<0 || age>LIFT.slide) start=undefined
    else if (view.pines && age>.17) {
      const p=relative(view,winch(age))
      if (p.distance<46) {
        const a=winch(age-.024),b=winch(age+.024)
        const speed=Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z)/.048
        if(speed>.014) {
          active=true
          const radial=(relative(view,b).distance-relative(view,a).distance)/.048
          const effort=clamp(speed/1.565)
          const gain=(age>LIFT.raise?.161:.119)*Math.sqrt(effort)*
            pressure(p.distance,10.31)*(1-ramp(25,46,p.distance))
          mix.set(now,'winch','point',gain,p,1120+520*effort,
            (.662+.661*effort)*doppler(radial),.074,now-age,'traction')
        }
      }
    }
    if (!active && live) mix.set(now,'winch','point',0)
    live=active
  }
  return {play,update}
}
