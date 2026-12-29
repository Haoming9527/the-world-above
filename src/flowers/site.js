// Swift House • local plan, in metres. The growing house rests on the rim,
// so the long shop thresholds follow the pavement instead of a tangent.
import * as T from 'three'
import {Works,S as SX,Z as SZ,H as SY} from '../intake/works.js'
import {Frame} from '../quay/works.js'
import {rng,toXYZ,Y,TAU} from '../base/space.js'
export const S=-38.5,Z=-91.5,H=.119,pi=Math.PI,half=pi/2,signs=[-1,1]
export const point=(x=0,y=0,z=0)=>toXYZ(S+x,H+y,Z+z)
export const frame=(x=0,y=0,z=0,angle=0)=>new Frame(S+x,H+y,Z+z,angle)
export const coords=[S-SX,H-SY,Z-SZ]
export const bay=4.38, long=bay*3.5, wide=9.51, core=4.55
export const posts=Array.from({length:8},(_,i)=>bay*(i-3.5))
export const bays=posts.slice(0,7).map(x=>x+bay*.5)
export const ramp=(x,z)=>-.074*Math.max(0,1-.5*Math.min(24.5-Math.abs(x),18.5-Math.abs(z)))
const axisZ=new T.Vector3(0,0,1)

// Share the waterworks site's metric primitive streams. The translation
// changes their survey origin for this lot before any object is emitted.
// Frames carry through to the walking map, labels and visitor sockets.
export class Market extends Works{
  constructor(app,paint){
    super(app,paint)
    this.base.makeTranslation(...coords)
    this.rng=rng(60140321)
    this.out.name='Swift House • Quay Flower Exchange'
    this.beds=[]
  }
  local(x=0,y=0,z=0){
    const p=this.at(x,y,z)
    return p.set(p.x-coords[0],p.y-coords[1],p.z-coords[2])
  }
  standing(x,y,z,a=0){
    const p=this.local(x,y,z),v=axisZ.clone().applyQuaternion(this.siting)
    return frame(p.x,p.y,p.z,a+Math.atan2(v.x,v.z))
  }
  floor(){
    const access=this.app.ward.access
    access.rect(S-24.5,S+24.5,Z-18.5,Z+18.5,(s,z)=>H+ramp(s-S,z-Z),'Flower Court','concrete',6)
    access.rect(S-long,S+long,Z-wide,Z+wide,H,'Swift House','tile',7)
  }
  plant(type,x,y,z,size=1,shade=.93,yaw=this.rng(0,TAU),variant=-1){
    const f=this.standing(x,y,z,yaw)
    this.app.woods?.grove.add(type,f.p,f.q,size,variant,shade)
    this.beds.push({type,p:f.p,size})
  }
  // Consolidate different LOD groups by material, retaining their ranges
  // as indices for a single draw per visible material at most distances.
  finalise(){
    super.commit()
    const groups=new Map()
    for(const part of this.parts){
      part.mesh.name=part.mesh.name.replace(/^Intake/,'Exchange')
      const m=part.mesh.material
      if(!groups.has(m))groups.set(m,[])
      groups.get(m).push(part)
    }
    // Use the original ranges in the light solver and identification tests.
    this.byMaterial=groups
    return this
  }
  board(m,x,y,z,w,h,d,opt={}){
    this.box(m,x,y,z,w,h,d,{step:4,...opt})
  }
  spool(m,x,y,z,r,h,opt={}){
    return this.rod(m,[x,y-h/2,z],[x,y+h/2,z],r,{rows:1,...opt})
  }
  // Fast open moulding with an arbitrary rounded axial section. Positive
  // profile progression runs upwards on the outside and down on the return.
  profile(m,x,y,z,points,seg=16,opt={}){
    let s=0
    const t=points.map(([r,h],i)=>{
      if(i)s+=Math.hypot(r-points[i-1][0],h-points[i-1][1])
      return s
    })
    const hemi=points.map(([r,h],i)=>{
      const a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)]
      const dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy)||1
      return [dy/L,-dx/L]
    })
    this.grid(m,seg,points.length-1,(u,v)=>{
      const i=Math.round(v*(points.length-1)),a=u*TAU
      const [r,h,c=1]=points[i],[rad,ny]=hemi[i],sn=Math.sin(a),cs=Math.cos(a)
      return [[x+sn*r,y+h,z+cs*r],[rad*sn,ny,rad*cs],[u*r*TAU,t[i]],c]
    },opt)
  }
  // Cut a window, truss rib or shaded roof rail to a line in the yz plane.
  rail(m,x,ay,az,by,bz,w,h,opt={}){
    this.board(m,x,(ay+by)*.5,(az+bz)*.5,w,h,Math.hypot(bz-az,by-ay),{rot:[Math.atan2(ay-by,bz-az),0,0],...opt})
  }
  // Arc is defined by a centre and two radii in the yz plane.
  arch(m,x,y,z,rx,ry,w,h,seg=20,opt={}){
    const {left=0,right=pi}=opt
    const at=(u,r,D)=>{
      const a=left+(right-left)*u
      return [x+D*w,y+(ry+r*h)*Math.sin(a),z+(rx+r*h)*Math.cos(a)]
    }
    for(const side of signs){
      this.grid(m,seg,1,(u,v)=>[at(u,v-.5,side*.5),[side,0,0],[u*rx*(right-left),v*h]],{flip:side<0,...opt})
      this.grid(m,seg,1,(u,v)=>{
        const a=left+(right-left)*u
        const ny=Math.sin(a)/ry,nz=Math.cos(a)/rx,k=side/Math.hypot(ny,nz)
        return [at(u,side*.5,v-.5),[0,ny*k,nz*k],[u*rx*(right-left),v*w]]
      },{flip:side>0,...opt})
    }
  }
}
