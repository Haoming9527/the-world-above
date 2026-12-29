import * as T from 'three';
import {X,Y,Z,groundQuat} from '../../base/space.js';
import {fitMaterial,fitDepth} from './fitting-light.js';
import {dress} from './dress.js';

// Each workpiece is indexed by a pattern, a finish, a dimensioned frame and
// a distance class. Frames are composed in metres on the building's tangent
// plane and sent in camera-relative form to the rasterizer.
export const coats=Object.freeze({
  stone:0,zinc:1,copper:2,timber:3,render:4,clay:5,grille:6,paint:7,
  lamp:8,address:9,button:10,awning:11,store:12,bitumen:13,collector:14,
  leaf:15,glass:16,boarding:17,mesh:18,buzzer:19,post:20,slate:21,gate:22,warning:23,
  grip:24,flashing:25,gripRail:26
});
const axes=[X,Y,Z];
const spin=new T.Quaternion(),tilt=new T.Quaternion();
const front=new T.Quaternion(),body=new T.Quaternion();
const position=new T.Vector3(),local=new T.Vector3(),origin=new T.Vector3();
const color=new T.Color();
const fields=['iCentre','iRotate','iExtent','iFinish'];
const stride=4*fields.length;
const units=['box','round','triangle'];

// Triangle, box and tube have the same local extents, so their instance
// frames can be composed and sorted by exactly the same rule.
function pattern(type){
  let t;
  if(type==='box')t=new T.BoxGeometry(1,1,1);
  else if(type==='round')t=new T.CylinderGeometry(.5,.5,1,14,1);
  else{
    t=new T.BufferGeometry();
    t.setAttribute('position',new T.Float32BufferAttribute([-.5,-.5,0,.5,-.5,0,0,.5,0],3));
    t.setIndex([0,1,2]);t.computeVertexNormals();
  }
  const g=new T.InstancedBufferGeometry();
  g.setIndex(t.index);g.instanceCount=0;
  for(const key of ['position','normal'])g.setAttribute(key,t.attributes[key]);
  return g;
}

export function schedule(e,level){
  const pages=[[],[],[]];
  const {a}=e;
  groundQuat(a.x,body);
  body.multiply(spin.setFromAxisAngle(Y,a.yaw));
  let frontIndex=0;
  function align(side=0,x=0,y=0,z=0){
    frontIndex=side;
    front.copy(body).multiply(spin.setFromAxisAngle(Y,side*Math.PI*.5));
    origin.set(x,y,z).applyQuaternion(body).add(e.origin);
  }
  function item(index,kind,pigment,x,y,z,w,h,d,axis,angle,parameter){
    if(!(w>0&&h>0&&d>0))return;
    const q=angle===0?front:tilt.copy(front).multiply(spin.setFromAxisAngle(axes[axis],angle));
    position.set(x,y,z).applyQuaternion(front).add(origin);
    if(typeof pigment==='number')color.setHex(pigment);
    else if(pigment?.isColor)color.copy(pigment);else color.fromArray(pigment);
    pages[index].push(position.x,position.y,position.z,kind,
      q.x,q.y,q.z,q.w,w,h,d,parameter,color.r,color.g,color.b,a.seed);
  }
  // x,y,z are local centre. Optional rotations are about the indicated
  // local axis, so both the wall azimuth and the shell curvature survive.
  const box=(kind,t,x,y,z,w,h,d,axis=0,angle=0,parameter=0)=>
    item(0,kind,t,x,y,z,w,h,d,axis,angle,parameter);
  const rod=(kind,t,x,y,z,diameter,length,axis=0,angle=0,parameter=0)=>
    item(1,kind,t,x,y,z,diameter,length,diameter,axis,angle,parameter);
  const gable=(kind,t,x,y,z,w,h,parameter=0)=>item(2,kind,t,x,y,z,w,h,1.,0,0,parameter);
  align();
  dress({a,e,level,box,rod,gable,align,coat:coats});
  return pages.map(p=>new Float32Array(p));
}

// Conservative bounds for every 7.85 × 8 m chart bin. Re-evaluate
// scripts/estate/fitting-budget.mjs after changes to a fitting schedule.
export const limits=[[6016,2176,64],[7936,3456,112],[11264,5120,160],[17152,8192,256]];
export function fittings(group,uniforms,depot,packet,stats){
  const mat=fitMaterial(uniforms,depot),depth=fitDepth();
  const cap=limits[depot.compact?0:3];
  const parts=units.map((name,k)=>packet(group,'Fittings '+name,cap[k],pattern(name),mat,depth,fields));
  const records=stats.fittings={};
  function update(queue,quality,range,loc){
    const budget=limits[quality];
    for(let k=0;k<parts.length;k++){
      parts[k].n=0;parts[k].reserve(budget[k]);
    }
    let hits=0,missed=0;
    for(const e of queue){
      const {a}=e;
      const alt=loc.y-a.level;
      const y=Math.max(-alt,alt-a.h-a.rise-4,0);
      const dist=Math.sqrt(e.distance+y*y)/range;
      if(dist>1.05)continue;
      const layers=dist<.388?3:dist<.728?2:1;
      if(!e.made)e.made=[];
      for(let layer=0;layer<layers;layer++){
        const next=e.made[layer]??(e.made[layer]=schedule(e,layer));
        for(let k=0;k<parts.length;k++){
          const page=next[k];if(!page.length)continue;
          const p=parts[k],n=page.length/stride;
          if(p.n+n>budget[k]){missed+=n;continue}
          const data=p.mesh.geometry.getAttribute('iCentre').data;
          data.array.set(page,p.n*stride);
          p.n+=n;hits+=n;
        }
      }
    }
    for(const p of parts){p.flush();records[p.name]=p.n}
    records.count=hits;records.excess=missed;
  }
  return {update};
}

