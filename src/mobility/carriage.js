import * as T from 'three';
import {TAU,wrap,clamp,mix,damp,smooth} from '../base/space.js';
import {doors,TRACK} from '../railtime/index.js';
import {stations} from '../railtime/names.js';
import {EYE} from '../controls/physics.js';

export const SPACING=18, ENTRY=4.25, windowAt=7.42;
const rightAngle=Math.PI/2;
const stand=5.198-TRACK;
const floor=1.1;
const origin=new T.Vector3(),q0=new T.Quaternion(),q1=new T.Quaternion();
const a=new T.Vector3(),b=new T.Vector3();

// Measure the sills in the same +Z direction as the two bogies. The
// passage walks continuously across the span between two moving sills.
export function onCar(cars,x,y,u,point,orientation){
  const v=u/SPACING+(cars.length-1)*.5;
  const number=clamp(Math.round(v),0,cars.length-1),i=Math.floor(v);
  const center=(number-(cars.length-1)*.5)*SPACING;
  const t=u-center;
  const chosen=cars[number];
  point.set(x,y,t).applyMatrix4(chosen.matrix);
  orientation.setFromRotationMatrix(chosen.matrix);
  if(Math.abs(t)>8.5&&i>=0&&i<cars.length-1){
    const first=cars[i],second=cars[i+1];
    const w=(v-i)*SPACING-8.5;
    point.copy(a.set(x,y,8.5).applyMatrix4(first.matrix));
    point.lerp(b.set(x,y,-8.5).applyMatrix4(second.matrix),w);
    orientation.copy(q0.setFromRotationMatrix(first.matrix));
    orientation.slerp(q1.setFromRotationMatrix(second.matrix),w);
  }
  return chosen;
}
function narrow(z){
  const a=Math.abs(z);
  if(a>7.038)return mix(.242,.336,smooth(7.038,7.351,a));
  const gap=1.-smooth(.39,.86,Math.abs(a-ENTRY));
  return mix(.229,1.041,gap);
}

export class Saloon{
  constructor(app,station,side,port,state){
    this.app=app;this.side=side;this.port=port;this.id=state.id;
    this.platform=station;this.route=station.route;this.count=station.count;
    this.desc=station.brand;
    this.lateral=0;
    this.half=(this.count-1)*9;
    this.extent=this.half+windowAt;
    const {user,camera}=app;
    const car=state.cars[port.i],inv=car.matrix.clone().invert();
    const pos=origin.copy(camera.position).applyMatrix4(inv);
    this.startX=pos.x;this.startY=pos.y;this.startZ=pos.z;
    this.first=Math.max(.51,Math.hypot(pos.x-side*2.37,pos.z-ENTRY*port.sign)/1.46);
    this.u=port.t;
    this.phase='boarding';this.elapsed=0;
    this.boardSeconds=this.first+1.81;
    this.vel=new T.Vector2();
    this.message='Boarding';
    this.request=null;this.ending=false;
    this.direction=state.dir;this.route=state.route;
    this.x=pos.x;this.y=pos.y;
    this.localZ=pos.z;this.bore=0;
  }
  begin(){
    const {user}=this.app;
    user.yaw=wrap(user.yaw-this.platform.angle,TAU);
    user.velocity.set(0,0,0);user.distance=user.speed=0;
    this.sweep=wrap((this.direction>0?Math.PI:0)-user.yaw,TAU);
    this.applied=0;
  }
  get now(){return this.app.railtime.states.find(s=>s.id===this.id)}
  get stable(){return this.phase==='aboard'}
  get boarding(){return this.phase==='boarding'}
  get canStepOff(){
    const s=this.now;
    if(!s.station||s.door<.999)return false;
    return s.arrival+doors.beginClose-s.time>6.926;
  }
  get alightHere(){
    const s=this.now;
    return s.station&&(s.phase==='arrived'||s.phase==='opening'||this.canStepOff);
  }
  get action(){
    if(!this.stable)return '';
    return this.request?'Stay aboard':this.alightHere?'Leave train':'Get off at '+stations[this.now.next];
  }
  act(){
    if(!this.stable)return;
    const s=this.now;
    if(this.request&&!s.terminal){this.request=null;return}
    this.request=this.alightHere?s.station:s.next;
    if(this.canStepOff)this.leave();
  }
  leave(){
    const {user,stations:stops}=this.app;
    const now=this.now;
    this.phase='alighting';this.elapsed=0;
    this.platform=stops.get(this.route+'-'+now.station);
    this.side=-now.dir;
    const {ports}=stops.ensure(this.platform);
    this.port=ports.reduce((best,p)=>Math.abs(p.t-this.u)<Math.abs(best.t-this.u)?p:best);
    this.fromU=this.u;this.fromX=this.x;
    this.first=Math.max(.46,Math.abs(this.u-this.port.t)/1.527+.252);
    const walkYaw=this.port.t>this.u?Math.PI:0;
    this.initial=wrap(walkYaw-user.yaw,TAU)*smooth(.5,2.2,this.first);
    this.sweep=wrap(-this.side*rightAngle-user.yaw-this.initial,TAU);
    this.applied=0;
  }
  turn(f){
    const {user}=this.app;
    user.yaw=wrap(user.yaw+f-this.applied,TAU);this.applied=f;
  }
  pace(dist,dt){
    const {user,settings}=this.app;
    user.distance=dist;
    user.total+=dist;user.speed=dt?dist/dt:0;
    user.phase+=dist*Math.PI/.651;
    user.sway=damp(user.sway,settings.reduce?0:Math.min(1,user.speed*.62),14,dt);
  }
  walk(dt,controls){
    const {user}=this.app;
    const {x,z}=controls;
    const yaw=user.yaw,c=Math.cos(yaw),s=Math.sin(yaw);
    const speed=(controls.run?2.458:1.291)/Math.max(1,Math.hypot(x,z));
    const vx=speed*(c*x+s*z),vz=speed*(c*z-s*x);
    this.vel.x=damp(this.vel.x,vx,14,dt);
    this.vel.y=damp(this.vel.y,vz,14,dt);
    const u=clamp(this.u+dt*this.vel.y,-this.extent,this.extent);
    const w=narrow(wrap(u,SPACING));
    let off=clamp(this.x+this.vel.x*dt,-w,w);
    if(Math.abs(this.x)>w+.026){
      // Slide against a seat end, leaving the door lobby into the aisle.
      off=Math.sign(this.x)*Math.max(w,Math.abs(this.x)-Math.max(.16,Math.abs(this.vel.y)*1.04)*dt);
      if(Math.abs(off)>w+.02){
        this.pace(Math.abs(off-this.x),dt);this.x=off;return;
      }
      off=clamp(off,-w,w);
    }
    const d=Math.hypot(off-this.x,u-this.u);
    this.u=u;this.x=off;this.pace(d,dt);
  }
  advance(dt,controls){
    this.elapsed+=dt;
    const t=this.elapsed,port=this.port;
    const {user,settings}=this.app;
    const eye=floor+EYE;
    const old=this.x,prev=this.phase==='boarding'?this.localZ:this.u;
    if(this.phase==='boarding'){
      const f=smooth(0,this.first,t),a=smooth(this.first,this.first+1.81,t);
      const h=smooth(0,this.first+1.81,t);
      this.x=mix(this.startX,this.side*2.37,f)*(1-a);
      this.y=mix(this.startY,eye,h);
      this.localZ=mix(this.startZ,port.sign*ENTRY,f);
      this.turn(this.sweep*smooth(this.first+.436,this.first+1.76,t));
      this.pace(Math.hypot(this.x-old,this.localZ-prev),dt);
      if(t>=this.boardSeconds){
        this.phase='aboard';this.elapsed=0;this.u=port.t;this.x=0;
        this.app.actions.notice('Walk down the aisle to the observation window',4300);
      }
    }else if(this.phase==='alighting'){
      const f=smooth(0,this.first,t),a=smooth(this.first,this.first+2.41,t);
      this.u=mix(this.fromU,port.t,f);
      this.x=this.fromX*(1-smooth(.0,Math.min(.579,this.first),t))+stand*this.side*a;
      this.turn(this.initial*smooth(0,.573,t)+this.sweep*smooth(Math.max(.28,this.first-.617),this.first+.485,t));
      this.pace(Math.hypot(this.x-old,this.u-prev),dt);
      if(t>=this.first+2.41)this.ending=true;
    }else{
      this.walk(dt,controls);
    }
  }
  camera(eye,q,aboard){
    const s=this.now;
    const {user}=this.app;
    if(this.stable&&s.door>.9999&&(s.terminal||this.request===s.station))this.leave();
    const height=this.y-.012*user.sway*Math.cos(2*user.phase);
    let car;
    if(this.boarding){
      car=s.cars[this.port.i];
      eye.set(this.x,height,this.localZ).applyMatrix4(car.matrix);
      q.setFromRotationMatrix(car.matrix);
    }else car=onCar(s.cars,this.x,height,this.u,eye,q);
    Object.assign(aboard,{speed:s.speed,gate:s.door,station:s.station,tunnel:car.bore||0});
  }
  place(){
    const p=this.platform.bearing(this.side*(stand+TRACK),this.port.t);
    const {user}=this.app;
    user.pose([p.x,this.platform.H,p.z],wrap(user.yaw+this.platform.angle,TAU),user.pitch);
  }
}

