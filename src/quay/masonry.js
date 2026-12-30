import * as T from 'three';
import {rng} from '../base/space.js';
import {works} from './works.js';

// Construct segmental arches from the spring points and the crown of
// the requested clear opening. The outer brick ring, wedge stones,
// recessed metal sash and glass all use this same controlling circle.
const world=new T.Vector3(),A=new T.Vector3(),B=new T.Vector3(),flat=new T.Vector3();
const tint=new T.Color();
const cutMark=.00261;

export function cutStone(app,kit,seed=76323){
  const rand=rng(seed),m=app.quay.m;
  const groups=new Map(),ready=[];
  function stream(mat,level){
    const key=mat.id*10+level;
    if(!groups.has(key))groups.set(key,{mat,level,p:[],n:[],u:[],c:[],t:[]});
    return groups.get(key);
  }
  // Faces in winding order, outward side first. Texture coordinates are
  // in metres so the mortar courses join across cut pieces.
  function face(mat,points,uv,tone=1,level=1){
    const {p,n,u,c,t}=stream(mat,level);
    const start=p.length/3;
    A.fromArray(points[1]);B.fromArray(points[2]);world.fromArray(points[0]);
    flat.crossVectors(A.sub(world),B.sub(world)).normalize();
    if(flat.lengthSq()<.5)return;
    flat.applyQuaternion(kit.frame.q);
    tint.setScalar(tone);
    for(let i=0;i<points.length;i++){
      world.fromArray(points[i]).applyMatrix4(kit.frame.mat);
      p.push(world.x,world.y,world.z);
      n.push(flat.x,flat.y,flat.z);
      u.push(uv[i][0],uv[i][1]);c.push(tint.r,tint.g,tint.b);
    }
    for(let i=2;i<points.length;i++)t.push(start,start+i-1,start+i);
  }
  // Local X spans the opening. +Z faces the street, Y=0 is the spring.
  function arch(frame,{span,rise,head,faceZ=0,depth=.292,cap=.218,segments=31,
      wall=m.brick,key=m.limestone,trim=m.limestone,tone=.86,uv=[0,0]}){
    const previous=kit.frame;
    kit.set(frame);
    const d=span*.5,R=(d*d+rise*rise)/(2*rise),phi=Math.asin(d/R),C=rise-R;
    if(!(d>=rise&&head>rise+cap&&rise>.042))throw Error('Invalid arched opening');
    // At the impost both stones can overhang the spring point by cap.
    const node=(a,r,z)=>[Math.sin(a)*r,C+Math.cos(a)*r,z];
    const r1=R+cap;
    const slice=2*phi/segments;
    const point=(i,r,z)=>node(i*slice-phi,r,z);
    const bevel=.009;
    const map=(s,t)=>[s+uv[0],t+uv[1]];
    const planar=p=>map(p[0],p[1]);
    const ring=(a,b,r,r2,z,z1,topMat,front,faces,intensity,du,v,lev)=>{
      const a0=node(a,r,z),b0=node(b,r,z),a1=node(a,r2,z),b1=node(b,r2,z);
      const at=node(a,r,z1),bt=node(b,r,z1),ta=node(a,r2,z1),tb=node(b,r2,z1);
      const w=(b-a)*r,h=r2-r;
      const uv0=[[du,v],[du+w,v],[du+w,v+h],[du,v+h]];
      if(front)face(front,[a0,b0,b1,a1],uv0,intensity,lev);
      const l=z-z1;
      if(topMat)face(topMat,[a0,at,bt,b0],[[du,v],[du,v-l],[du+w,v-l],[du+w,v]],intensity*.86,lev);
      if(faces){
        face(front,[a1,b1,tb,ta],[[du,v+h],[du+w,v+h],[du+w,v+h+l],[du,v+h+l]],intensity*.83,lev);
        face(front,[a0,a1,ta,at],[[du,v],[du,v+h],[du-l,v+h],[du-l,v]],intensity*.68,lev);
        face(front,[b0,bt,tb,b1],[[du+w,v],[du+w+l,v],[du+w+l,v+h],[du+w,v+h]],intensity*.72,lev);
      }
    };
    for(let i=0;i<segments;i++){
      const a=point(i,R,faceZ),b=point(i+1,R,faceZ);
      const p=[a,b,[b[0],head,faceZ],[a[0],head,faceZ]];
      face(wall,p,p.map(planar),tone);
      const a0=slice*i-phi,b0=a0+slice;
      const main=i===Math.floor(segments/2);
      const rel=main?.063:rand(.018,.034);
      const c=cap+(main?.061:rand(-.006,.005));
      const phi0=cutMark/R;
      ring(a0,b0,R,R+.007,faceZ-.0001,faceZ-depth,m.brick,null,false,.633,i*slice*R,0,1);
      // Radial cuts stop short of the dark mortar ring.
      const cut=main?key:trim;
      const tint=main?.934:rand(.607,.91);
      ring(a0+phi0,b0-phi0,R-bevel,R+c,faceZ+rel,faceZ-.016,cut,cut,true,tint,rand(0,2),rand(0,2),2);
      // Rolled dark steel angle all the way round the inner edge.
      ring(a0,b0,R-.063,R-.003,faceZ-depth+.064,faceZ-depth-.012,
        m.powder,m.powder,false,.79,0,0,2);
    }
    for(const sign of [-1,1]){
      // A springer joins the skewback to its bed joint.
      const e=d+cap*.98;
      kit.box(key,sign*(d+.5*(e-d)),.023,faceZ-.068,e-d+.027,.155,.25,{level:2,tone:.87});
    }
    kit.set(previous);
    return {R,phi,span,rise,soffit:x=>C+Math.sqrt(Math.max(0,R*R-x*x))};
  }

  function commit(){
    for(const b of groups.values()){
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(b.p,3));
      g.setAttribute('normal',new T.Float32BufferAttribute(b.n,3));
      g.setAttribute('uv',new T.Float32BufferAttribute(b.u,2));
      g.setAttribute('color',new T.Float32BufferAttribute(b.c,3));
      g.setIndex(b.t);g.computeBoundingBox();g.computeBoundingSphere();
      const mat=b.mat.clone();mat.vertexColors=true;
      const mesh=new T.Mesh(g,mat);mesh.castShadow=mesh.receiveShadow=true;
      mesh.name='Voussoirs • '+b.mat.name;mesh.matrixAutoUpdate=false;
      kit.group.add(mesh);ready.push({mesh,level:b.level});
      if(b.level<2)app.shadows.add(mesh);
    }
    groups.clear();
  }
  function update(camera,continuous){
    const d=[63,96,171,278][app.settings.tier];
    for(const {mesh,level} of ready){
      const along=mesh.geometry.boundingBox.distanceToPoint(camera.position);
      mesh.visible=level===2?along<d:(continuous??along<d*6.25);
      mesh.castShadow=along<43;
    }
  }
  return {face,arch,commit,update};
}
