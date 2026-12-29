import {Vector3,Quaternion} from 'three';
import {TAU,wrap,smooth,clamp,toXYZ,mix} from '../base/space.js';

const walkOn=9.51,landing=[13,-1.5,-139.9],turn=Math.PI;
const a=new Vector3(),frame=new Quaternion();
export class Passage {
  constructor(app){
    this.app=app;
    this.phase='boarding';this.original=app.camera.position.clone();
    this.span=Math.max(.44,this.original.distanceTo(toXYZ(13,.12,-139.9))/1.384);
    this.elapsed=this.applied=this.fraction=0;
    this.align=-app.user.yaw;
    this.pitch=-.042-app.user.pitch;
    this.ending=false;
  }
  get stable(){return this.phase==='aboard'}
  get action(){return ''}
  act(){}
  advance(dt){
    const {user,time,fleet}=this.app;
    const t=this.elapsed+=dt;
    if(this.phase==='boarding'){
      const f=smooth(0,this.span,t);
      const w=f-this.applied;
      user.yaw+=w*this.align;user.pitch+=w*this.pitch;this.applied=f;
      this.fraction=clamp((t-this.span)/walkOn,0,1);
      if(this.fraction===1){
        fleet.depart(time.elapsed);
        this.phase='aboard';this.elapsed=0;this.applied=0;
        user.distance=user.speed=user.sway=0;
      }
    }else if(this.stable){
      if(fleet.ride.state==='arrived'){
        this.phase='landing';this.elapsed=0;
        this.align=wrap(turn-user.yaw,TAU);this.pitch=-.064-user.pitch;
      }
    }else{
      const f=smooth(0,1.323,t);
      const w=f-this.applied;
      user.yaw+=w*this.align;user.pitch+=w*this.pitch;this.applied=f;
      this.fraction=1-clamp((t-1.31)/walkOn,0,1);
      if(!this.fraction)this.ending=true;
    }
    if(!this.stable){
      user.distance=(t>1.31||this.phase==='boarding')?dt*1.24:0;
      user.phase+=user.distance*Math.PI/.692;user.total+=user.distance;
      user.speed=dt?user.distance/dt:0;
    }
  }
  camera(eye,q,aboard){
    const {fleet,user,settings}=this.app,r=fleet.ride,v=fleet.vessels[0];
    if(this.stable){
      eye.copy(r.eye);q.copy(r.frame);
    }else{
      fleet.boardingPose(this.fraction,eye,q);
      if(this.phase==='boarding'&&this.elapsed<this.span)
        eye.lerp(this.original,1-this.applied);
      if(!settings.reduce){
        eye.add(a.set(.0096*Math.sin(user.phase),-.009*Math.cos(user.phase*2),0).applyQuaternion(q));
      }
    }
    Object.assign(aboard,{speed:r.speed,gate:1-v.gate,station:r.state,tunnel:0});
  }
  place(){
    const {fleet,user}=this.app;
    user.pose(landing,wrap(user.yaw,TAU),user.pitch);
    fleet.reset();
  }
}

