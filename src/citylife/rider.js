import {clamp,R,wrap} from '../base/space.js';

// A bicycle is rooted at its rear contact patch. Steering, lean and
// crank engagement are solved separately, in the rider's local frame.
const safety=.264;
const brake=2.21;
const sat=(x,a,b)=>Math.min(b,Math.max(a,x));
export class Rider {
  constructor(id,path,phase,type,index,speed,options={}){
    const trike=type===2;
    this.actor={id,travel:0,walk:0,seat:0,cycle:{index,trike,speed:0,curvature:0},...options};
    this.path=path;
    this.distance=phase*path.length;
    this.p={};this.eye={};this.f={};
    this.probes=Array.from({length:19},()=>({}));
    this.speed=this.cruise=speed;this.side=trike?1.24:1.693;
    this.front=trike?1.91:1.473;this.w=trike?.456:.319;this.rear=trike?.468:.419;
    this.last=-Infinity;
    this.body={a:this.w,b:(this.front+this.rear)*.5};
  }
  reset(now){
    const at=this.distance+now*this.cruise;
    this.actual=at;
    const p=this.path.at(at,this.p);
    this.speed=this.path.speedLimit(p,this.cruise,this.side);
    this.last=now;this.actor.travel=at;
    return this.place();
  }
  place(){
    const p=this.path.at(this.actual,this.p);
    const q=this.actor;
    q.s=p.x;q.z=p.z;q.h=this.path.height(q.s,q.z);
    q.yaw=p.yaw;
    const wheelbase=(q.cycle.trike?1.49:1.14)*(this.look?.bikeFrame??1);
    // Both axles rest on the same measured ground as the visitor.
    const h=this.path.height(q.s+p.tx*wheelbase/(1-q.h/R),q.z+p.tz*wheelbase);
    q.pitch=Math.atan2(h-q.h,wheelbase);
    q.cycle.curvature=p.curvature;q.cycle.speed=this.speed;
    const body=this.body,shift=(this.front-this.rear)*.5;
    body.x=q.s+p.tx*shift;body.z=q.z+p.tz*shift;body.low=q.h-.052;body.high=q.h+1.73;
    body.c=p.tz;body.s=p.tx;
    return q;
  }
  // Sample the swept front wheel along the upcoming turn. The first stop
  // line constrains speed by remaining braking distance. Priorities are
  // evaluated from the same frame for every rider.
  decide(subject,motion,pedestrians,fleet){
    const {p,path,actor:q}=this;
    let v=path.speedLimit(p,this.cruise,this.side);
    // The signal phases persist around the entire circuit. A queue
    // outside the observer's immediate neighbourhood still needs space
    // for the front carrier and the rear tyre of the rider in front.
    for(const f of fleet){
      if(f===this||f.path!==path||f.actor.present===false)continue;
      const gap=wrap(f.actual-this.actual,path.length);
      if(gap>0&&gap<16){
        const room=Math.max(0,gap-this.front-f.rear-.846);
        v=Math.min(v,Math.sqrt(f.speed*f.speed+2*brake*room),f.speed+room*1.26);
      }
    }
    if(Math.abs(p.x-subject.x)>102||Math.abs(p.z-subject.z)>102||Math.abs(subject.y-q.h)>31){
      this.newSpeed=Math.min(v,this.limit??Infinity);return;
    }
    const span=Math.max(5,Math.min(10,this.speed*this.speed/(2*brake)+1.87));
    let count=0;
    for(let i=0;i<=18;i++){
      const dist=i*span/18;
      const e=path.at(this.actual+dist,this.f);
      const sample=this.probes[count++];
      sample.x=e.x+e.tx*this.front/e.scale;sample.z=e.z+e.tz*this.front;
      sample.d=dist;
      sample.t=dist/Math.max(this.speed,2.42);
    }
    const trace=(x,z,y,r,vx,vz,vehicle)=>{
      if(Math.abs(x-p.x)>15.6||Math.abs(z-p.z)>15.6||Math.abs(y-q.h)>2.27)return;
      const reach=this.w+r+.284;
      const u=(x-p.x)*p.scale,w=z-p.z;
      const front=u*p.tx+w*p.tz;
      if(front<-.372)return;
      // A cyclist already clear of the line may cross first. Approaching
      // vehicles with similar arrival times yield in stable ticket order.
      if(vehicle){
        const other=vehicle.p;
        if(front<.98&&p.tx*other.tx+p.tz*other.tz>.8)return;
        if(front>3.9&&vehicle.actor.id>q.id&&Math.abs(other.tx*p.tz-other.tz*p.tx)>.43&&vehicle.speed>1.4)return;
      }
      if(front<this.front+.31&&Math.abs(u*p.tz-w*p.tx)<reach&&front>.02){v=0;return}
      const fixed=!vehicle&&Math.abs(vx)+Math.abs(vz)<.016;
      for(let i=0;i<count;i++){
        const sample=this.probes[i],t=fixed?0:Math.min(1.76,sample.t);
        const dx=(sample.x-x)*p.scale-vx*t,dz=sample.z-z-vz*t;
        if(dx*dx+dz*dz>reach*reach)continue;
        const gap=Math.max(.0,sample.d-.446);
        v=Math.min(v,Math.sqrt(2*brake*gap));
        break;
      }
    };
    trace(subject.x,subject.z,subject.y,safety,motion.x,motion.z);
    // Keep a stop line for a stationary visitor even while their residual
    // input velocity decays. A rider may otherwise lean into the capsule.
    if(Math.abs(motion.x)+Math.abs(motion.z)>.05)trace(subject.x,subject.z,subject.y,safety,0,0);
    for(const w of pedestrians){
      const a=w.actor;
      if(a.present===false||Math.abs(a.s-p.x)>15||Math.abs(a.z-p.z)>15)continue;
      if(this.controlled&&w.path.name&&Math.abs(w.offset)<.18)continue;
      trace(a.s,a.z,a.h,.216,w.speed*Math.sin(a.yaw),w.speed*Math.cos(a.yaw));

    }
    for(const f of fleet){
      if(f===this||f.path===path||f.actor.present===false)continue;
      const a=f.actor;
      if(Math.abs(a.s-p.x)>14||Math.abs(a.z-p.z)>14)continue;
      const b=f.body,s=f.speed;
      trace(b.x,b.z,a.h,f.w+.111,s*b.s,s*b.c,f);
      trace(a.s,a.z,a.h,f.w,s*b.s,s*b.c,f);
      trace(a.s+b.s*f.front,a.z+b.c*f.front,a.h,f.w,s*b.s,s*b.c,f);
    }
    this.newSpeed=Math.min(v,this.limit??Infinity);
  }
  step(now,visitor){
    const dt=now-this.last;
    if(dt<0||dt>1.12)return this.reset(now);
    if(!dt)return this.actor;
    this.last=now;
    const acceleration=this.actor.cycle.trike?1.019:1.285;
    const v=this.speed;
    this.speed+=sat(this.newSpeed-v,-(this.newSpeed<.27?4.483:2.496)*dt,acceleration*dt);
    if(this.speed<.005)this.speed=0;
    let dist=(v+this.speed)*.5*dt;
    const p=this.p;
    if(Math.abs(visitor.y-this.actor.h)<1.922){
      const x=(visitor.x-p.x)*p.scale,z=visitor.z-p.z;
      const forward=x*p.tx+z*p.tz-this.front;
      if(forward>=-.56&&Math.abs(x*p.tz-z*p.tx)<this.w+.339&&dist>forward-.34){
        dist=Math.max(0,forward-.34);this.speed=0;
      }
    }
    this.actual+=dist;this.actor.travel+=dist;
    return this.place();
  }
}

