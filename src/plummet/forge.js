// The court is built in arc coordinates. The tower has a separate rigid
// tangent frame so long guides and the plumb line really are straight.
import * as T from 'three'
import {Works} from '../intake/works.js'
import {Frame} from '../quay/works.js'
import {rng,toXYZ,groundQuat} from '../base/space.js'
import {BALL} from './measure.js'

export const S=-134,H=.058,Z=112,pi=Math.PI,half=pi*.5,tau=2*pi
export const directions=[-1,1]
export const deck=(x=0,y=0,z=0)=>toXYZ(S+x,H+y,Z+z)
export const floorFrame=(x=0,y=0,z=0,a=0)=>new Frame(S+x,H+y,Z+z,a)
export const machine=new Frame(BALL.s,0,BALL.z)
const P=new T.Vector3(),N=P.clone(),Q=new T.Quaternion()
const P0=P.clone(),P1=P.clone(),P2=P.clone()

function clean(g,indices){
  let n=0
  const p=g.attributes.position
  for(let i=0;i<indices.length;i+=3){
    const a=indices[i],b=indices[i+1],c=indices[i+2]
    P0.fromBufferAttribute(p,a)
    P1.fromBufferAttribute(p,b).sub(P0)
    P2.fromBufferAttribute(p,c).sub(P0)
    if(P1.cross(P2).lengthSq()<1e-20)continue
    indices[n++]=a;indices[n++]=b;indices[n++]=c
  }
  indices.length=n
  return indices
}
export class Forge extends Works{
  constructor(app,p,mode='deck'){
    super(app,p)
    this.mode=mode
    this.out.name='Pine Prospect • The Falling Minute'
    this.rng=rng(61222016)
    this.beds=[]
    this.probes={}
  }
  // The inherited primitive generators produce local metric UVs and
  // independent face normals. Only the final survey transform differs.
  vertex(x,y,z,nx,ny,nz,u,v,tone=1){
    const b=this.s
    P.set(x,y,z).applyMatrix4(this.base)
    N.set(nx,ny,nz).applyQuaternion(this.siting)
    if(this.mode==='tower'){
      P.applyMatrix4(machine.mat)
      N.applyQuaternion(machine.q)
    }else if(this.mode==='deck'){
      N.applyQuaternion(groundQuat(S+P.x,Q))
      toXYZ(S+P.x,H+P.y,Z+P.z,P)
    }
    b.position.push(P.x,P.y,P.z)
    b.normal.push(N.x,N.y,N.z)
    if(this.swap)b.st.push(this.uOffset+v,this.vOffset+u)
    else b.st.push(this.uOffset+u,this.vOffset+v)
    const colour=this.tint,k=this.gain*tone
    b.color.push(colour[0]*k,colour[1]*k,colour[2]*k)
    b.skin.push(this.finish[0],this.finish[1],this.salt)
  }
  point(x,y,z){
    const v=this.at(x,y,z)
    return this.mode==='tower'?v.applyMatrix4(machine.mat):deck(v.x,v.y,v.z)
  }
  set(x,y,z,ax,ay,az,fn){
    const base=this.base,siting=this.siting
    const q=new T.Quaternion().setFromEuler(new T.Euler(ax,ay,az,'YXZ'))
    this.base=new T.Matrix4().makeRotationFromQuaternion(q).setPosition(x,y,z).premultiply(base)
    this.siting=q.premultiply(siting)
    fn()
    this.siting=siting;this.base=base
  }
  port(x,z,w,d,high=1.2){
    const v=this.at(x,0,z)
    const a=new T.Vector3(0,0,1).applyQuaternion(this.siting)
    this.app.barriers.box(S+v.x,Z+v.z,w,d,H-.19,H+high,Math.atan2(a.x,a.z))
  }
  plant(kind,x,z,size,yaw=0,shade=.78,h=-.016){
    const f=floorFrame(x,h,z,yaw)
    this.app.woods?.grove.add(kind,f.p,f.q,size,-1,shade)
    this.beds.push([kind,x,z,size])
  }
  seat(x,z,angle=0,seated=false){
    const p=this.at(x,0,z),direction=new T.Vector3(0,0,1).applyQuaternion(this.siting)
    this.visitors.push({frame:floorFrame(p.x,p.y,p.z),pose:[0,seated?.45:0,0,Math.atan2(direction.x,direction.z)+angle],seated,collide:!seated})
  }
  aim(name,x,z,X,Y,Z1,eye=1.62,h=0){
    this.stops[name]=[[S+x,H+h,Z+z],Math.atan2(x-X,z-Z1),Math.atan2(Y-h-eye,Math.hypot(x-X,z-Z1)),eye]
  }
  pin(m,x,y,z,r,h,opt={}){
    this.rod(m,[x,y-h*.5,z],[x,y+h*.5,z],r,{seg:16,rows:1,...opt})
  }
  // Cross section ordered from the foot upward. Each run has its own
  // slope so a machined shoulder catches a real specular highlight.
  turn(m,x,y,z,rows,seg=20,opt={}){
    let distance=0
    for(let i=1;i<rows.length;i++){
      const [a,b,k=1]=rows[i-1],[c,d,l=1]=rows[i]
      const len=Math.hypot(c-a,d-b)
      const n=(d-b)/len,v=(a-c)/len
      this.grid(m,seg,1,(s,t)=>{
        const r=a+t*(c-a),sn=Math.sin(s*tau),cs=Math.cos(s*tau)
        return [[x+r*sn,y+b+t*(d-b),z+r*cs],[sn*n,v,cs*n],
          [s*tau*Math.max(a,c),distance+t*len],k+(l-k)*t]
      },{xs:seg>=20?2:1,...opt})
      distance+=len
    }
  }
  // Chamfered steel or stone block. The broad faces stay flat. The edge
  // octagon is swept between two slightly inset bearing surfaces.
  rim(m,x,y,z,w,h,d,bev=.004,opt={}){
    const r=Math.min(bev,w*.19,d*.19,h*.21)
    const loop=(dx,dz,b,q)=>[
      [x-dx+b,q,z-dz],[x-dx,q,z-dz+b],[x-dx,q,z+dz-b],[x-dx+b,q,z+dz],
      [x+dx-b,q,z+dz],[x+dx,q,z+dz-b],[x+dx,q,z-dz+b],[x+dx-b,q,z-dz]
    ]
    const rings=[[-h/2,r],[-h/2+r,0],[h/2-r,0],[h/2,r]].map(([u,b])=>loop(w/2-b,d/2-b,Math.max(r-b,.00034),y+u))
    for(let j=1;j<4;j++)for(let i=0;i<8;i++){
      const next=(i+1)%8
      this.quad(m,rings[j-1][i],rings[j-1][next],rings[j][next],rings[j][i],opt)
    }
    for(const end of [0,3]){
      const corners=rings[end]
      const b=this.start(m,opt),start=b.position.length/3
      for(const [a,h,c] of corners)this.vertex(a,h,c,0,end?1:-1,0,a,-c)
      for(let j=1;j<=6;j++){
        const ids=[start,start+j,start+j+1]
        if(!end)ids.reverse()
        b.index.push(...ids)
        if(!b.level)b.low.push(...ids)
      }
    }
  }
  // Light-only receivers use a separate, index-free batch. Moving objects
  // can then sample the same irradiance field as the stationary metal.
  probe(key,x,y,z){
    const b=this.start(this.p.dark,{level:3}),start=b.position.length/3
    for(const n of [[0,1,0],[.8,.6,0],[-.8,.6,0],[0,.6,-.8],[0,.6,.8],[0,-1,0]])
      this.vertex(x,y,z,...n,0,0)
    this.probes[key]=start
  }
  emit(){
    this.byMaterial=new Map()
    for(const b of this.bins.values()){
      const g=new T.BufferGeometry(),m=b.mat
      g.setAttribute('position',new T.Float32BufferAttribute(b.position,3))
      g.setAttribute('normal',new T.Float32BufferAttribute(b.normal,3))
      g.setAttribute('uv',new T.Float32BufferAttribute(b.st,2))
      g.setAttribute('color',new T.Float32BufferAttribute(b.color,3))
      g.setAttribute('patina',new T.Uint8BufferAttribute(b.skin,3,true))
      g.setIndex(clean(g,b.index))
      g.computeBoundingBox();g.computeBoundingSphere()
      const mesh=new T.Mesh(g,m)
      mesh.name='Minute • '+m.name
      mesh.matrixAutoUpdate=false
      mesh.receiveShadow=false
      mesh.castShadow=false
      const attr=b.position.length/3>65535?T.Uint32BufferAttribute:T.Uint16BufferAttribute
      const far=b.level?null:new attr(clean(g,b.low),1)
      const part={mesh,level:b.level,near:g.index,far,bounds:g.boundingBox}
      this.parts.push(part)
      if(!this.byMaterial.has(m))this.byMaterial.set(m,[])
      this.byMaterial.get(m).push(part)
      this.out.add(mesh)
    }
    this.bins.clear()
    return this
  }
}
