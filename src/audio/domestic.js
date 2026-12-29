// Apartment fittings. Use the measured positions from the kitchen and
// the motion of both sets of curtain gliders, including mid-travel reversals.
import { relative,pressure,clamp,ramp } from './acoustics.js'

export const domesticClips={
  linen:[13824,12000,true],
  runner:[7168,12000,true],
  steel:[3840,16000,false]
}
const tau=2*Math.PI
function tap(x,rate,t,hz,tau,gain) {
  const start=Math.round(t*rate)
  const end=Math.min(x.length,start+Math.round(7*tau*rate))
  const w=2*Math.PI*hz/rate,d=Math.exp(-1/(tau*rate))
  const a=2*Math.cos(w)*d,b=d*d
  let p=0,q=-gain*Math.sin(w)
  for(let i=start;i<end;i++) {
    const y=a*p-b*q
    q=p
    p=y
    x[i]+=y
  }
}

// A lightly damped strip approximation for the first three effective
// modes of a spoon resting in the beech tray. The contact with the
// drawer shortens the decay, and the wider pressed bowl breaks symmetry.
export const spoonFundamental=4.73004**2/(tau*.1885**2)*.004*Math.sqrt(193e9/(12*7950))

export function domesticSamples() {
  const pcm={}
  for(const [name,[length]] of Object.entries(domesticClips))pcm[name]=new Float32Array(length)
  const {linen,runner,steel}=pcm
  let seed=1189239
  const random=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
  // Thread friction is modulated by a series of folds sliding over
  // one another. Below this layer a glider rolls in its narrow channel.
  let fast=0,slow=0,grain=0,wear=0
  for(const x of [linen,runner]){
    const cloth=x===linen
    for(let i=-720;i<x.length;i++){
      const w=1-2*random()
      fast+=(cloth?.831:.427)*(w-fast)
      slow+=(cloth?.19:.098)*(fast-slow)
      grain+=.011*((cloth?.257:.174)*random()-grain)
      if(random()>(cloth?.9983:.9967)) wear=(cloth?.421:.237)*random()
      else wear*=cloth?.993:.957
      const fibre=(fast-slow)*(grain+.084+wear)
      const y=cloth?fibre:fibre+slow*.197
      if (i<0)x[x.length+i]=y
      else if(i>=x.length-720) {
        const a=(x.length-i)*Math.PI/1440
        x[i]=x[i]*Math.cos(a)+y*Math.sin(a)
      } else x[i]=y
    }
  }
  for(let i=0;i<17;i++){
    const t=.017+i*.031+.004*random()
    const g=.091+.233*random()
    tap(runner,12000,t,686+13*random(),.0048,g)
    tap(runner,12000,t,1937,.0029,.43*g)
  }
  // The drawer guides excite the utensils and their supporting tray
  // through the end stop. The two bowls are not in the same compartment.
  tap(steel,16000,.001,166,.019,.337)
  tap(steel,16000,.004,291,.011,.281)
  tap(steel,16000,.012,189,.011,.142)
  for(const [offset,factor] of [[.004,1],[.017,1.021],[.051,.994]]) {
    const gain=offset>.03?.464:1
    const f=spoonFundamental*factor
    tap(steel,16000,offset,f,.009,gain*.067)
    tap(steel,16000,offset,f*2.755,.017,gain*.096)
    tap(steel,16000,offset,f*5.245,.029,gain*.119)
    tap(steel,16000,offset,f*8.91,.011,gain*.086)
    let previous=0
    for(let i=0;i<360;i++){
      const x=random()-.5
      steel[Math.round(offset*16000)+i]+=.321*(x-previous)*gain*Math.exp(-i/63)
      previous=x
    }
  }
  // Knife edge and slender chopstick rests pick up a little of the shock.
  tap(steel,16000,.026,2268,.013,.117)
  tap(steel,16000,.027,3983,.016,.132)
  tap(steel,16000,.031,419,.008,.094)
  return pcm
}

function prime(ctx,mix) {
  if (mix.ready('linen')||ctx.state==='closed')return
  for(const [name,pcm] of Object.entries(domesticSamples())) {
    const [,rate,loop]=domesticClips[name]
    const buffer=ctx.createBuffer(1,pcm.length,rate)
    buffer.getChannelData(0).set(pcm)
    mix.install({[name]:{buffer,offset:0,duration:buffer.duration,loop,gain:1,generated:true}})
  }
}

// Energy-weighted centroids of the 12 west and 11 east sliders at the
// three simulated gathers. Interpolate with the same curve as the cloth.
export function flaxPoint(side,g) {
  const [a,b,c]=side<0?[-1.91034,-2.52489,-3.13931]:[2.10606,2.66163,3.21595]
  return {x:a+(c-a)*g+4*g*(1-g)*(b-(a+c)/2),y:56.9164,z:-3.507}
}

// Evaluate the velocity of the exposed selvage at about 60 cm from
// the floor. The coefficients are the derivatives of breeze() in
// home/fabric.js, with the track and window positions held fixed.
export function hemMotion(side,g,open,t) {
  const uv=4*g*(1-g)
  const folded=(a,b,c)=>a+(c-a)*g+uv*(b-(a+c)/2)
  // The free-edge vertex nearest 620 mm in each decoded open panel.
  // The half and fully gathered states include vertical sag.
  const x=side<0?folded(-1.287667,-2.049792,-2.833708):folded(1.551708,2.246208,2.951208)
  const y=side<0?folded(.601898,.603198,.603364):folded(.606664,.600798,.597398)
  const z=side<0?folded(-3.392067,-3.3836,-3.384567):folded(-3.368467,-3.376267,-3.398633)
  const drop=1-y/2.792
  const belly=drop*drop*(2.16-1.16*drop)
  const edge=Math.abs(x),gap=1-ramp(1.26,3.76,edge)
  const force=(.151+.849*gap)*(.179+.821*open)
  const drag=ramp(.008,.717,y)
  const free=belly*force*(.078+.922*drag)

  const A=1.088*t+.932*x-1.893*y,B=1.617*t-1.858*edge+1.406*y
  const a=Math.sin(A),b=Math.sin(B),da=1.088*Math.cos(A),db=1.617*Math.cos(B)
  const P=.421*t+.391*x,Q=.762*t-1.219*x+.415*y
  const pulse=.64+.22*Math.sin(P)+.14*Math.sin(Q)
  const dp=.22*.421*Math.cos(P)+.14*.762*Math.cos(Q)
  const F=2.781*t-4.082*edge+4.036*y+.55*a
  const flutter=Math.sin(F),df=(2.781+.55*da)*Math.cos(F)
  const gust=(.61*a+.39*b)*pulse
  const dg=(.61*da+.39*db)*pulse+(.61*a+.39*b)*dp
  const sway=.78*a-.45*b+.22*flutter*drag
  const ds=.78*da-.45*db+.22*df*drag
  const dx=.027*free*(ds*pulse+sway*dp)
  const dy=free*(.003*dg*(.63+.37*pulse)+(.0035+.003*gust)*.37*dp)
  const dz=free*(.061*dg+.014*(df*pulse+flutter*dp))
  const point={x:x+.027*free*sway*pulse,
    y:54+y+free*(.0035+.003*gust)*(.63+.37*pulse),
    z:z+free*(.046*open+.061*gust+.014*flutter*pulse)}
  return {point,speed:Math.hypot(dx,dy,dz)}
}

export function drawerPoint(handleZ) {
  // East wall. The spoon bowls sit 250 mm behind the front panel.
  return {x:4.187-handleZ+.25,y:54.771,z:2.38}
}

export function createDomestic(ctx,mix) {
  let previous,oldG,oldZ,sliding=false,flutter=false,rolling=false,excursion=0,high=0
  return function fittings(view,state,now,seconds,indoor) {
    const g=state.gather,z=state.drawerZ
    if (!sliding&&!flutter&&!rolling&&g===undefined&&z===undefined)return
    const dt=seconds-previous
    const valid=dt>0 && dt<.183 && indoor>.01
    previous=seconds
    const gather=valid&&Number.isFinite(g-oldG)?Math.min(3.2,Math.abs(g-oldG)/dt):0
    const speed=valid&&Number.isFinite(z-oldZ)?Math.min(1.07,Math.abs(z-oldZ)/dt):0
    const moving=gather>.0094
    const loading=speed>.003
    if(moving||loading)prime(ctx,mix)
    if(moving) {
      const force=indoor*Math.sqrt(gather/3.2)
      for(const side of [-1,1]) {
        const head=flaxPoint(side,g)
        const rail=relative(view,head)
        const body=relative(view,{x:head.x,y:55.536,z:head.z+.029})
        const phase=side<0?.097:.551
        const speed=.496+.522*Math.sqrt(gather/3.2)
        mix.set(now,'weave'+side,'speaker',.214*force*pressure(body.distance,1.835),body,
          3280+944*gather,speed+.042*side,.051,now-phase,'linen')
        mix.set(now,'guide'+side,'speaker',.093*force*pressure(rail.distance,1.897),rail,
          2640+539*gather,speed+.021*side,.034,now-phase,'runner')
      }
    } else {
      const wind=view.slide>.15&&Number.isFinite(g)&&g<.83&&
        (view.zone==='home'||view.zone==='balcony')&&Math.abs(view.position.z+3.42)<3.68
      if(sliding||flutter||wind)for(const side of [-1,1]) {
        if(sliding)mix.set(now,'guide'+side,'speaker',0)
        if(wind) {
          const hem=hemMotion(side,g,view.slide,seconds)
          const path=relative(view,hem.point)
          const near=pressure(path.distance,1.48)*(1-ramp(1.71,3.67,path.distance))
          // The new loose edges peak at about 70–75 mm/s in the open
          // window. Keep the quieter motion under the audibility floor.
          const gain=.054*near*ramp(.021,.054,hem.speed)*view.slide*(view.zone==='home'?1:.54)
          if (gain>.00017)prime(ctx,mix)
          mix.set(now,'weave'+side,'speaker',gain,path,3170,
            .642+.063*side+hem.speed*2.52,.132,now-(side<0?.182:.71),'linen')
        } else mix.set(now,'weave'+side,'speaker',0)
      }
      flutter=wind

    }
    if (loading) {
      const pos=drawerPoint(z)
      const path=relative(view,pos)
      if(!rolling){excursion=0;high=0}
      excursion+=Math.abs(z-oldZ)
      high=Math.max(high,speed)
      mix.set(now,'drawer','speaker',.319*Math.sqrt(speed)*indoor*pressure(path.distance,1.326),
        path,2460+1033*speed,.747+.339*speed,.017,now-.083,'runner')
    }
    if (rolling && !loading) {
      mix.set(now,'drawer','speaker',0)
      if(valid&&excursion>.054&&(z===.61||Math.abs(z-.945)<1e-5)) {
        mix.once(view,'steel',.203*clamp(high)*indoor,{
          position:drawerPoint(z),radius:1.516,hz:z>.76?7920:2720,rate:.996+.009*z})
      }
    }
    sliding=moving
    rolling=loading
    oldG=g
    oldZ=z
  }
}
