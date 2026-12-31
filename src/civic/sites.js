import {Vector3,Quaternion} from 'three';
import {Y,R} from '../base/space.js';
import {Frame} from '../quay/works.js';

// Width, depth and height in metres. The local origin is the centre of the
// paved footprint. +Z faces out of a building, towards the pedestrian.
export const civicFootprints=Object.freeze({
  bicycle:[2,.82,1.18],
  rack:[2.58,2.08,1.18],
  cart:[.56,.48,1.14],
  fountain:[.82,.84,1.38],
  recycle:[1.62,.78,1.33],
  parcel:[1.84,.68,1.96],
  bench:[1.95,.74,.94],
  bollard:[.22,.22,.88],
  cafe:[2.08,1.1,.93]
});

// Seated contact point and local yaw, suitable for Frame.offset(...seat).
export const civicSeats=Object.freeze({
  bench:[[-.47,.45,-.012,0],[.47,.45,-.012,0]],
  cafe:[[-.707,.45,0,Math.PI*.5],[.707,.45,0,-Math.PI*.5]]
});

const unit=new Vector3(1,1,1),slope=new Vector3(),q=new Quaternion();

export const installation=new WeakMap();
export function civicFrame(site){
  // Raised decks may be several metres away from their pivot. Retain
  // their exact construction plane, including its tangent and roll.
  if(site.frame)return site.frame;
  const {s,z,yaw=0}=site;
  const {h=0,slopeX=0,slopeZ=0}=installation.get(site)??site;
  if(!slopeX&&!slopeZ)return new Frame(s,h,z,yaw);
  const f=new Frame(s,h,z);
  // s is arc at h=0. Convert derivatives to actual rise per metre before
  // orienting feet on that tangent, then rotate within the tilted plane.
  slope.set(-slopeX/(1-h/R),1,-slopeZ).normalize();
  f.q.multiply(q.setFromUnitVectors(Y,slope)).multiply(q.setFromAxisAngle(Y,yaw));
  f.mat.compose(f.p,f.q,unit);
  f.a=yaw;
  return f;
}

export function civicBarrier(barriers,site){
  if(!barriers||site.managed)return;
  const {kind,frame}=site;
  const p=frame?.intrinsic(0,0,0);
  const {s=p?.x,z=p?.z,h=p?.y??0,yaw=frame?.a??0}=site;
  const [w,d,height]=civicFootprints[kind];
  if(kind==='bollard')barriers.post(s,z,w*.5,h-.09,h+height);
  else return barriers.box(s,z,w,d,h-.09,h+height,yaw);
}
