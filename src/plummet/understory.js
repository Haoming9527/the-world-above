import {directions,tau} from './forge.js'
import {rng} from '../base/space.js'

// Trifoliate wood sorrel grows in the lee of a few of the older clumps.
// The three heart-shaped leaflets share one petiole and fold slightly
// along the midribs, independently of their overall inclination.
function sprig(k,rand,x,z,height,blade,pal){
  const dx=rand(-.042,.042),dz=rand(-.044,.044)
  const top=height+rand(.049,.129)
  const p=k.p
  const y=rand(0,tau)
  k.rod(pal.stem,[x,height-.021,z],[x+dx,top,z+dz],.0011,{seg:3,open:true})
  const shape=[[-.635,.437],[-.66,.828],[-.339,1.021],[0,.837],[.338,1.032],[.622,.858],[.645,.43]]
  const tint=rand(.79,1.128)
  for(let i=0;i<3;i++){
    const length=blade*rand(.84,1.07)
    const fold=rand(-.11,.158)
    k.set(x+dx,top,z+dz,rand(-.35,.26),y+i*tau/3,rand(-.08,.135),()=>{
      k.grid(pal.blade,6,2,(u,v)=>{
        const [a,b]=shape[Math.round(u*6)]
        const t=(v+.028)*length
        const h=fold*Math.abs(a)*t-.090*(v-.32)**2*length
        const s=fold*Math.sign(a),r=-.18*(v-.32)
        const n=1/Math.hypot(s,1,r)
        return [[a*t,h,b*t],[-s*n,n,-r*n],[u,v],(.822+.235*v)*(u===.5?1.096:1)]
      },{flip:true,tone:tint})
    })
  }
}

export function clusters(k,{radius,mid,base}){
  const p=k.p
  const rand=rng(649072)
  const blade=[0x506839,0x718346,0x718b41,0x617944,0x8d9b58].map(c=>p.solid(c,.72))
  const stem=p.solid(0x65704c,.81)
  const clear=(x,z,d=.18)=>{
    if(Math.hypot(x,z-mid)<radius+d||Math.abs(z)<1.66+d||z<0&&Math.abs(x)<1.66+d)return false
    if(z<-7.15&&x>1.5&&x<3.414+d)return false
    if(Math.abs(x)>9.942-d||Math.abs(z)>9.925-d)return false
    return true
  }
  const roots=[
    [-7.917,-7.894],[-3.005,-8.261],[-4.503,-6.834],[-8.76,-2.974],[-8.405,4.838],
    [4.686,-8.502],[5.46,-5.58],[8.653,-3.401],[8.495,4.496],
    [6.39,7.586],[8.429,8.201],[-6.85,7.929],[-8.389,5.941]
  ]
  for(const [x,z] of roots){
    if(clear(x,z,.591)){
      k.plant('shrub',x,z,rand(.452,.946),rand(0,tau),rand(.607,.925),base(x,z)-.039)
    }
    // Shorter roots in the dry drip zone of a taller shrub. Several
    // little colonies share a habit, preserving bare patches between.
    for(let i=0;i<8;i++){
      const a=rand(0,tau),r=rand(.424,1.514)
      const X=x+r*Math.cos(a),Z=z+r*Math.sin(a)
      const size=rand(.156,.373)+(1.52-r)*.248
      if(!clear(X,Z,size*.516))continue
      k.plant('grass',X,Z,size,rand(0,tau),rand(.57,.975),base(X,Z)-.031)
      if(i%3===1){
        const qx=X-.244,qz=Z+.164
        if(clear(qx,qz,.143))k.plant('grass',qx,qz,size*.486,rand(0,tau),
          rand(.51,.913),base(qx,qz)-.018)
      }
    }
  }
  k.detail(2,()=>{
    for(const [x,z] of [[-2.011,-5.897],[-2.518,-9.126],[-3.994,-5.351],[-7.688,2.21],
      [-7.619,2.736],[-8.246,-2.04],[7.956,-2.102],[8.904,2.153],[6.881,5.773],
      [3.787,-8.425],[2.192,-6.933],[2.028,-6.421],[2.059,-5.828],[5.442,-4.035]]){
      const a=rand(0,tau)
      const leaf=blade[Math.floor(rand(0,blade.length))]
      for(let i=0;i<22;i++){
        const u=rand(-.33,.331),v=rand(-.232,.232)
        const q=x+u*Math.cos(a)+v*Math.sin(a),t=z+u*Math.sin(a)-v*Math.cos(a)
        if(!clear(q,t,.066))continue
        const height=base(q,t)
        sprig(k,rand,q,t,height,rand(.023,.043),{stem,blade:leaf})
      }
    }
  })
}
