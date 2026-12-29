// A private reply, synthesized only on the first audible request.
// The tongue changes the volume between two small openings. Pressure
// builds just before each stable oscillation and leaks away after it.
import { SOUND_SPEED,clamp,ramp,relative,RIM } from './acoustics.js'
import { viaMoon } from './sites.js'

export const replyTiming=Object.freeze({first:.086,rest:.614,second:.843,end:1.543,tail:1.689})
export const replyRate=12000
const tau=Math.PI*2
// Effective radii and acoustic neck lengths at lip and palate, metres.
const openings=Math.PI*(.0024**2/.008+.0018**2/.0063)
const resonance=SOUND_SPEED/tau*Math.sqrt(openings*1e6)
export const oralFrequency=cc=>resonance/Math.sqrt(cc)

export function replySamples() {
  const {first,rest,second,end,tail}=replyTiming
  const output=new Float32Array(Math.round(replyRate*tail))
  let seed=63410422^0x80000000
  function noise(){
    seed=(Math.imul(seed,1664525)+1013904223)|0
    return seed/2147483648
  }
  // Work in three-millisecond blocks. Retain phase across blocks, including
  // through the breath between the two gestures.
  let phase=0,f=1140,level=0,air=0,jitter=0,power=0
  let fast=0,slow=0,iNoise=0,qNoise=0
  const step=replyRate*3/1000
  function renderBlock(j,goal,strength,jet){
    const da=(strength-level)/step,dn=(jet-air)/step
    const angle=tau*(f+goal)/(2*replyRate)
    const c=Math.cos(angle),s=Math.sin(angle)
    let u=Math.cos(phase),v=Math.sin(phase)
    phase=(phase+angle*step)%tau
    f=goal
    for(let i=j;i<j+step;i++){
      const w=noise()
      fast+=.761*(w-fast)
      slow+=.377*(fast-slow)
      // Turbulence at the lips is colored by the same moving resonance.
      iNoise+=.044*(w*u-iNoise)
      qNoise+=.044*(w*v-qNoise)
      const breath=.159*(fast-slow)+.426*(iNoise*u+qNoise*v)
      const tone=v+.042*u*v+.008*v*(3-4*v*v)
      output[i]=level*tone+air*breath
      level+=da
      air+=dn
      const next=u*c-v*s
      v=u*s+v*c
      u=next
    }
  }
  for(let j=0;j<output.length;j+=step) {
    const t=(j+step)/replyRate
    const a=ramp(first,.154,t)*(1-ramp(.492,rest,t))
    const b=ramp(second,.942,t)*(1-ramp(1.308,end,t))
    const jet=ramp(0,.082,t)*(1-ramp(.55,.702,t))+
      .91*ramp(.715,.866,t)*(1-ramp(1.434,tail,t))
    power=.9297*power+.0407*noise()
    jitter=.7073*jitter+.1699*noise()
    // Effective oral volumes in cubic centimetres. The second exhalation
    // is gentler, with a little movement as the tongue falls away.
    const cc=8.767-2.504*ramp(.071,.214,t)+.173*ramp(.241,.42,t)+
      1.176*ramp(.453,.632,t)+2.146*ramp(.717,.832,t)-
      1.489*ramp(.829,.962,t)+.422*ramp(.996,1.334,t)+
      2.017*ramp(1.346,1.569,t)
    const ripple=Math.sin(28*t+1.3*Math.sin(5.312*t))
    const goal=oralFrequency(cc)*(1+.0061*jitter+.011*power+.00394*ripple)
    const strength=(.779*a*(1-.223*ramp(.21,.536,t))+
      .689*b*(1-.281*ramp(.974,1.482,t)))*(1+.43*power+.034*ripple)
    renderBlock(j,goal,strength,jet)
  }
  output[output.length-1]=0
  return output
}

// For a listener under the shed roof the ray runs in the opposite
// direction to a bell stroke. Reverse the wall test only, retaining
// the actual listener's head basis for binaural placement.
const cos=Math.cos(52.64/RIM),sin=Math.sin(52.64/RIM)
function indoors(p){
  const x=p.x*cos+(p.y-RIM)*sin,z=p.z+107.8
  const h=RIM-.114+(p.y-RIM)*cos-p.x*sin
  return Math.abs(x)<4.629&&Math.abs(z)<3.336&&h+z*Math.tan(.041)<3.341
}
export function replyPath(view,source) {
  if(indoors(source))return viaMoon(view,source)
  const path=relative(view,source)
  // The exterior fade extends beyond the building. Only start a
  // through-wall test on the inside, avoiding parallel exterior rays.
  path.gain=1
  if(view.moon&&indoors(view.position)){
    const reverse=viaMoon({...view,position:source},view.position)
    path.gain-=view.moon*(1-reverse.gain)
  }
  return path
}

export function meiReply(ctx,mix,view,point,gain=1) {
  if (!point||!(gain>0)||ctx.state==='closed')return
  const position={x:point.x??point[0],y:point.y??point[1],z:point.z??point[2]}
  if(!(relative(view,position).distance<87))return
  if(!mix.ready('mei')) {
    const pcm=replySamples()
    const buffer=ctx.createBuffer(1,pcm.length,replyRate)
    buffer.getChannelData(0).set(pcm)
    mix.install({mei:{buffer,offset:0,duration:buffer.duration,loop:false,gain:1,generated:true}})
  }
  mix.once(view,'mei',.083*clamp(gain,0,1.36),{
    position,trace:replyPath,wet:true,hall:indoors(position),radius:7.12,hz:8360
  })
}
