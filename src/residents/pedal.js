import * as T from 'three';
import {clamp,fract,smooth,TAU} from '../base/space.js';
import {createRide,rideDimensions} from '../civic/ride.js';
import {shutter} from '../riding/shutter.js';
import {trafficTyres} from '../riding/contact.js';
import {trafficFinish} from '../riding/road-use.js';

// All dimensions here are in the cycle's local frame. The long axis of a
// rider is +Z, starting at the projection of the rear axle on the road.
const STOP=1.09,STEER=.326,TILT=.133,BASE=.860;
const axis=new T.Vector3(0,1,-.364).normalize();
const xAxis=new T.Vector3(1,0,0),zAxis=new T.Vector3(0,0,1);
const pivot=new T.Vector3(0,.742,-.168);
const bank=new T.Quaternion(),fork=new T.Quaternion(),grade=new T.Quaternion();
const up=new T.Vector3(),centre=new T.Vector3();
const tilt=new T.Matrix4(),size=new T.Vector3();
const rollout=.35*50/22;
export const toe=a=>(8.9-7.5*Math.cos(a-.48)+1.26*Math.sin(2*a+.51))*Math.PI/180;
export const bicycleLimit=[181,201,230,268];

export function setupRide(){
  return {road:new T.Matrix4(),local:new T.Matrix4(),frame:1.,speed:0.,steer:0.,crank:0.,phase:0.,
    pitch:0.,leftPitch:0.,rightPitch:0.,spin:0.,saddleDrop:0.,coverage:1.,
    wheelbase:1.14,lean:0.,rest:0.,stop:false,yawTotal:0.,frontSpin:0.,
    lamps:0.,lampSource:new T.Vector3(),lampAxis:new T.Vector3(),lampRight:new T.Vector3(),
    lastTravel:NaN,lastTime:-1,lastCurve:0.};
}

function advance(rider,time,look,actor){
  // Freewheel during braking. Set the right crank for a subsequent
  // departure and leave time to clear the opposite pedal and plant a foot.
  const {cycle,travel=0}=actor;
  const v=cycle.speed,raw=travel/(rollout*rider.frame);
  const delta=travel-rider.lastTravel;
  const cut=!(Math.abs(delta)<1.7)||time<rider.lastTime||time-rider.lastTime>.65;
  const k=cycle.curvature??0.;
  if(cut){
    rider.stop=v<2.5;
    rider.begin=0.;rider.at=2.5;
    rider.phase=rider.stop?STOP:raw+TAU*look.phase;
    rider.frontSpin=-travel/(.35*rider.frame);
    rider.yawTotal=0.;
  }else{
    const curvature=(k+rider.lastCurve)*.5;
    rider.frontSpin-=delta*Math.hypot(1.,curvature*rider.wheelbase*rider.frame)/(.35*rider.frame);
    rider.yawTotal+=delta*curvature;
    if(v<2.5&&!rider.stop&&rider.speed>v){
      rider.stop=true;rider.at=Math.max(.935,rider.speed);
      // A forward catch cannot be faster than the road wheel at this
      // ratio. If necessary, backpedal into readiness instead.
      let to=TAU*fract((STOP-rider.phase)/TAU);
      if(to>.85)to-=TAU;
      rider.begin=-to;
    }
    if(rider.stop){
      if(v>=.921&&(v>rider.speed||v>=2.5))rider.stop=false;
      else{
        if(v<=.921)rider.begin=0.;
        rider.phase=STOP+smooth(.921,rider.at,v)*rider.begin;
      }
    }
    if(!rider.stop)rider.phase+=delta/(rollout*rider.frame);
  }
  rider.lastTime=time;rider.lastTravel=travel;rider.lastCurve=k;
  rider.rest=cycle.trike?0:1.-smooth(.0,.87,v);
  rider.spin=-travel/(.35*rider.frame);
  rider.crank=-rider.phase;
  rider.leftPitch=-toe(rider.phase+Math.PI);
  rider.rightPitch=-toe(rider.phase);
}

// Resolve grade, caster and bank around the same road tangent used for
// the wheel marks. Compensate the change of front hub height when the
// fork turns, retaining a supported tyre at both ends of the wheelbase.
function point(r,cycle){
  const {speed:v,curvature:k=0}=cycle;
  r.speed=v;
  r.steer=clamp(Math.atan(k*r.wheelbase*r.frame)/axis.y,-STEER,STEER);
  r.lean=cycle.trike?0:-clamp(Math.atan(v*v*k/9.80665),-.255,.255)-TILT*r.rest;
  bank.setFromAxisAngle(zAxis,r.lean);
  fork.setFromAxisAngle(axis,r.steer);
  centre.set(0,.35,0).sub(pivot).applyQuaternion(fork).add(pivot);
  centre.z+=r.wheelbase;
  centre.applyQuaternion(bank);
  up.copy(xAxis).applyQuaternion(fork).applyQuaternion(bank);
  const contact=centre.y-.33*Math.sqrt(1.-up.y*up.y)-.02;
  r.pitch=Math.atan2(contact,centre.z);
}

export function align(r,time,look,actor,model,mat,coverage){
  const ride=model.ride;
  r.frame=ride.frame;r.saddleDrop=ride.drop;
  r.height=ride.height;
  r.coverage=coverage;r.trike=!!actor.cycle.trike;
  r.wheelbase=(r.trike?rideDimensions.trike:rideDimensions.bicycle).wheelbase;
  advance(r,time,look,actor);
  point(r,actor.cycle);
  if(actor.pitch)mat.multiply(tilt.makeRotationX(-actor.pitch));
  mat.scale(size.setScalar(r.frame));
  r.road.copy(mat);
  grade.setFromAxisAngle(xAxis,r.pitch);
  r.local.makeRotationFromQuaternion(grade.multiply(bank));
  mat.multiply(r.local);
}

export function placeRider(mat,r){
  r.local.multiply(tilt.makeTranslation(0,0,r.wheelbase-BASE)).scale(size.setScalar(r.height));
  mat.multiplyMatrices(r.road,r.local);
}

// Lower body and torso use the crank clock. Steering has its own set of
// exact arm solves, including hand orientation about the angled grips.
export function seatedPedal(out,r,model){
  const {motion}=model.ride;
  const n=out.length,src=model.motion;
  const [first,count]=r.rest>0?motion.plant:motion.cycle;
  const f=r.rest>0?(count-1)*r.rest:count*fract(r.phase/TAU);
  const i=Math.floor(f),u=f-i;
  const x=(first+i)*n,y=(first+(i+1)%count)*n;
  for(let j=0;j<n;j++)out[j]=src[x+j]+u*(src[y+j]-src[x+j]);
  const [a,m]=motion.turn;
  const steering=(m-1)*(.5+.5*r.steer/STEER);
  const frame=Math.min(m-2,Math.floor(steering)),v=steering-frame;
  const offset=(a+frame)*n,neutral=(a+((m-1)>>1))*n;
  // Apply the steering correction to the moving shoulder and elbow.
  // The palms keep the absolute grip transform, including the bar sweep.
  for(let p=48;p<144;p+=64){
    for(let j=p;j<p+32;j++){
      const turn=src[offset+j]+v*(src[offset+n+j]-src[offset+j]);
      out[j]=j<p+24?out[j]+turn-src[neutral+j]:turn;
    }
  }
}

// Recover the actual fork or frame-mounted luminaire in the road basis.
// This must run after drive() updates the fork, before placeRider() adds
// the saddle offset. The lateral axis follows bank as well as steering.
export function lampProjection(r,{skeleton,headlight}){
  const bone=skeleton.bones[headlight.bone].matrixWorld;
  tilt.copy(r.local).scale(size.set(-1,1,-1)).multiply(bone);
  r.lampSource.fromArray(headlight.position).applyMatrix4(tilt);
  r.lampSource.add(centre.set(0.,0.,r.wheelbase).applyMatrix4(r.local));
  r.lampAxis.fromArray(headlight.beam).transformDirection(tilt);
  r.lampRight.set(-1,0,0).transformDirection(tilt);
}

// Keep a small rig pool shared between all towns. A vehicle returning
// to the frustum retains its last rig unless somebody else needed it.
export async function fleet(group,cycles,depot,tier,light){
  const stock=[];
  for(let j=0;j<16;j++){
    const index=j<12?j%6:[1,2,4,3][j-12],trike=j>=12;
    const vehicle=await createRide(cycles,{index,trike,depot,compact:depot.compact});
    const {body}=vehicle;
    body.matrixAutoUpdate=false;
    body.visible=false;
    group.add(body);
    vehicle.setQuality(tier);
    const tyres=trike?null:trafficTyres(vehicle);
    const finish=trike?null:trafficFinish(vehicle,index);
    stock.push({vehicle,index,trike,id:null,tyres,finish});
  }
  function show(actor,r,mat,distance){
    const index=actor.cycle.index??0;
    let next=null,score=-1;
    for(const s of stock){
      if(s.vehicle.body.visible||s.trike!==r.trike)continue;
      const value=s.id===actor.id?20:s.index===index?10:(s.index%2===index%2?5:0);
      if(value>score){next=s;score=value}
    }
    if(!next)return false;
    next.id=actor.id;
    const {body,drive}=next.vehicle;
    drive(r);
    if(next.tyres){
      next.tyres(r);
      mat.multiplyMatrices(r.road,r.local);
    }
    body.visible=true;
    body.matrix.copy(mat).multiply(tilt.makeTranslation(0,0,r.wheelbase));
    body.matrix.scale(size.set(-1,1,-1));
    body.matrixWorldNeedsUpdate=true;
    // Resolve the same crossing spokes on nearby passing bicycles as
    // on the visitor's. Freight tricycles have a separate axle layout.
    const near=!r.trike&&distance<[0,6,11,15][tier];
    if(near&&!next.exposure)next.exposure=shutter(next.vehicle,light);
    // Preserve subpixel coverage through the last turn to a stop.
    next.exposure?.update(r,near,near);
    if(r.lamps>0.)lampProjection(r,next.vehicle);
    return true;
  }
  return {show,reset(){for(const v of stock)v.vehicle.body.visible=false},
    setQuality(v){tier=v;for(const s of stock)s.vehicle.setQuality(v)},
    dispose(){for(const s of stock){s.exposure?.dispose();s.finish?.dispose();s.vehicle.dispose()}}};
}
