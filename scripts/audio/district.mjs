// Reference listen positions. This includes hard cuts to check that old
// voices release even when the listener never crosses a threshold on foot.
import { smooth, toXYZ, upAt } from '../../src/base/space.js'
import { grade } from '../../src/fold/route.js'
import { S,H,Z,wet,rho,grade as bed } from '../../src/lido/site.js'
import { jets,pressure,reach,stream } from '../../src/lido/hydraulics.js'

export function districts(fps=25) {
  const frames=[]
  const beats=new Map()
  const event=(t,name,x,y,z,gain=1)=>{
    beats.set(Math.round(t*fps),[name,toXYZ(x,y,z),gain])
  }
  const age=34.71
  event(20.38,'latch',-121.82,1.472,-86.856)
  event(30.03,'latch',-121.82,1.472,-86.856,.63)
  event(age,'switch',-108.788,1.301,-99.919,.93)
  event(age+1.07,'latch',-109.578,4.688,-99.591,.84)
  event(age+1.07+.88146,'dropHit',-109.716,.888,-99.591)
  event(age+1.07+.88146+3.24,'latch',-109.578,4.688,-99.591,.48)
  event(51.41,'flower-roll',-30.66,1.711,-95.18)
  event(52.72,'flower-latch',-30.66,1.711,-95.18)
  event(83.74,'latch',61.43,1.122,-91.5,.563)
  event(87.45,'latch',61.43,1.122,-91.5,.563)
  event(124.427,'fountain',720.34,.733,-615.14)
  for (let i=0;i<175*fps;i++) {
    const t=i/fps
    const state={seconds:t,zone:'street',place:'The old intake',hour:8.26,
      distance:0,stride:0,surface:'concrete',transit:[]}
    const ear=(s,h,z,front=-1)=>{
      state.position=toXYZ(s,h,z)
      state.forward={x:0,y:0,z:front}
      state.up=upAt(s)
    }
    if (t<5) ear(-109.4,1.739,-109.16,1)
    else if (t<10) ear(-119,1.739,-109.16,1)
    else if (t<15) ear(-128.294,1.739,-98.214)
    else if (t<18) ear(-119,1.739,-96.776,1)
    else if (t<34) {
      ear(-123.267,1.805,-86.425)
      const a=t-20.38
      state.flush=smooth(.285,.893,a)-smooth(9.475,10.28,a)
    } else if (t<43) ear(-109.647,1.847,-103.264,1)
    else if (t<49) ear(-159.6,.12,-136.11)
    else if (t<73) {
      state.place='Swift House'
      if (t<57) ear(-31.12,1.739,-93.11)
      else if (t<63) ear(-46.24,1.739,-89.401,1)
      else if (t<68) {
        ear(-44.713,1.739,-98.23)
        state.hour=12.35
      } else {
        ear(-31.12,1.739,-93.11)
        state.hour=14.3
      }
    } else if (t<88) {
      state.place='Old Seed Garden'
      if (t<80) ear(36.01,1.685,-94.74)
      else {
        ear(59.86,1.676,-91.5)
        state.cedar=smooth(80.627,83.74,t)-smooth(84.337,87.45,t)
      }
    } else if (t<96) {
      state.place='Spindle Bridge'
      const z=t<91?-175.11-1.53*(t-88):-229-1.53*(t-91)
      ear(81.572,grade(-132-z)+1.62,z)
      state.distance=1.53/fps
      state.stride=1.53
      state.surface='wood'
    } else if (t<101) {
      state.place='Pier 2  ·  Reed Line'
      ear(6.42,.12,-138.24)
    } else if (t<108) {
      state.place='The rain garden'
      ear(4.526,65.7,-2.334)
    } else if (t<115) {
      state.place='Pine Prospect'
      ear(-121.1,1.621,112.38)
    } else if (t<123) {
      state.place='Old Seed Garden'
      ear(35.788,1.4265,-80.417)
      const a=t-115+7.333
      const wing=1-smooth(10.48,10.89,a)+smooth(12.64,12.969,a)
      const p=toXYZ(35.732-.18*(1-smooth(8.46,10.71,a))+.211*smooth(12.83,14.21,a),
        1.301+.074*wing,-80.631+.032*wing)
      const elements=Array(16).fill(0)
      elements.splice(12,3,p.x,p.y,p.z)
      state.bee={stats:{range:.262,wing,visiting:a>8.32&&a<14.23},bee:{matrixWorld:{elements}}}
    } else if (t<130) {
      state.place='Community tap'
      ear(720,1.62,-614.19)
    } else if (t<136) {
      state.place='Old Seed Garden'
      state.hour=23.12
      ear(36.01,1.685,-94.74)
    } else if(t<143) {
      state.place='Apartment 17D'
      state.zone='home'
      ear(-1.704,54.928,1.61)
    } else if(t<171) {
      const u=t-143,age=u-8.66
      state.springs=Array.from({length:jets},(_,j)=>{
        const tau=reach(j,age)
        const amount=pressure(j,age-tau)
        const p=stream(j,amount,tau)
        return [S+p.x,H+p.y,Z+p.z,amount]
      })
      state.lido=state.springs.reduce((a,p)=>a+p[3],0)/jets
      const speed=u<5.86?1.651:u>22.68&&u<27.28?3.763:0
      const x=-1.101
      const z=12.448-Math.min(5.86,u)*1.651-Math.max(0,Math.min(4.6,u-22.68))*3.763
      const wade=rho(x,z)<wet
      state.place=wade?'East Lido • warm pool':'East Lido • sun court'
      state.surface=wade?'wade':'tile'
      state.distance=speed/fps
      state.stride=speed
      ear(S+x,1.62+H+bed(x,z),Z+z)
    } else {
      state.place='Apartment 17D'
      state.zone='home'
      ear(-1.704,54.928,1.61)
    }
    frames.push({state,action:beats.get(i)})
  }
  return {fps,frames}
}
