// Inspect the gardener at the East gate, including her optional tools,
// the fingertips while open, and the clearance to the swept hat brim.
import * as T from 'three';
import {readFile} from 'node:fs/promises';
import {strict as assert} from 'node:assert';
import {decodeResidents} from '../../src/residents/load.js';
import {rng,smooth} from '../../src/base/space.js';

const data=await decodeResidents(await readFile(process.argv[2]||'public/residents/quay.bin'));
const actor=data.models[63%data.models.length];
const {position,finish,ids,blend,lids}=actor.attributes;
const ix=actor.indices[0].array;
const kind=i=>finish.getX(i)%16;
const code=i=>Math.floor(finish.getX(i)/16);
const at=i=>new T.Vector3().fromBufferAttribute(position,i);
const hat=i=>kind(i)===11&&code(i)===5&&ids.getX(i)===5;
const pencil=i=>kind(i)===11&&code(i)===5&&ids.getX(i)!==5;
const cloth=i=>kind(i)===6&&code(i)===5;
const right=i=>kind(i)===0&&ids.getX(i)===17&&blend.getX(i)>.95;
const all=Array.from({length:actor.count},(_,i)=>i);
function triangles(test){
  const out=[];
  for(let j=0;j<ix.length;j+=3){
    if(!test(ix[j]))continue;
    const t=new T.Triangle(at(ix[j]),at(ix[j+1]),at(ix[j+2]));
    if(t.getArea()>1.e-11)out.push(t);
  }
  assert(out.length>0);
  return out;
}
const mm=d=>Number((1000*d).toFixed(2));
const crown=triangles(hat),fibre=all.filter(i=>kind(i)===2);
const point=new T.Vector3();
let nearest=1;
for(const i of fibre){
  const p=at(i);
  if(p.y<actor.joints[5][1]+.048)continue;
  for(const t of crown){
    nearest=Math.min(nearest,t.closestPointToPoint(p,point).distanceToSquared(p));
  }
}
function depths(tris,x,y){
  const ray=new T.Ray(new T.Vector3(x,y,.902),new T.Vector3(0,0,-1));
  const list=[];
  for(const t of tris){
    if(ray.intersectTriangle(t.a,t.b,t.c,false,point))list.push(point.z);
  }
  return list.sort((a,b)=>a-b);
}
const pouch=triangles(cloth),marker=triangles(pencil);
const top=all.filter(pencil).map(at).sort((a,b)=>a.y-b.y);
let overlap=-1,bearing=1,supported=0;
for(let j=1;j<=39;j++){
  const v=top[0].clone().lerp(top.at(-1),j/100);
  const z=depths(pouch,v.x,v.y);
  const p=depths(marker,v.x,v.y);
  if(!p.length||z.length<2)continue;
  supported++;
  overlap=Math.max(overlap,z[0]-p[0],p.at(-1)-z.at(-1));
  bearing=Math.min(bearing,p[0]-z[0],z.at(-1)-p.at(-1));
}
console.log('Hat to hair',mm(Math.sqrt(nearest)),'mm, pencil clearances',mm(overlap),mm(bearing));
const [start,count]=actor.cues.hello;
const bodyWidth=rng(63*15485863+1831)(.96,1.04);
const bytes=data.bones*8+8;
const pos=new T.Vector3(),turn=new T.Quaternion(),dual=new T.Quaternion();
const rot=new Float64Array(8),pose=new Float64Array(bytes);
function move(v,q){
  turn.fromArray(q);
  const d=turn.lengthSq();
  dual.fromArray(q,4).multiply(turn.clone().conjugate());
  v.applyQuaternion(turn.normalize());
  v.x=bodyWidth*(v.x+2.*dual.x/d);
  v.y+=2.*dual.y/d;v.z+=2.*dual.z/d;
  return v;
}
function current(i,open){
  pos.fromBufferAttribute(position,i);
  if(code(i)===12){
    const t=4*open/data.lids;
    pos.x+=lids.getX(i)*t;pos.y+=lids.getY(i)*t;pos.z+=lids.getZ(i)*t;
  }
  rot.fill(0);
  for(let j=0;j<4;j++){
    const w=blend.getComponent(i,j),k=8*ids.getComponent(i,j);
    if(!w)continue;
    for(let h=0;h<8;h++)rot[h]+=w*pose[k+h];
  }
  return move(pos,rot);
}
// Compare the two outer envelopes across a ring of rays through the
// doubled hem. Check the quantized and skinned mesh under full flexion.
function armFaces(style){
  const out=[];
  for(let j=0;j<ix.length;j+=3){
    const k=ix[j];
    if(kind(k)!==style||ids.getX(k)!==15)continue;
    out.push([ix[j],ix[j+1],ix[j+2]]);
  }
  return out;
}
const binding=armFaces(3),arm=armFaces(0);
let minimumGap=1,hemSamples=0;
function cuff(shoulder,elbow){
  const axis=elbow.sub(shoulder).normalize();
  const ray=new T.Ray(),hit=new T.Vector3();
  const side=new T.Vector3(0,0,1).cross(axis).normalize();
  const points=new Map();
  function place(i){
    if(!points.has(i))points.set(i,current(i,0).clone());
    return points.get(i);
  }
  const faces=arr=>arr.map(tri=>tri.map(place)).map(tri=>{
    const heights=tri.map(p=>p.clone().sub(shoulder).dot(axis));
    return {tri,min:Math.min(...heights),max:Math.max(...heights)};
  });
  const facesA=faces(arm),facesB=faces(binding);
  function radius(faces){
    let max=0;
    for(const {tri:[a,b,c]} of faces){
      if(!ray.intersectTriangle(a,b,c,false,hit))continue;
      const r=hit.distanceTo(ray.origin);
      if(r<.079)max=Math.max(r,max);
    }
    return max;
  }
  for(let j=0;j<9;j++){
    const at=.146+.002*j;
    ray.origin.copy(shoulder).addScaledVector(axis,at);
    const clip=({min,max})=>min<=at&&at<=max;
    const skin=facesA.filter(clip),shirt=facesB.filter(clip);
    for(let k=0;k<72;k++){
      ray.direction.copy(side).applyAxisAngle(axis,k*Math.PI/36);
      const a=radius(skin),b=radius(shirt);
      if(a>0&&b>0){
        hemSamples++;
        minimumGap=Math.min(minimumGap,b-a);
      }
    }
  }
}
let reach=-1,elbow=0,rootShift=0,opening=0,closest=10;
const torso=new T.Box3(),atRest=[];
const active=all.filter(right);
assert(active.length>330);
const shaped=active.filter(i=>code(i)===12&&blend.getX(i)===1);
const rigid=active.filter(i=>blend.getX(i)===1);
const mean=shaped.reduce((sum,i)=>sum+ids.getW(i),0)/(255*shaped.length);
console.log('Open palm shading',shaped.length,'of',rigid.length,'mean visibility',mean.toFixed(3));
assert.equal(shaped.length,rigid.length,'Open-hand shading must extend over the metacarpals');
assert.ok(shaped.length>520&&mean>.72);
for(const i of shaped){
  assert(ids.getY(i)<=254&&ids.getZ(i)<=254&&ids.getW(i)>=60);
}
for(let frame=0;frame<4*count;frame++){
  const n=Math.floor(frame/4),x=frame%4/4,t=frame/(4*count);
  const from=(start+n)*bytes,to=(start+(n+1)%count)*bytes;
  for(let k=0;k<bytes;k++)pose[k]=(1.-x)*actor.motion[from+k]+x*actor.motion[to+k];
  const open=smooth(.113,.291,t)*(1.-smooth(.668,.905,t));
  const joint=i=>move(new T.Vector3(...actor.joints[i]),pose.subarray(8*i,8*i+8));
  if(frame%12===0)cuff(joint(15),joint(16));
  const elbowAngle=joint(16).sub(joint(15)).angleTo(joint(17).sub(joint(16)));
  elbow=Math.max(elbow,elbowAngle*180/Math.PI);
  for(const k of [12,20]){
    const p=joint(k);
    atRest[k]??=p;
    rootShift=Math.max(rootShift,p.distanceTo(atRest[k]));
  }
  const base=joint(17),head=joint(5);
  for(const i of active){
    const pt=current(i,open);
    reach=Math.max(reach,pt.y);
    closest=Math.min(closest,pt.distanceTo(head));
    if(open>.9)opening=Math.max(opening,base.distanceTo(pt));
  }
  if(frame%4===0)for(const i of all)torso.expandByPoint(current(i,open));
}
console.log('Bounds mm',torso.min.toArray().map(mm),torso.max.toArray().map(mm));
console.log('Peak fingertip',mm(reach),'elbow',elbow.toFixed(1),'ankle drift',mm(rootShift),
  'hand length',mm(opening),'head clearance',mm(closest));
console.log('Cuff ray pairs',hemSamples,'least radial clearance',mm(minimumGap),'mm');
assert(hemSamples>4500&&minimumGap>.00014,'Cuff must cover the arm throughout the gesture');
assert(nearest<.00045**2,'Hat support');
assert(supported>25&&overlap<.0007,'Pencil must stay inside the pocket');
assert(rootShift<.0006&&elbow<129&&elbow>83);
assert(reach>1.53&&reach<1.72&&opening>.156&&opening<.207&&closest>.22);
assert(torso.min.x>-.57&&torso.max.x<.57&&torso.max.y<1.82&&torso.min.y>-.0004);
assert(torso.min.z>-.27&&torso.max.z<.58);

