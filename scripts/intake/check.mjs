import * as T from 'three';
import {acceleratedRaycast,computeBoundsTree} from 'three-mesh-bvh';
import assert from 'node:assert/strict';
import {R,OMEGA,mix,toXYZ,toSHZ,upAt} from '../../src/base/space.js';
import {S,H,Z,here} from '../../src/intake/works.js';
import {placeHull,intake as berth} from '../../src/flotilla/navigation.js';
import {trajectory,duration,catchX,test} from '../../src/intake/experiment.js';
import {jet,offset,water,z0,jetTime,drift,speed,exit} from '../../src/intake/hydraulics.js';
import {localWorld} from '../../src/controls/walk.js';
import {assemble} from './fixture.mjs';
import {walk,trips} from './walk.js';

const {app,kit}=assemble();
const world=app.world=Object.assign(localWorld({height:(s,z)=>z<-132?-5:0}),{places:[app.ward.access]});
app.ward.access.rect(-190,0,-132,-118,H,'Tamarind Quay');
const seated=[];
for(const {frame,pose,collide,seated:seat} of kit.visitors){
  const p=frame.intrinsic(...pose.slice(0,3)).clone();
  if(collide){
    const drift=app.barriers.resolve(p.clone()).distanceTo(p);
    assert.ok(drift<.002,'Occupied spot inside fixture at '+p.toArray());
    app.barriers.post(p.x,p.z,.249,p.y-.031,p.y+1.88);
  }else if(seat)seated.push(p);
}
const report=walk(app);
console.log('Walks',report);
const errors=report.errors;
const a=new T.Vector3(),b=new T.Vector3(),n=new T.Vector3(),tmp=new T.Vector3(),e=new T.Vector3();
const all=[];
let far=0,close=0,nearDraws=0,farDraws=0,vertices=0;
for(const {mesh,near,far:coarse,section} of kit.parts){
  const g=mesh.geometry;
  const {position:p,normal:normal}=g.attributes;
  vertices+=p.count;
  for(const entry of Object.values(g.attributes)){
    assert.ok(entry.array.every(Number.isFinite),mesh.name);
    assert.equal(entry.count,p.count);
  }
  for(let i=0;i<normal.count;i++){
    n.fromBufferAttribute(normal,i);
    if(n.lengthSq()<.99||n.lengthSq()>1.01)throw Error('Invalid normal '+mesh.name+' '+i);
    const q=toSHZ(a.fromBufferAttribute(p,i));
    if(section===1&&(q.x< -164.001||q.x> -88.999||q.z< -144.001||q.z>-130.201)){
      errors.push({msg:'pier envelope',mesh:mesh.name,q:q.toArray()});break;
    }
    if(section!==1&&(q.x< -166.001||q.x> -77.999||q.z< -118.001||q.z> -64.999||q.y>14.0001)){
      errors.push({msg:'land envelope',mesh:mesh.name,q:q.toArray()});break;
    }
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
function nearest(x,z,level){
  const loc=toXYZ(S+x,level+1.62,Z+z,a);
  upAt(S+x,n).negate();ray.set(loc,n);ray.far=1.913;
  return ray.intersectObjects(all,false)[0];
}
const clearances=[];
let count=0,head=4,maxError=0;
for(const [id,route] of Object.entries(trips)){
  let last=H;
  for(let i=1;i<route.length;i++){
    const [ax,az]=route[i-1],[bx,bz]=route[i];
    const m=Math.ceil(Math.hypot(ax-bx,az-bz)/.109);
    for(let j=1;j<=m;j++){
      const x=mix(ax,bx,j/m),z=mix(az,bz,j/m);
      const p=app.ward.access.floor(x+S,z+Z,last);
      if(!p)continue;
      last=p.h;
      if(z< -23&&z> -37)continue;
      const object=nearest(x,z,last);
      count++;
      const error=object?Math.abs(1.62-object.distance):9;
      // A crossing within a 6 mm plank joint can see the bearer,
      // a deliberate recess with no effect on the sole of a shoe.
      const wet=last< -1.499&&z< -44.11;
      const bound=wet?.055:.023;
      if(error>bound&&clearances.filter(p=>p.id===id).length<4){
        clearances.push({id,x,z,y:last,error,name:object?.object.name});
      }
      maxError=Math.max(maxError,error);
      ray.set(toXYZ(S+x,last+.064,Z+z,b),upAt(S+x,n));ray.far=4;
      const top=ray.intersectObjects(all,false)[0];
      if(top)head=Math.min(head,top.distance+.064);
    }
  }
}
console.log('geometry',{vertices,far,close,nearDraws,farDraws,count,maxError,head,clearances});
// A seat joint may read through to its frame. Offsetting onto the
// forward board checks the actual seat surface against the actor datum.
for(const p of seated){
  let contact=1;
  for(const dz of [-.008,.008,.031,-.031]){
    const hit=nearest(p.x-S,p.z-Z+dz,p.y);
    if(hit)contact=Math.min(contact,Math.abs(1.62-hit.distance));
  }
  assert.ok(contact<.002,'Bench datum gap '+contact);
}
function roof(x,z){
  ray.set(here(x,.31,z),upAt(S+x,n));ray.far=16;
  return ray.intersectObjects(all,false)[0]?.distance;
}
const opening=roof(.324,.363),web=roof(2.817,1.927);
assert.equal(opening,undefined,'Light well obstructed');
assert.ok(web>5&&web<7,'Vault did not close');
const markers=[];
for(const [z,shift] of [[-42.691,0],[-46.861,.055]]){
  const origin=here(-42.578,1.62,-44.99);
  let visible=0;
  for(let i=1;i<=20;i++){
    const point=here(-41.274,-2.671+shift+i*.1,z-.021);
    ray.set(origin,n.subVectors(point,origin).normalize());ray.far=origin.distanceTo(point)-.003;
    if(!ray.intersectObjects(all,false)[0])visible++;
  }
  markers.push(visible);
}
console.log('Sight lines',{opening,web,markers,seats:seated.length});
assert.ok(markers.every(n=>n>=7),'Rake masks gauging staffs');
const spin=new T.Vector3(0,0,OMEGA),centre=new T.Vector3(0,R,0),axis=new T.Vector3(0,0,1);
let delayError=0,velocityError=0;
for(const side of [-1,1]){
  const x=offset*side,initial=here(x,exit,z0).sub(centre);
  const velocity=new T.Vector3().crossVectors(spin,initial).addScaledVector(upAt(S+x),-speed);
  const stream=t=>{const q=jet(t);return here(x+q.x,q.y,z0)};
  for(let j=0;j<=100;j++){
    const t=jetTime*j/100;
    const world=stream(t).sub(centre).applyAxisAngle(axis,t*OMEGA);
    const predicted=initial.clone().addScaledVector(velocity,t);
    delayError=Math.max(delayError,world.distanceTo(predicted));
    const v=stream(t+.00003).distanceTo(stream(t-.00003))/.00006;
    velocityError=Math.max(velocityError,Math.abs(v-jet(t).speed));
  }
}
console.log('Nozzles',{jetTime,drift,delayError,velocityError});
assert.ok(delayError<1e-7&&velocityError<1e-6);
assert.ok(Math.abs(jet(jetTime).y-water)<1e-8);
const saloon=here(test.x,0,test.z);
const q=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),(S+test.x)/R);
const actual=trajectory(0).applyQuaternion(q).add(saloon);
const inertiaVel=new T.Vector3(0,0,OMEGA).cross(a.copy(actual).sub(b.set(0,R,0)));
let delta=0;
for(let i=0;i<=120;i++){
  const time=i*duration/120;
  const point=trajectory(time,tmp).applyQuaternion(q).add(saloon).sub(b)
    .applyAxisAngle(n.set(0,0,1),time*OMEGA).add(b);
  delta=Math.max(delta,point.distanceTo(e.copy(actual).addScaledVector(inertiaVel,time)));
}
assert.ok(delta<.000001);
assert.ok(Math.abs(trajectory(duration).y-test.bottom)<1e-7);
assert.ok(Math.abs(catchX+.13827)<.0001);
assert.ok(Math.abs(duration-.88146)<.0001);
const hull=new T.Group();
let minimum=Infinity,maximum=-Infinity,slip=0;
for(let tick=0;tick<=1200;tick++){
  placeHull({...berth,yaw:0,lateral:0,speed:0},hull,tick/10,1);
  for(const side of [-1,1]){
    const p=toSHZ(e.set(side*8,1.137,2.798).applyMatrix4(hull.matrixWorld));
    slip=Math.max(slip,Math.hypot(p.x-(S+5+7.994*side),p.z+143.652));
    minimum=Math.min(minimum,p.y+1.5);maximum=Math.max(maximum,p.y+1.5);
  }
}
console.log('drop test and moorings',{duration,catchX,delta,slip,minimum,maximum});
if(errors.length)console.error('issues',errors);
assert.ok(minimum>.052&&maximum<.244&&slip<.077);
assert.ok(head>2.03);
assert.ok(far<30000&&farDraws<=15&&nearDraws<=52);
assert.equal(errors.length,0);
assert.equal(clearances.length,0);
