import { BufferAttribute, BufferGeometry, Matrix4, Quaternion, Vector3 } from 'three';
import { Y } from '../base/space.js';

const up=new Vector3(),side=new Vector3(),axis=new Vector3();
const u=new Vector3(),v=new Vector3(),a=new Vector3(),b=new Vector3(),c=new Vector3();
const rot=new Quaternion(),unit=new Vector3(1,1,1);
const radial=new Matrix4();
const circles=[];
function circle(n){
  let values=circles[n];
  if(values)return values;
  values=circles[n]=new Float64Array((n+1)*3);
  for(let j=0;j<=n;j++){
    const angle=j*2*Math.PI/n;
    values[3*j]=Math.cos(angle);
    values[3*j+1]=Math.sin(angle);
    values[3*j+2]=angle;
  }
  return values;
}
const byte=x=>Math.min(255,Math.max(0,Math.round(255*x)));
const coating=(color,kind)=>[color>>16,(color>>8)&255,color&255,kind];
// A two-byte octahedral normal retains the front and back of a bracket.
// This local basis follows the railway, independently of the world normal.
function oct(dest,t,x,y,z){
  const d=.5/Math.max(1.e-8,Math.abs(x)+Math.abs(y)+Math.abs(z));
  dest[t]=byte(.5+(z<0?(x>=0?1:-1)*(.5-Math.abs(y)*d):x*d));
  dest[t+1]=byte(.5+(z<0?(y>=0?1:-1)*(.5-Math.abs(x)*d):y*d));
}

export const coat={
  // Metric materials. The fourth byte selects wear, reflectance and emission.
  stone:coating(0xc0bbae,1), pier:coating(0xc8c2b7,1), footing:coating(0x888376,1),
  soffit:coating(0xaaa393,2), fascia:coating(0xbab8ae,2), chalk:coating(0xe5e2d9,2),
  top:coating(0x827f76,3), tread:coating(0xa19e92,18), cradle:coating(0x746f65,4),
  wall:coating(0xadaea4,5), bore:coating(0xb5b6b1,6), joint:coating(0x423f37,12),
  polished:coating(0xcdd1ce,7), web:coating(0x674836,8), foot:coating(0x5a4233,8),
  track:coating(0x505553,9), seal:coating(0x2c3231,12), shoe:coating(0x514d42,10),
  iron:coating(0x655d50,10), zinc:coating(0x9c9e96,13), bright:coating(0xc8c9c1,13),
  green:coating(0x365457,11), weather:coating(0x465d5d,11), varnish:coating(0xb56737,11),
  stripe:coating(0xc8924a,11), cream:coating(0xe3dbbf,11), oxide:coating(0x994a36,11),
  bulb:coating(0xffe9be,14), dot:coating(0xffb945,15), jade:coating(0x61f1b3,16),
  print:coating(0xffffff,17), mine:coating(0x373f42,19), enamel:coating(0xe4e4d4,20),
  bronze:coating(0xab8054,22), warning:coating(0xf65139,23), strip:coating(0xfbe4b9,24),
  grate:coating(0x605b50,25), guard:coating(0xe9b459,26), rubber:coating(0x2c2924,27),
  tie:coating(0x999489,28), warmWhite:coating(0xf4f5e9,14), recess:coating(0x7b796f,3),
  shaft:coating(0x365457,29), girder:coating(0x365458,30)
};

export function stationFrame(course,d) {
  const f=course.line.matrix(d);
  f.d=d;
  f.bore=course.boreAt(course.line.route,d);
  return f;
}
export function straightFrame(x=0,y=0,z=0) {
  const f=new Matrix4().makeTranslation(x,y,z);
  f.d=0;f.bore=0;
  return f;
}
export function offsetFrame(f,x,y,z,yaw=0){
  const m=new Matrix4().makeRotationY(yaw).setPosition(x,y,z);
  m.premultiply(f);m.d=f.d+z;m.bore=f.bore;
  return m;
}
export function verticalFrame(f){
  const m=new Matrix4();
  a.setFromMatrixPosition(f);
  up.set(-a.x,2560-a.y,0).normalize();
  axis.setFromMatrixColumn(f,2);
  side.crossVectors(up,axis).normalize();
  axis.crossVectors(side,up);
  m.makeBasis(side,up,axis).setPosition(a);
  m.d=f.d;m.bore=f.bore;
  return m;
}

// Static surfaces and a short-lived store for each detailed section. Local
// coordinates in 'way' retain the engineering dimensions across LOD changes.
export class Stream {
  constructor(capacity=8192) {
    this.count=0;
    this.state=0;
    this.length=0;
    this.position=new Float32Array(capacity*3);
    this.normal=new Int16Array(capacity*3);
    this.way=new Float32Array(capacity*3);
    this.paint=new Uint8Array(capacity*4);
    this.access=new Uint8Array(capacity*4);
    this.index=new Uint32Array(capacity*3);
  }
  reset(){
    this.count=0;this.state=0;this.length=0;
    return this;
  }
  grow() {
    const grow=arr=>{
      const dst=new arr.constructor(arr.length*2);
      dst.set(arr);return dst;
    };
    this.position=grow(this.position);this.normal=grow(this.normal);
    this.way=grow(this.way);this.paint=grow(this.paint);
    this.access=grow(this.access);
  }
  face(i,j,k,l) {
    if(this.length+6>this.index.length) {
      const dst=new Uint32Array(this.index.length*2);
      dst.set(this.index);this.index=dst;
    }
    const t=this.length,idx=this.index;
    idx[t]=i;idx[t+1]=j;idx[t+2]=k;idx[t+3]=i;idx[t+4]=k;idx[t+5]=l;
    this.length=t+6;
  }
  triangle(i,j,k) {
    if(this.length+3>this.index.length) {
      const dst=new Uint32Array(this.index.length*2);
      dst.set(this.index);this.index=dst;
    }
    const t=this.length;
    this.index[t]=i;this.index[t+1]=j;this.index[t+2]=k;
    this.length=t+3;
  }
  vertex(f,x,y,z,nx,ny,nz,m,ao=1,s=x,t=y,d=f.d+z) {
    if(this.count===this.paint.length/4)this.grow();
    const i=this.count++,j=i*3,e=f.elements,p=this.position,n=this.normal;
    p[j]=e[0]*x+e[4]*y+e[8]*z+e[12];
    p[j+1]=e[1]*x+e[5]*y+e[9]*z+e[13];
    p[j+2]=e[2]*x+e[6]*y+e[10]*z+e[14];
    n[j]=Math.round((e[0]*nx+e[4]*ny+e[8]*nz)*32767);
    n[j+1]=Math.round((e[1]*nx+e[5]*ny+e[9]*nz)*32767);
    n[j+2]=Math.round((e[2]*nx+e[6]*ny+e[10]*nz)*32767);
    this.way[j]=s+(f.cx??0);this.way[j+1]=t;this.way[j+2]=d;
    this.paint[4*i]=m[0];this.paint[4*i+1]=m[1];this.paint[4*i+2]=m[2];this.paint[4*i+3]=m[3]+this.state*32;
    this.access[4*i]=byte(ao);
    this.access[4*i+1]=byte(f.bore);
    oct(this.access,4*i+2,nx,ny,nz);
    return i;
  }
  // The front faces of a section turn clockwise in local XY. Each vertex
  // stores the material of the edge following it. Null breaks the strip.
  sweep(frames,profile,mat=null,mirror=1,x=0,y=0) {
    for(let j=1;j<profile.length;j++) {
      const start=profile[j-1],end=profile[j];
      const m=start[2]===null?null:start[2]||mat;
      if(!m)continue;
      // Share smooth edges across each continuous strip. The flange, web
      // and clip seats still retain separate boundaries and hard normals.
      if(start[4]!==undefined&&end[4]!==undefined){
        let last=j;
        while(last<profile.length-1&&profile[last][2]===m&&profile[last+1][4]!==undefined)last++;
        if(last>j) {
          const width=last-j+2;
          for(let k=0;k<frames.length;k++){
            const f=frames[k];
            for(let t=j-1;t<=last;t++){
              const q=profile[t];
              const i=this.vertex(f,x+mirror*q[0],y+q[1],0,mirror*q[4],q[5],0,m,q[3]);
              if(k&&t>=j){
                if(mirror===1)this.face(i-width-1,i-1,i,i-width);
                else this.face(i-width,i,i-1,i-width-1);
              }
            }
          }
          j=last;
          continue;
        }
      }
      const dx=end[0]-start[0],dy=end[1]-start[1],l=Math.hypot(dx,dy);
      if(l<1e-7)continue;
      const nx=-dy/l,ny=dx/l;
      const ax=(start[4]??nx)*mirror,ay=start[5]??ny,bx=(end[4]??nx)*mirror,by=end[5]??ny;
      const x0=x+mirror*start[0],x1=x+mirror*end[0],y0=y+start[1],y1=y+end[1];
      for(let k=0;k<frames.length;k++) {
        const f=frames[k];
        const i=this.vertex(f,x0,y0,0,ax,ay,0,m,start[3]);
        this.vertex(f,x1,y1,0,bx,by,0,m,end[3]);
        if(k){
          if(mirror===1)this.face(i-2,i,i+1,i-1);
          else this.face(i-1,i+1,i,i-2);
        }
      }
    }
  }
  // A changing cross section. The caller supplies edge endpoints per
  // station, including any per-vertex ambient access and smoothed normals.
  taper(frames,rows,mirror=1) {
    for(let j=0;j<rows[0].length-1;j++) {
      const mat=rows[0][j][2];
      if(!mat)continue;
      for(let k=0;k<frames.length;k++) {
        const f=frames[k],p=rows[k][j],q=rows[k][j+1];
        const nx=p[1]-q[1],ny=q[0]-p[0];
        const l=k===0?k:k-1,t=k+1===rows.length?k:k+1;
        const delta=rows[t][j][1]-rows[l][j][1];
        const nz=-ny*delta/Math.max(1.e-6,frames[t].d-frames[l].d);
        const r=1/Math.max(.00001,Math.hypot(nx,ny,nz));
        const i=this.vertex(f,mirror*p[0],p[1],0,mirror*(p[4]??nx*r),p[5]??ny*r,nz*r,mat,p[3]);
        this.vertex(f,mirror*q[0],q[1],0,mirror*(q[4]??nx*r),q[5]??ny*r,nz*r,mat,q[3]);
        if(k) {
          if(mirror===1)this.face(i-2,i,i+1,i-1);
          else this.face(i-1,i+1,i,i-2);
        }
      }
    }
  }
  quad(f,m,o,r,s,ao=1,uv=null){
    a.fromArray(o);b.fromArray(r);c.fromArray(s);
    u.crossVectors(b,c).normalize();
    const n=this.count;
    for(let j=0;j<4;j++) {
      const h=(j===1||j===2)?1:0,w=j>1?1:0;
      v.copy(a).addScaledVector(b,h).addScaledVector(c,w);
      this.vertex(f,v.x,v.y,v.z,u.x,u.y,u.z,m,ao,uv?uv[0]+uv[2]*h:v.x,uv?uv[1]+uv[3]*w:v.y);
    }
    this.face(n,n+1,n+2,n+3);
  }
  panel(f,m,ao,nx,ny,nz,x,y,z,ax,ay,az,bx,by,bz) {
    const i=this.vertex(f,x,y,z,nx,ny,nz,m,ao);
    this.vertex(f,x+ax,y+ay,z+az,nx,ny,nz,m,ao);
    this.vertex(f,x+ax+bx,y+ay+by,z+az+bz,nx,ny,nz,m,ao);
    this.vertex(f,x+bx,y+by,z+bz,nx,ny,nz,m,ao);
    this.face(i,i+1,i+2,i+3);
  }
  box(f,m,x,y,z,w,h,d,ao=1,open=0) {
    const x0=x-w*.5,y0=y-h*.5,z0=z-d*.5,x1=x+w*.5,y1=y+h*.5,z1=z+d*.5;
    if(!(open&1))this.panel(f,m,ao,0,1,0,x0,y1,z1,w,0,0,0,0,-d);
    if(!(open&2))this.panel(f,m,ao*.75,0,-1,0,x0,y0,z0,w,0,0,0,0,d);
    if(!(open&4))this.panel(f,m,ao*.92,1,0,0,x1,y0,z1,0,0,-d,0,h,0);
    if(!(open&8))this.panel(f,m,ao*.92,-1,0,0,x0,y0,z0,0,0,d,0,h,0);
    if(!(open&16))this.panel(f,m,ao*.91,0,0,1,x0,y0,z1,w,0,0,0,h,0);
    if(!(open&32))this.panel(f,m,ao*.91,0,0,-1,x1,y0,z0,-w,0,0,0,h,0);
  }
  // Chamfered pier or tube. Each ring supplies y, half-width, half-depth,
  // centre x and z, and optional access. Share azimuths along the taper.
  rings(f,m,rings,round=0,chamfer=.12,seal=0,curve=false) {
    const n=round||8,samples=round?circle(round):null;
    for(let j=0;j<n;j++) {
      const edge=(k,ring)=>{
        const [,w,d,x=0,z=0]=ring;
        if(round)return [x+w*samples[3*k],z+d*samples[3*k+1]];
        const rim=Math.min(w*.48,d*.48,chamfer);
        const i=k%8;
        return [x+(i<2||i>5?1:-1)*(i===0||i===3||i===4||i===7?w:w-rim),
          z+(i<4?1:-1)*(i===0||i===3||i===4||i===7?d-rim:d)];
      };
      for(let k=1;k<rings.length;k++) {
        const a0=rings[k-1],a1=rings[k];
        const [x0,z0]=edge(j,a0),[x1,z1]=edge(j+1,a0),[x2,z2]=edge(j+1,a1),[x3,z3]=edge(j,a1);
        const nx=z1-z0,nz=x0-x1;
        const dy=a1[0]-a0[0];
        const ny=dy===0?0:-(nx*(x3-x0)+nz*(z3-z0))/dy;
        const r=1/Math.max(1e-8,Math.hypot(nx,ny,nz)),v=ny*r;
        const push=(sx,sz,ar,i,row)=>{
          if(round<=6){
            this.vertex(f,sx,ar[0],sz,nx*r,v,nz*r,m,ar[5]);
            return;
          }
          // P(theta,y) = (cx + rx cos(theta), y, cz + rz sin(theta)).
          // Use both ellipse radii and the changing axis position in dP/dy.
          // At a rolled shoulder share the tangent across adjacent sweeps.
          const t=3*(j+i),cs=samples[t],sn=samples[t+1];
          const lo=curve?rings[Math.max(0,row-1)]:a0;
          const hi=curve?rings[Math.min(rings.length-1,row+1)]:a1;
          const dx=(hi[3]??0)-(lo[3]??0)+(hi[1]-lo[1])*cs;
          const dz=(hi[4]??0)-(lo[4]??0)+(hi[2]-lo[2])*sn;
          const ax=ar[2]*cs,az=ar[1]*sn,ay=-(ax*dx+az*dz)/(hi[0]-lo[0]);
          const norm=1/Math.sqrt(ax*ax+ay*ay+az*az);
          this.vertex(f,sx,ar[0],sz,ax*norm,ay*norm,az*norm,
            m,ar[5],samples[t+2]*ar[1],ar[0]);
        };
        const i=this.count;
        push(x0,z0,a0,0,k-1);push(x3,z3,a1,0,k);push(x2,z2,a1,1,k);push(x1,z1,a0,1,k-1);
        this.face(i,i+1,i+2,i+3);
      }
      if(seal)for(const dir of [-1,1]){
        if(!(seal&(dir>0?1:2)))continue;
        const end=dir>0?rings.at(-1):rings[0];
        const [x0,z0]=edge(j,end),[x1,z1]=edge(j+1,end);
        const cap=(x,z)=>this.vertex(f,x,end[0],z,0,dir,0,m,end[5],x,z);
        const i=cap(end[3]||0,end[4]||0);
        cap(x0,z0);cap(x1,z1);
        if(dir>0)this.triangle(i,i+2,i+1);else this.triangle(i,i+1,i+2);
      }
    }
  }
  rod(f,m,from,to,r,n=8) {
    a.fromArray(from);b.fromArray(to);
    const len=u.subVectors(b,a).length();
    if(len<.0001)return;
    rot.setFromUnitVectors(Y,u.multiplyScalar(1/len));
    radial.compose(a,rot,unit).premultiply(f);
    radial.d=f.d+(from[2]+to[2])*.5;radial.bore=f.bore;
    const begin=this.count;
    const samples=circle(n);
    for(let j=0;j<=n;j++) {
      const c=samples[3*j],s=samples[3*j+1],uv=samples[3*j+2]*r;
      const i=this.vertex(radial,c*r,0,s*r,c,0,s,m,1,uv,0);
      this.vertex(radial,c*r,len,s*r,c,0,s,m,1,uv,len);
      if(j)this.face(i-2,i-1,i+1,i);
    }
    // An oriented pipe's cylindrical UVs are not an engineering position.
    // Preserve the true cross section for the tunnel lamp calculation.
    if(f.bore>0){
      const e=f.elements;
      for(let i=begin;i<this.count;i++){
        const t=3*i,v=4*i;
        for(let j=0;j<3;j++){
          const k=j*4;
          const x=this.position[t]-e[12],y=this.position[t+1]-e[13],z=this.position[t+2]-e[14];
          this.way[t+j]=x*e[k]+y*e[k+1]+z*e[k+2]+(j===2?f.d:0);
        }
        const nx=this.normal[t],ny=this.normal[t+1],nz=this.normal[t+2];
        oct(this.access,v+2,nx*e[0]+ny*e[1]+nz*e[2],nx*e[4]+ny*e[5]+nz*e[6],nx*e[8]+ny*e[9]+nz*e[10]);
      }
    }
  }
  geometry(label,bound=null) {
    const g=new BufferGeometry();g.name=label;
    const attr=(name,array,n,norm=false)=>{
      g.setAttribute(name,new BufferAttribute(array.slice(0,this.count*n),n,norm));
    };
    attr('position',this.position,3);attr('normal',this.normal,3,true);attr('way',this.way,3);
    attr('surface',this.paint,4,true);attr('access',this.access,4,true);
    const Index=this.count<65536?Uint16Array:Uint32Array;
    g.setIndex(new BufferAttribute(new Index(this.index.subarray(0,this.length)),1));
    if(bound)g.boundingSphere=bound.clone();
    else {g.computeBoundingBox();g.computeBoundingSphere();}
    return g;
  }
}

export function section(x,y,w,h,m,ao=1,closed=true){
  return [[x,y,m,ao],[x+w,y,m,ao],[x+w,y-h,closed?m:null,ao*.85],
    [x,y-h,m,ao*.85],[x,y]];
}
