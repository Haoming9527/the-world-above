import {plates} from './tiles.js'
import {directions,half,tau} from './forge.js'

// The machine shop drew each tile facing the approach (toward -Z).
// Its positive abscissa is therefore physical -x.
export function legend(k,key,x,y,z,w,{m=k.p.scale,h,slice,nu=2,nv=2}={}){
  let [u0,v0,b,d]=plates[key]
  if(slice!==undefined){u0+=8+slice*135;b=120}
  h=h||w*d/b
  k.grid(m,nu,nv,(u,v)=>[[x+(.5-u)*w,y+h*(v-.5),z],[0,0,-1],
    [(u0+b*u)/2048,1-(v0+d*(1-v))/1536]])
}
export function screw(k,x,y,z,r,m=k.p.worn){
  const p=k.p
  k.set(x,y,z,-half,0,0,()=>{
    k.turn(m,0,0,0,[[r,-.001],[r,.0006],[r*.8,r*.26],[0,r*.32]],10)
    k.box(p.oil,0,r*.32,0,r*1.404,.0005,r*.18,{rot:[0,k.rng(-3,3),0]})
  })
}
export function plate(k,key,x,y,z,w,{bronze=true,nails=0,r=.0075}={}){
  const p=k.p,[,,b,d]=plates[key],h=w*d/b
  k.rim(bronze?p.bronze:p.paint,x,y,z+.0092,w+.006,h+.006,.016,.003)
  legend(k,key,x,y,z,w,{m:bronze?p.letter:p.scale,nu:w>.54?9:3,nv:w>.54?6:2})
  if(!nails)return
  k.detail(2,()=>{
    for(const side of directions)for(const t of directions)
      screw(k,x+side*(.5-nails/b)*w,y+t*(.5-nails/d)*h,z,r)
  })
}
export function dial(k,x,y,z,d){
  const p=k.p,r=d*.5
  k.grid(p.scale,64,3,(u,v)=>{
    const a=tau*u,dx=v*Math.sin(a),dy=v*Math.cos(a)
    return [[x+r*dx,y+r*dy,z],[0,0,-1],[(1194+341-341*dx)/2048,1-(8+341-341*dy)/1536]]
  },{flip:true,xs:3})
  k.set(x,y,z,-half,0,0,()=>{
    k.turn(p.bronze,0,0,0,[[r+.009,-.04],[r+.009,.003],[r+.006,.01],[r,.01],[r-.001,.007],[r-.001,-.012]],48)
  })
}
