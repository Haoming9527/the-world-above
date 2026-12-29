import * as T from 'three';
import {acceleratedRaycast,computeBoundsTree} from 'three-mesh-bvh';
import assert from 'node:assert/strict';
import {mix,toXYZ,toSHZ,upAt} from '../../src/base/space.js';
import {S,H,Z,X0,X1,Z0,Z1,grade,rho,wet,water,here} from '../../src/lido/site.js';
import {stream,pressure,reach} from '../../src/lido/hydraulics.js';
import {front,cells,changing} from '../../src/lido/cabana.js';
import {east} from '../../src/lido/gallery.js';
import {localWorld} from '../../src/controls/walk.js';
import {assemble} from './fixture.mjs';
import {walk,trips} from './walk.js';
const {app,kit}=assemble();
app.world=Object.assign(localWorld({height:()=>0}),{places:[app.ward.access]});
app.ward.access.rect(65,115,1.1,6.9,.08,'West approach');
app.ward.access.rect(141,145,34,78,.08,'South approach');

const a=new T.Vector3(),b=new T.Vector3(),n=new T.Vector3(),tmp=new T.Vector3();
const seated=[],issues=[];
for(const {frame,pose,collide,seated:seat} of kit.visitors){
  const p=frame.intrinsic(...pose.slice(0,3)).clone();
  if(collide){
    const drift=app.barriers.resolve(p.clone()).distanceTo(p);
    if(drift>.002)issues.push({type:'person',p:p.toArray(),drift});
    app.barriers.post(p.x,p.z,.249,p.y-.031,p.y+1.88);
  }else if(seat)seated.push(p);
}
const walked=walk(app);
console.log('Walks',walked);
issues.push(...walked.errors);
let maxTilt=0,maxDepth=0,nWet=0;
for(let ix=0;ix<193;ix++)for(let iz=0;iz<193;iz++){
  const x=mix(X0,X1,ix/192),z=mix(Z0,Z1,iz/192);
  const y=grade(x,z);
  const result=app.ward.access.floor(S+x,Z+z,H+y);
  const distance=water-y;
  if(rho(x,z)<wet){
    nWet++;
    assert.ok(result);
    assert.equal(result.surface,'wade');
    assert.ok(distance>0&&Math.abs(result.h-H-y)<1e-9);
    maxDepth=Math.max(maxDepth,distance);
  }
  maxTilt=Math.max(maxTilt,Math.hypot(grade(x+.001,z)-y,grade(x,z+.001)-y)*1000);
}
assert.ok(Math.abs(maxDepth-.184)<1e-8);
assert.ok(maxTilt<.062);
const all=[];
let far=0,close=0,nearDraws=0,farDraws=0,vertices=0;
const extents=new T.Box3();
for(const {mesh,near,far:coarse} of kit.parts){
  const g=mesh.geometry;
  const {position:p,normal}=g.attributes;
  vertices+=p.count;
  for(const entry of Object.values(g.attributes)){
    assert.ok(entry.array.every(Number.isFinite),mesh.name);
    assert.equal(entry.count,p.count);
  }
  for(let i=0;i<normal.count;i++){
    n.fromBufferAttribute(normal,i);
    if(n.lengthSq()<.99||n.lengthSq()>1.01)throw Error('Invalid normal '+mesh.name+' '+i);
    const q=toSHZ(a.fromBufferAttribute(p,i));
    extents.expandByPoint(q);
    if(q.x<114.999||q.x>169.001||q.z< -26.001||q.z>34.001||q.y>=14){
      issues.push({type:'envelope',mesh:mesh.name,q:q.toArray()});break;
    }
  }
  const geometry=mesh.geometry;
  if(!mesh.material.transparent&&!mesh.material.userData.lidoLeaf&&mesh.material.side!==T.DoubleSide){
    let wrong=0,pos;
    const idx=geometry.index.array;
    for(let i=0;i<idx.length;i+=3){
      a.fromBufferAttribute(p,idx[i]);b.fromBufferAttribute(p,idx[i+1]);tmp.fromBufferAttribute(p,idx[i+2]);
      n.fromBufferAttribute(normal,idx[i]);
      if(b.sub(a).cross(tmp.sub(a)).normalize().dot(n)<-.5){wrong++;pos??=toSHZ(a.clone()).toArray()}
    }
    if(wrong)issues.push({type:'normal',name:mesh.name,wrong,pos});
  }
  close+=near.count/3;nearDraws++;
  if(coarse){far+=coarse.count/3;farDraws++}
  if(!mesh.material.transparent){
    mesh.raycast=acceleratedRaycast;
    g.boundsTree=computeBoundsTree.call(g);
    mesh.material.side=T.DoubleSide;
    mesh.updateMatrixWorld(true);
    all.push(mesh);
  }
}
const ray=new T.Raycaster();ray.firstHitOnly=true;
function first(x,h,z,sign,max){
  ray.set(toXYZ(S+x,h,Z+z,a),upAt(S+x,n).multiplyScalar(sign));ray.far=max;
  return ray.intersectObjects(all,false)[0];
}
let rays=0,minClear=4,maxError=0;
for(const [id,route] of Object.entries(trips)){
  for(let i=1;i<route.length;i++){
    const [ax,az]=route[i-1],[bx,bz]=route[i];
    const m=Math.ceil(Math.hypot(ax-bx,az-bz)/.093);
    for(let j=0;j<=m;j++){
      const x=mix(ax,bx,j/m),z=mix(az,bz,j/m);
      if(x< -28||x>26||Math.abs(z)>30)continue;
      const y=app.world.surface(S+x,Z+z,.4);
      const hit=first(x,y+1.62,z,-1,1.813);
      const error=hit?Math.abs(1.62-hit.distance):9;
      if(error>.022&&issues.filter(e=>e.type==='support'&&e.id===id).length<2){
        issues.push({type:'support',id,x,z,y,error,name:hit?.object.name});
      }
      maxError=Math.max(maxError,error);
      const top=first(x,y+.086,z,1,4);
      if(top){
        const clearance=top.distance+.086;
        minClear=Math.min(minClear,clearance);
        if(clearance<1.965&&issues.filter(e=>e.type==='clearance'&&e.id===id).length<2)
          issues.push({type:'clearance',id,x,z,clearance,name:top.object.name});
      }
      rays++;
    }
  }
}
for(const pose of seated){
  const chair=first(pose.x-S,pose.y+.257,pose.z-Z,-1,.596);
  if(!chair||Math.abs(chair.distance-.257)>.02)
    issues.push({type:'seating',pose:pose.toArray(),distance:chair?.distance});
}

// Sweep every solid junction above the lantern glazing from the inside.
// Front faces only so a reversed soffit or a hairline leak fails this test.
const mid=(east[0]+east[1])/2,view=here(mid,6.281,0);
let missedCeiling=0,ceilingSamples=0;
for(const mesh of all)mesh.material.side=T.FrontSide;
ray.near=.09;
for(let i=0;i<8;i++){
  const c=Math.cos(i*Math.PI/4),s=Math.sin(i*Math.PI/4);
  for(const u of [-.937,-.518,.138,.656,.944])for(let j=0;j<=165;j++){
    const dst=here(mid+u*c+2.365*s,7.209+.002*j,2.365*c-u*s);
    const len=dst.distanceTo(view);
    ray.set(view,dst.sub(view).normalize());ray.far=len+.039;
    if(!ray.intersectObjects(all,false).length)missedCeiling++;
    ceilingSamples++;
  }
}
if(missedCeiling)issues.push({type:'open soffit',missedCeiling,ceilingSamples});
for(const mesh of all)mesh.material.side=T.DoubleSide;
ray.near=0;
let minRadius=Infinity,maxRadius=0,maxWaterError=0,maxHead=0,samples=0,maxContinuity=0;
for(let i=0;i<8;i++){
  for(let j=0;j<=14000;j++){
    const age=j*.001,t=reach(i,age),w=pressure(i,age-t),shot=stream(i,w,t);
    const dist=Math.hypot(shot.x,shot.z);
    minRadius=Math.min(minRadius,dist);maxRadius=Math.max(maxRadius,dist);
    maxWaterError=Math.max(maxWaterError,Math.abs(shot.y-water));
    maxContinuity=Math.max(maxContinuity,Math.abs(shot.width**2*shot.speed-.0211**2*3.42*w));
    const apex=stream(i,w,t*.41);maxHead=Math.max(maxHead,apex.y+H);
    assert.ok(w>=.24&&w<=1);
    samples++;
  }
}
assert.ok(maxWaterError<.000066&&maxRadius<2.32&&minRadius>1.1);
assert.ok(maxHead<1.54&&maxContinuity<1e-11);
app.user={p:new T.Vector3(S,H,Z),flight:false};
const cabins=changing(kit);
for(const [i,door] of cabins.doors.entries()){
  const x=cells[i]+.128,z=front-.848;
  const journey={aisle:[[x,z],[x,front+2.148]]};
  const closed=walk(app,journey);
  assert.ok(closed.errors.length);
  door.locked=false;cabins.update(1.047);
  const open=walk(app,journey);
  if(open.errors.length)issues.push({type:'door',i,errors:open.errors});
  app.user.p.set(S+x,H,Z+front+.05);
  door.locked=true;cabins.update(.12);
  assert.ok(!door.locked&&door.t===1);
  app.user.p.z=Z+z;
  door.locked=true;cabins.update(1.047);
  assert.ok(door.locked&&door.t===0);
}
console.log({nearDraws,farDraws,close,far,vertices,extents,rays,ceilingSamples,missedCeiling,minClear,maxError,nWet,maxTilt,maxDepth,
  seated:seated.length,visitors:kit.visitors.length,trees:kit.trees.length,samples,minRadius,maxRadius,maxWaterError,maxContinuity,maxHead});
if(issues.length)console.error(JSON.stringify(issues,null,2));
assert.equal(issues.length,0);

