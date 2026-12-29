// Work in millimetres up to the final quantization. Steps on a petal are
// comparable to the pitch of the survey's entire smallest terrain tile / 200.
import * as T from 'three'

export const pi=Math.PI,tau=2*pi,sin=Math.sin,cos=Math.cos
export const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
export const X=V(1),Y=V(0,1),Z=V(0,0,1)
export const axis=N=>N.clone().normalize()
export const dir=(a,b)=>axis(b.clone().sub(a))
export const move=(p,v,s=1)=>p.clone().addScaledVector(v,s)
export const cross=(a,b)=>axis(V().crossVectors(a,b))
export const lerp=(a,b,x)=>a+(b-a)*x
export const mix=(a,b,x)=>a.clone().lerp(b,x)
export const smooth=(x,a,b)=>T.MathUtils.smoothstep(x,a,b)
export const cubic=(a,b,c,d)=>new T.CubicBezierCurve3(a,b,c,d)
export const path=points=>new T.CatmullRomCurve3(points)
export function rng(seed){
  let x=seed|0
  return (a=0,b=1)=>{
    x=Math.imul(1664525,x)+1013904223|0
    return lerp(a,b,(x>>>0)/4294967296)
  }
}
export function plane(n,prefer=X){
  const w=axis(n)
  const ref=Math.abs(w.dot(prefer))>.947?(Math.abs(w.y)>.9?Z:Y):prefer
  const v=cross(w,ref),u=cross(v,w)
  return {u,v,w,radial:a=>move(u.clone().multiplyScalar(cos(a)),v,sin(a))}
}
export const code={
  stock:0,bark:1,shoot:2,scar:3,leaf:4,bronze:5,petal:6,bud:7,
  sepal:8,thread:9,anther:10,style:11,throat:12,hair:13,scale:14,wool:15,
  dark:16,thorax:17,band:18,eye:19,wing:20,edge:21,fleece:22,pollen:23
}
export const F=V(119,1244,186)
export const {u:U,v:W,w:N,radial}=plane(V(.034,.674,.738))
export const at=(x,y,z)=>F.clone().addScaledVector(U,x).addScaledVector(W,y).addScaledVector(N,z)

// The curved axis transports its section from one ring to the next, so a
// change in heading doesn't rotate the lenticels around the twig.
export class Surface{
  constructor(id,center){
    this.id=id
    this.center=center
    this.pos=[]
    this.uv=[]
    this.tags=[]
    this.index=[]
  }
  add(pos,u,v,kind,tone=1,wind=0){
    const j=this.pos.length/3
    if(!Number.isFinite(pos.length()+u+v+kind+tone+wind))throw Error('Non-finite '+this.id+' '+kind)
    this.pos.push(pos.x,pos.y,pos.z)
    this.uv.push(u,v)
    this.tags.push(kind,tone,wind)
    return j
  }
  quad(a,b,c,d){this.index.push(a,b,c,b,d,c)}
  spread(w,h,kind,f){
    const start=this.pos.length/3
    for(let j=0;j<=h;j++)for(let i=0;i<=w;i++){
      const u=i/w,t=j/h
      const [p,tone,wind,x=u,y=t]=f((2*u-1),t,i,j)
      const n=this.add(p,x,y,kind,tone,wind)
      if(i&&j)this.quad(n-w-2,n-w-1,n-1,n)
    }
    return start
  }
  ring(ids,previous){
    if(!previous)return
    const n=ids.length
    for(let i=0;i<n;i++){
      const j=(i+1)%n
      this.quad(previous[i],previous[j],ids[i],ids[j])
    }
  }
  cap(ids,apex,top){
    const n=ids.length
    for(let i=0;i<n;i++){
      const a=ids[i],b=ids[(i+1)%n]
      this.index.push(apex,top?a:b,top?b:a)
    }
  }
  tube(rail,profile,n,m,kind,options={}){
    const radii=Array.isArray(profile)?profile:null
    const size=t=>typeof profile==='function'?profile(t):radii?lerp(...radii,t):profile
    const tone=options.tone??1,wind=options.wind??0
    let prefer=options.prefer||X,last
    const ends=[]
    for(let j=0;j<=m;j++){
      const t=j/m,p=rail.getPoint(t),frame=plane(rail.getTangent(t),prefer)
      prefer=frame.u
      const r=size(t)
      const ids=[]
      for(let i=0;i<n;i++){
        const a=i*tau/n,e=frame.radial(a)
        const data=options.shape?.(a,t,p,e,j,i)||[]
        const q=move(p,e,r*(data[0]??1))
        if(data[1])q.addScaledVector(frame.w,data[1])
        const value=typeof tone==='function'?tone(a,t):tone
        ids.push(this.add(q,i/n,t,kind,value*(data[2]??1),wind))
      }
      this.ring(ids,last)
      last=ids
      if(j===0||j===m)ends.push([p,ids,t])
    }
    for(const [p,ids,t] of ends){
      const point=this.add(p,.5,t,kind,typeof tone==='function'?tone(0,t):tone,wind)
      this.cap(ids,point,t>0)
    }
  }
  oval(center,frame,radii,n,m,kind,options={}){
    const {u,v,w}=frame,[a,b,c]=radii
    const shade=options.tone??1,wind=options.wind??0
    const tone=(phi,t)=>typeof shade==='function'?shade(phi,t):shade
    let first,last
    for(let j=1;j<m;j++){
      const t=j/m,h=-cos(pi*t),r=sin(pi*t)
      const ids=[]
      for(let i=0;i<n;i++){
        const phi=tau*i/n
        const [scale=1,shift=0,light=1]=options.shape?.(phi,t,h)||[]
        const p=move(center,w,(h+shift)*c)
        p.addScaledVector(u,cos(phi)*a*r*scale).addScaledVector(v,sin(phi)*b*r*scale)
        ids.push(this.add(p,i/n,t,kind,tone(phi,t)*light,wind))
      }
      if(!first)first=ids
      this.ring(ids,last)
      last=ids
    }
    this.cap(first,this.add(move(center,w,-c),.5,0,kind,tone(0,0),wind),false)
    this.cap(last,this.add(move(center,w,c),.5,1,kind,tone(0,1),wind),true)
  }
  hair(start,end,perp,width,kind,tone=1,wind=0){
    const a=this.add(move(start,perp,-width),0,0,kind,.79*tone,wind)
    this.add(move(start,perp,width),1,0,kind,.79*tone,wind)
    this.add(end,.5,1,kind,tone,wind)
    this.index.push(a,a+1,a+2)
  }
  geometry(){
    const shape=new T.BufferGeometry()
    shape.setAttribute('position',new T.Float32BufferAttribute(this.pos,3))
    shape.setIndex(this.index)
    shape.computeVertexNormals()
    return shape
  }
}

