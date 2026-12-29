import * as T from 'three';
import {R,X,Y,Z,toXYZ,toSHZ,groundQuat} from '../../../base/space.js';
import {finish as f} from './finishes.js';

// One small cut list for each active level of a survey feature. Separate
// the far work from the handful of metres that need local shadow detail.
const tilt=new T.Quaternion(),join=new T.Quaternion(),turn=new T.Quaternion();
const p=new T.Vector3(),point=new T.Vector3(),tint=new T.Color();
const axes=[X,Y,Z];

export class Course{
  constructor(survey,lod,seed){
    this.level=survey.height;this.lod=lod;
    this.phase=seed/255;
    this.pages=[[],[],[],[],[]];
    this.origin=new T.Vector3();
    this.q=new T.Quaternion();
    this.metal=lod>0?1:0;
  }
  pose(s,h,z,yaw){
    this.q.copy(groundQuat(s,tilt)).multiply(join.setFromAxisAngle(Y,yaw));
    toXYZ(s,h,z,this.origin);
  }
  terrain(x,z){
    point.set(x,0,z).applyQuaternion(this.q).add(this.origin);
    toSHZ(point,point);
    return this.level(point.x,point.z)-point.y;
  }
  record(page,kind,dye,x,y,z,w,h,d,offset=0,axis=0,angle=0,shade=1){
    const q=angle===0?this.q:turn.copy(this.q).multiply(join.setFromAxisAngle(axes[axis],angle));
    p.set(x,y,z).applyQuaternion(this.q).add(this.origin);
    if(typeof dye==='number')tint.setHex(dye);else tint.copy(dye);
    this.pages[page].push(p.x,p.y,p.z,kind,q.x,q.y,q.z,q.w,w,h,d,offset,
      tint.r*shade,tint.g*shade,tint.b*shade,this.phase);
  }
  box(kind,dye,x,y,z,w,h,d,offset=0,axis=0,angle=0,shade=1){
    this.record(this.metal,kind,dye,x,y,z,w,h,d,offset,axis,angle,shade);
  }
  rod(kind,dye,x,y,z,r,len,axis=0,angle=0,shade=1){
    this.record(2,kind,dye,x,y,z,r,len,r,0,axis,angle,shade);
  }
  // The cropped body is left behind when the individual leaves pass out
  // of angular resolution. Their frames have the same full dimensions.
  crown(dye,x,y,z,w,h,d,shade=1,run=x){
    this.record(this.lod>0?3:0,f.crown,dye,x,y,z,w,h,d,run,0,0,shade);
    if(this.lod===2){
      this.record(4,f.sprig,dye,x,y,z,w,h,d,0,0,0,shade);
      const a=this.pages[4];
      a[a.length-1]=Math.abs((this.phase+run*.754877666+y*.37915341+z*.43598795)%1);
    }
  }
  finish(){
    return this.pages.map(a=>a.length?new Float32Array(a):null);
  }
}

export const side=[-1,1];
export const stone=[0x998f7d,0x988477,0x8b8c79,0x78766b,0xa09789,0xb2a28b,0x866c5b,0x90826b];
export const cap=[0xb4a890,0xb6ac9f,0xaaa698,0x939083,0xbaafa3,0x9b9786,0xac9584,0x9f9588];
export const rail=[0x3f5152,0x53463b,0x3a4b44,0x583c2e,0x5a625e,0x444842,0x394342,0x60483b];
export const timber=[0x805138,0x87512f,0x806347,0x674732,0x927053,0x815c42,0x764a2c,0x6b4933];
export const foliage=[0x53602c,0x415423,0x58672e,0x485f2e,0x466333,0x647139,0x45532b,0x576831];
export const oxidised=[0x546462,0x73523c,0x46615a,0x744530,0x546463,0x63493b,0x48534e,0x6b5044];

export function envelope(grid,id,survey){
  const j=id*8,v=grid.fields;
  const s=v[j],z=v[j+1],c=v[j+2],si=v[j+3],kind=v[j+6];
  const h=survey.height(s,z),k=1-h/R;
  const along=kind<8?Math.hypot(c*k,si):1;
  const yaw=Math.atan2(si,kind<8?c*k:c);
  const left=grid.trim?.[2*id]??0,right=grid.trim?.[2*id+1]??0;
  return {
    s,z,h,c,si,k,along,yaw,width:2*v[j+4],depth:2*v[j+5],kind,code:v[j+7],
    colour:grid.tones[2*id],seed:grid.tones[2*id+1],left,right,
    radius:Math.hypot(v[j+4],v[j+5],2.2),p:toXYZ(s,h,z),plans:[]
  };
}

