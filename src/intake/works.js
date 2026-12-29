// Curved masonry and fittings. Dimensions are metres from the intake datum.
// 2-D setting-out lines are shared by the visible works and the walking map.
import * as T from 'three';
import {Y,TAU,mix,rng,bend,toXYZ} from '../base/space.js';
import {COURT} from '../quay/address.js';
import {Frame} from '../quay/works.js';
export const S=-119,H=COURT,Z=-95;
export const signs=[-1,1],pi=Math.PI,half=pi*.5;
export const here=(x,y,z)=>toXYZ(S+x,H+y,Z+z);
export const origin=(x=0,y=0,z=0,a=0)=>new Frame(S+x,H+y,Z+z,a);

function stream(swatch,level){
  return {mat:swatch.mat,level,position:[],normal:[],st:[],color:[],skin:[],index:[],low:[]};
}
const U=new T.Vector3(),V=new T.Vector3(),W=new T.Vector3();
const M=new T.Matrix4(),TILT=new T.Quaternion(),turn=new T.Euler(0,0,0,'YXZ');
const normal=new T.Vector3(),point=new T.Vector3(),scratch=new T.Vector3();
const basic=[0,0,0],one=[1,1,1];
const uv=(u,v)=>[u,v];
const vtx=(p,n,t)=>[p,n,t];
const v3=(a,b)=>[b[0]-a[0],b[1]-a[1],b[2]-a[2]];
const norm=a=>Math.hypot(...a);
const delta=(p,q,t)=>[mix(p[0],q[0],t),mix(p[1],q[1],t),mix(p[2],q[2],t)];
const surface=(a,b,c)=>normal.crossVectors(U.fromArray(b).sub(W.fromArray(a)),V.fromArray(c).sub(W)).normalize().toArray();
const identity=new T.Quaternion();
const shapes=new Map();
// Chromatically separate triangular panels can share a crown or a dial
// centre. Suppress the collapsed half of the last quad at each apex.
function solidFaces(p,index){
  let n=0;
  for(let i=0;i<index.length;i+=3){
    const a=index[i],b=index[i+1],c=index[i+2];
    W.fromBufferAttribute(p,a);
    U.fromBufferAttribute(p,b).sub(W);V.fromBufferAttribute(p,c).sub(W);
    if(U.cross(V).lengthSq()<1e-19)continue;
    index[n++]=a;index[n++]=b;index[n++]=c;
  }
  index.length=n;
  return index;
}
function sample(type,fn){
  if(!shapes.has(type))shapes.set(type,fn());
  return shapes.get(type);
}

export class Works {
  constructor(app,palette){
    this.app=app;this.p=palette;this.rng=rng(59360514);
    this.out=new T.Group();this.out.name='The old intake • Cistern';
    this.bins=new Map();this.parts=[];this.level=0;this.section=0;
    this.base=new T.Matrix4();this.siting=new T.Quaternion();
    this.visitors=[];this.trees=[];this.stops={};
  }
  // All masonry and all furniture are bent only after setting-out. Never
  // move a finished batch to place a copy elsewhere on the rim.
  frame(x,y,z,yaw,fn){
    const old=this.base,rot=this.siting;
    this.base=M.makeRotationY(yaw).setPosition(x,y,z).clone().premultiply(old);
    this.siting=new T.Quaternion().setFromAxisAngle(Y,yaw).premultiply(rot);
    fn();this.base=old;this.siting=rot;
  }
  detail(level,fn){const prior=this.level;this.level=level;fn();this.level=prior}
  at(x,y,z){return new T.Vector3(x,y,z).applyMatrix4(this.base)}
  block(x,z,w,d,low=-.4,high=3.5){
    const a=this.at(x,0,z),v=V.set(0,0,1).applyQuaternion(this.siting);
    this.app.barriers.box(a.x+S,a.z+Z,w,d,a.y+H+low,a.y+H+high,Math.atan2(v.x,v.z));
  }
  circle(x,z,r,low=-.4,high=3.5){
    const a=this.at(x,0,z);
    this.app.barriers.post(a.x+S,a.z+Z,r,a.y+H+low,a.y+H+high);
  }
  floor(x0,x1,z0,z1,h=0,name='The old intake',material='concrete'){
    const fn=typeof h==='function'?(s,z)=>H+h(s-S,z-Z):H+h;
    this.app.ward.access.rect(S+x0,S+x1,Z+z0,Z+z1,fn,name,material,6);
  }
  visitor(x,y,z,yaw=0,seated=false){
    const a=this.at(x,y,z),v=V.set(0,0,1).applyQuaternion(this.siting);
    this.visitors.push({frame:origin(a.x,a.y,a.z),pose:[0,seated?.45:0,0,Math.atan2(v.x,v.z)+yaw],seated,collide:!seated});
  }
  point(x,y,z){const a=this.at(x,y,z);return here(a.x,a.y,a.z)}
  shot(id,x,y,z,X,Y,Z1,eye=1.62){
    const a=this.at(x,y,z),b=this.at(X,Y,Z1);
    const h=Math.hypot(a.x-b.x,a.z-b.z);
    this.stops[id]=[[S+a.x,H+a.y,Z+a.z],Math.atan2(a.x-b.x,a.z-b.z),Math.atan2(b.y-a.y-eye,h),eye];
  }
  start(swatch,opt){
    const {level=this.level,tone=1}=opt,k=swatch.mat.id*100+10*this.section+level;
    if(!this.bins.has(k))this.bins.set(k,{...stream(swatch,level),section:this.section});
    this.s=this.bins.get(k);
    this.tint=swatch.rgb;this.gain=tone;this.finish=swatch.surface;
    this.uOffset=opt.u??0;this.vOffset=opt.v??0;
    this.swap=!!opt.swap;
    this.salt=Math.round(255*(opt.salt??1));
    return this.s;
  }
  vertex(x,y,z,nx,ny,nz,u,v,tone=1){
    const b=this.s;
    point.set(x,y,z).applyMatrix4(this.base);
    scratch.set(nx,ny,nz).applyQuaternion(this.siting);
    b.position.push(S+point.x,H+point.y,Z+point.z);
    b.normal.push(scratch.x,scratch.y,scratch.z);
    if(this.swap)b.st.push(this.uOffset+v,this.vOffset+u);
    else b.st.push(this.uOffset+u,this.vOffset+v);
    const c=this.tint,k=this.gain*tone;
    b.color.push(c[0]*k,c[1]*k,c[2]*k);
    b.skin.push(this.finish[0],this.finish[1],this.salt);
  }
  // A gridded face has two index sets. The distant version shares the
  // actual corner samples, avoiding changes to joints, UVs or coloration.
  grid(m,nu,nv,vertex,opt={}){
    const b=this.start(m,opt),i=b.position.length/3,row=nu+1;
    const face=(dst,l,r,t,u)=>{if(opt.flip)dst.push(l,u,r,l,t,u);else dst.push(l,r,u,l,u,t)};
    for(let v=0;v<=nv;v++){
      for(let u=0;u<=nu;u++){
        const [p,n,t,q=1]=vertex(u/nu,v/nv);
        this.vertex(...p,...n,...t,q);
        if(!v||!u)continue;
        const j=i+v*row+u;face(b.index,j-row-1,j-row,j-1,j);
      }
    }
    if(!b.level){
      const xs=opt.xs||1,ys=opt.ys||1;
      for(let v=0;v<nv;v+=ys)for(let u=0;u<nu;u+=xs){
        const k=i+row*v+u,dx=Math.min(nu-u,xs),dy=row*Math.min(nv-v,ys);
        face(b.low,k,k+dx,k+dy,k+dy+dx);
      }
    }
  }
  // a,b,c,d counterclockwise. Uniform sampling in metres. The normal is
  // evaluated at the unbent plan, including sloping soffits and ramps.
  quad(m,a,b,c,d,opt={}){
    const n=surface(a,b,d);
    const U=v3(a,b),V=v3(a,d),w=norm(U),h=norm(V);
    const step=opt.step||2.15;
    const nx=Math.max(1,Math.ceil(Math.max(w,norm(v3(c,d)))/step));
    const ny=Math.max(1,Math.ceil(Math.max(h,norm(v3(c,b)))/step));
    const map=opt.uv;
    const fn=(x,y)=>{
      const p=delta(delta(a,b,x),delta(d,c,x),y);
      const point=opt.contour||vtx;
      return point(p,n,map?map(...p,x,y):uv(x*w,y*h));
    };
    this.grid(m,nx,ny,fn,{xs:Math.max(1,Math.floor(2.7/step)),ys:Math.max(1,Math.floor(4/step)),...opt});
  }
  box(m,x,y,z,w,h,d,opt={}){
    if(Math.min(w,h,d)<=0)throw Error('Non-positive block at '+[x,y,z]);
    const turnIt=opt.rot||opt.quat;
    const q=opt.quat||(!turnIt?identity:TILT.setFromEuler(turn.set(...opt.rot,'YXZ')));
    const corner=(a,b,c)=>{
      if(!turnIt)return [x+a*w/2,y+b*h/2,z+c*d/2];
      const p=U.set(a*w/2,b*h/2,c*d/2).applyQuaternion(q);
      return [x+p.x,y+p.y,z+p.z];
    };
    const p=[corner(-1,-1,-1),corner(1,-1,-1),corner(1,-1,1),corner(-1,-1,1),
      corner(-1,1,-1),corner(1,1,-1),corner(1,1,1),corner(-1,1,1)];
    const sides=opt.faces??63;
    const side=(mask,a,b,c,d,uv)=>{
      if(sides&mask)this.quad(m,p[a],p[b],p[c],p[d],{uv:opt.metric===false||turnIt?null:uv,...opt});
    };
    side(1,1,0,4,5,(x,y)=>[-x,y]);
    side(2,3,2,6,7,(x,y)=>[x,y]);
    side(4,0,3,7,4,(x,y,z)=>[z,y]);
    side(8,2,1,5,6,(x,y,z)=>[-z,y]);
    side(16,7,6,5,4,(x,y,z)=>[x,-z]);
    side(32,0,1,2,3,(x,y,z)=>[x,z]);
  }
  shape(m,geo,x,y,z,q=identity,scale=one,opt={}){
    const b=this.start(m,opt),first=b.position.length/3;
    const {position:p,normal:n,uv:t}=geo.attributes;
    const dx=opt.width??1,dy=opt.height??1;
    for(let i=0;i<p.count;i++){
      U.fromBufferAttribute(p,i).multiply(V.fromArray(scale)).applyQuaternion(q);
      W.fromBufferAttribute(n,i).divide(V).normalize().applyQuaternion(q);
      this.vertex(x+U.x,y+U.y,z+U.z,W.x,W.y,W.z,t.getX(i)*dx,t.getY(i)*dy);
    }
    const idx=geo.index?.array;
    const nidx=idx?idx.length:p.count,start=b.index.length;
    for(let i=0;i<nidx;i++)b.index.push(first+(idx?idx[i]:i));
    if(!b.level)for(let i=start;i<b.index.length;i++)b.low.push(b.index[i]);
  }
  rod(m,p0,p1,r,opt={}){
    const {seg=12,taper=1,open=false}=opt;
    const a=U.fromArray(p0),b=V.fromArray(p1);
    const q=TILT.setFromUnitVectors(Y,W.subVectors(b,a).normalize());
    const h=a.distanceTo(b);
    const rows=opt.rows??(r>=.051&&this.level>0?Math.min(12,Math.ceil(h/.244)):1);
    const g=sample('c'+seg+':'+taper+':'+open+':'+rows,()=>new T.CylinderGeometry(taper,1,1,seg,rows,open));
    if(h<1e-6||r<=0)throw Error('Zero-span fitting at '+p0);
    const {x,y,z}=a.lerp(b,.5);
    this.shape(m,g,x,y,z,q,[r,h,r],{width:r*TAU,height:h,...opt});
  }
  tube(m,points,r,opt={}){
    const v=points.map(p=>new T.Vector3(...p));
    const path=opt.curve||new T.CatmullRomCurve3(v);
    const g=new T.TubeGeometry(path,opt.segs||16,r,opt.seg||10,!!opt.closed);
    this.shape(m,g,...basic,identity,one,{width:path.getLength(),height:r*TAU,...opt});
  }
  ring(m,x,y,z,r,thick,opt={}){
    const {seg=32,cross=7,rot=basic,arc=TAU}=opt;
    const g=sample(['ring',r,thick,cross,seg,arc].join(':'),()=>new T.TorusGeometry(r,thick,cross,seg,arc));
    const q=opt.quat||TILT.setFromEuler(turn.set(...rot,'YXZ'));
    this.shape(m,g,x,y,z,q,one,{width:r*TAU,height:thick*TAU,...opt});
  }
  orb(m,x,y,z,r,opt={}){
    const {seg=18,rows=10,rot=basic}=opt;
    const g=sample(['orb',seg,rows].join(':'),()=>new T.SphereGeometry(1,seg,rows));
    const q=opt.quat||TILT.setFromEuler(turn.set(...rot,'YXZ'));
    const scale=Array.isArray(r)?r:[r,r,r];
    this.shape(m,g,x,y,z,q,scale,{width:scale[0]*TAU,height:scale[1]*pi,...opt});
  }
  line(m,a,b,w,h,opt={}){
    const q=TILT.setFromUnitVectors(Y,W.fromArray(b).sub(U.fromArray(a)).normalize());
    this.box(m,...delta(a,b,.5),w,U.distanceTo(V.fromArray(b)),h,{quat:q,...opt});
  }
  commit(){
    const bins=[...this.bins.values()];
    for(const b of bins){
      const g=new T.BufferGeometry(),m=b.mat;
      const n=b.position.length/3;
      g.setAttribute('position',new T.Float32BufferAttribute(b.position,3));
      g.setAttribute('normal',new T.Float32BufferAttribute(b.normal,3));
      g.setAttribute('uv',new T.Float32BufferAttribute(b.st,2));
      g.setAttribute('color',new T.Float32BufferAttribute(b.color,3));
      g.setAttribute('patina',new T.Uint8BufferAttribute(b.skin,3,true));
      bend(g);g.computeBoundingBox();
      g.setIndex(solidFaces(g.attributes.position,b.index));
      const mesh=new T.Mesh(g,m);
      mesh.name='Intake '+b.level+' • '+m.name;
      mesh.matrixAutoUpdate=false;
      mesh.receiveShadow=!m.transparent;
      mesh.castShadow=false;
      const far=!b.level?new (n>65535?T.Uint32BufferAttribute:T.Uint16BufferAttribute)(solidFaces(g.attributes.position,b.low),1):null;
      this.parts.push({mesh,section:b.section,level:b.level,near:g.index,far,bounds:g.boundingBox});
      this.out.add(mesh);
    }
    this.bins.clear();
    return this;
  }
}
