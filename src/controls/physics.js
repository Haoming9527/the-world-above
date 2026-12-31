import {Vector3,Quaternion,Euler} from 'three';
import {windowPlants} from '../botany/places.js';
import {HOME,R,L,WATER,TAU,C,toXYZ,toSHZ,upAt,groundQuat,clamp,mix,smooth,wrap,damp} from '../base/space.js';

export const BODY=.235, EYE=1.62, START=[-1.704,HOME,1.61];
export const HEAD=1.8, STRIDE=.72, RUN_STRIDE=1.13;
export const balconyOpening=1.306, entranceX=.23;
export const bathZ=3.5;
const identity=new Quaternion(),aim=new Quaternion(),yawPitch=new Euler(0,0,0,'YXZ');
const v=new Vector3(),tmp=new Vector3();
export const startYaw=-.284,startPitch=-.119;
export const seatedEye=.928,leanX=-.324,leanZ=.056;
const tauPi=Math.PI;
export class Barriers{
  constructor(){this.items=[];this.grid=new Map();this.huge=[]}
  box(x,z,w,d,low=-.6,high=3.5,yaw=0,active=null){
    const rec={x,z,a:w/2,b:d/2,c:Math.cos(yaw),s:Math.sin(yaw),low,high,active};
    this.put(rec,Math.hypot(w,d)/2+BODY+.1);return rec;
  }
  post(x,z,r,low=-.6,high=3.5,active=null){
    const rec={x,z,r,low,high,active};this.put(rec,r+BODY+.1,false);return rec;
  }
  put(rec,r,moving=!!rec.active){
    this.items.push(rec);
    if(moving||r>40){this.huge.push(rec);return}
    for(let i=Math.floor((rec.x-r)/8);i<=Math.floor((rec.x+r)/8);i++){
      for(let k=Math.floor((rec.z-r)/8);k<=Math.floor((rec.z+r)/8);k++){
        const key=i*65536+k;
        let bin=this.grid.get(key);if(!bin)this.grid.set(key,bin=[]);bin.push(rec);
      }
    }
  }
  // A parked vehicle can leave its original cell. Remove every reference
  // before changing its transform, including the overlapping border bins.
  remove(rec){
    const erase=list=>{
      if(!list)return;
      const i=list.lastIndexOf(rec);
      if(i>=0)list.splice(i,1);
    };
    erase(this.items);erase(this.huge);
    const r=(rec.r??Math.hypot(rec.a,rec.b))+BODY+.1;
    for(let i=Math.floor((rec.x-r)/8);i<=Math.floor((rec.x+r)/8);i++){
      for(let k=Math.floor((rec.z-r)/8);k<=Math.floor((rec.z+r)/8);k++){
        const key=i*65536+k,bin=this.grid.get(key);
        erase(bin);
        if(!bin?.length)this.grid.delete(key);
      }
    }
  }
  // Circle against a vertical prism, with a stable escape normal inside the core.
  resolve(p,extra=[]){
    for(let k=0;k<5;k++){
      let moved=false;
      const bin=this.grid.get(Math.floor(p.x/8)*65536+Math.floor(p.z/8));
      for(const list of [bin,this.huge,extra]){
        if(!list)continue;
        for(const o of list){
          if(p.y+.165>=o.high||p.y+HEAD<=o.low||o.active&&!o.active())continue;
          const dx=p.x-o.x,dz=p.z-o.z;
          if(o.r!==undefined){
            const d2=dx*dx+dz*dz,l=o.r+BODY;if(d2>=l*l)continue;
            const r=Math.sqrt(d2);
            p.x=o.x+(r?dx*l/r:l);p.z=o.z+(r?dz*l/r:0);
          }else{
            const x=dx*o.c-dz*o.s,z=dx*o.s+dz*o.c;
            if(Math.abs(x)>=o.a+BODY||Math.abs(z)>=o.b+BODY)continue;
            let nx=x-clamp(x,-o.a,o.a),nz=z-clamp(z,-o.b,o.b);
            const d=nx*nx+nz*nz;
            if(d>=BODY*BODY-1e-10)continue;
            if(d>1e-12){
              const mul=BODY/Math.sqrt(d)-1;nx*=mul;nz*=mul;
            }else if(o.a-Math.abs(x)<o.b-Math.abs(z)){
              nx=(x<0?-1:1)*(o.a+BODY)-x;nz=0;
            }else{nz=(z<0?-1:1)*(o.b+BODY)-z;nx=0}
            p.x+=nx*o.c+nz*o.s;p.z+=-nx*o.s+nz*o.c;
          }
          moved=true;
        }
      }
      if(!moved)break;
    }
    return p;
  }
}
export function homeBarriers(barriers){
  const shape=(x,z,w,d,a=0)=>barriers.box(x,z,w,d,HOME-.25,HOME+3.1,a);
  for(const sign of [-1,1]){
    shape(sign*4.32,.25,.24,8.5);
    shape(sign*4.28,-5.17,.17,2.75);
    shape(sign*2.78,-3.8,3,.19);
    shape(sign*2.655,-3.49,2.56,.16);
  }
  shape(0,-6.447,8.64,.086);
  shape(-2.26,4.28,4,.16);shape(2.515,4.28,3.55,.16);
  shape(-2.89,1.533,1.88,2.226);shape(-1.57,2.373,.66,.541);
  shape(-2.61,2.748,3.2,.146);
  shape(-1.063,2.89,.11,.27);shape(-1.063,4.067,.11,.265);
  shape(3.88,2.15,.68,3.34);
  shape(3.858,-.98,.6875,2.59);
  shape(2.075,3.994,1.46,.43);
  shape(-3.93,-1.092,.604,2);
  shape(1.32,-1.11,1.14,.637,-.255);
  shape(2.336,-2.2,.735,.811,-.75);
  shape(-3.98,-5.225,.47,2.24);shape(3.98,-5.24,.47,2.22);
  for(const {x,z,radius} of windowPlants)barriers.post(x,z,radius,HOME-.4,HOME+1);
  for(const [x,z,r] of [[3.213,-2.905,.26],[-3.25,-5.806,.259],[3.49,-4.62,.25]])
    barriers.post(x,z,r,HOME-.4,HOME+1);
}
export class Player{
  constructor(camera,barriers){
    this.camera=camera;this.barriers=barriers;
    this.p=new Vector3();this.world=new Vector3();this.velocity=new Vector3();
    this.forward=new Vector3();this.up=new Vector3();
    this.flightQuat=new Quaternion();
    this.speed=0;this.distance=0;this.total=0;this.phase=0;this.sway=0;this.flight=false;
    this.reset();
  }
  reset(){
    this.p.set(...START);this.velocity.set(0,0,0);
    const portrait=1.-smooth(.54,1.32,this.camera.aspect||1);
    this.yaw=mix(startYaw,-.188,portrait);
    this.pitch=mix(startPitch,-.166,portrait);
    this.firstWalk={yaw:this.yaw,pitch:this.pitch};
    this.lean=1;this.stand=0;
    this.flight=false;this.sitting=true;this.eye=seatedEye;this.steps=0;
    this.distance=this.total=this.phase=this.sway=0;this.altitude=HOME;
    this.align(0,true);
  }
  get local(){return this.p.y>=HOME-.12&&this.p.y<HOME+3.2&&Math.abs(this.p.x)<7.2&&Math.abs(this.p.z)<11}
  get tangent(){
    const p=this.p;
    return this.local||(Math.abs(p.x-.23)<1.78&&p.z>7.986&&p.z<11.47&&p.y<HOME+.12);
  }
  // The dwelling has a tangent slab. Elsewhere angles and tangents vary continuously.
  align(dt=0,still=false){
    const p=this.p,h=this.eye;
    if(!this.flight){
      if(this.tangent){
        this.world.set(p.x+leanX*this.lean,p.y+h,p.z+leanZ*this.lean);
        this.flightQuat.identity();
      }
      else{toXYZ(p.x,p.y+h,p.z,this.world);groundQuat(p.x,this.flightQuat)}
    }
    const roll=still?0:.0045*this.sway*Math.cos(this.phase);
    aim.setFromEuler(yawPitch.set(this.pitch,this.yaw,roll));
    this.camera.quaternion.copy(this.flightQuat).multiply(aim);
    this.camera.position.copy(this.world);
    if(!still&&!this.flight&&this.sway>.001){
      const lateral=.016*this.sway*Math.sin(this.phase),vertical=-.017*this.sway*Math.cos(2*this.phase);
      this.camera.position.add(tmp.set(lateral*Math.cos(this.yaw),vertical,-lateral*Math.sin(this.yaw)).applyQuaternion(this.flightQuat));
    }
    this.camera.getWorldDirection(this.forward);
    this.up.set(0,1,0).applyQuaternion(this.camera.quaternion);
    this.camera.updateMatrixWorld();
  }
  look(dx,dy){
    if(dx||dy)this.firstWalk=null;
    this.yaw=wrap(this.yaw-dx,TAU);this.pitch=clamp(this.pitch-dy,-1.548,1.548);
  }
  pose([s,h,z],yaw,pitch,eye=EYE){
    this.lean=0;this.stand=1;this.firstWalk=null;
    this.p.set(s,h,z);this.yaw=yaw;this.pitch=pitch;this.eye=eye;this.sitting=false;
    this.sway=0;this.velocity.set(0,0,0);this.flight=false;this.align(0,true);
  }
  fly(on,world){
    if(on===this.flight)return true;
    this.lean=0;this.stand=1;this.firstWalk=null;
    this.velocity.set(0,0,0);this.sitting=false;
    if(on){
      this.flight=true;this.course=null;return true;
    }
    const ground=(x,z,y)=>world.surface?world.surface(x,z,y):world.height(x,z,Infinity);
    const down=toSHZ(this.world);
    const {x,y,z}=this.world;
    const level=down.y-.188;
    const available=ground(down.x,down.z,level);
    const tangent=y>HOME-.05&&available<HOME-.61&&
      ((Math.abs(x)<4.194&&z> -6.455&&z<4.38)||(Math.abs(x)<5.417&&z>=4.38&&z<8.13));
    const foot=tangent?new Vector3(x,HOME,z):new Vector3(down.x,available,down.z);
    const candidate=new Vector3();
    // If we are directly over a rail, chair or lamp, try the closest
    // clear space. Being over deep water never sends anyone back home.
    for(let i=0;i<=68;i++){
      const r=i===0?0:.159*Math.sqrt(i),theta=i*2.39996323;
      const s=wrap(foot.x+r*Math.sin(theta),C);
      const t=clamp(foot.z+r*Math.cos(theta),-L*.5+.4,L*.5-.4);
      let h=tangent?HOME:ground(s,t,level);
      if(!Number.isFinite(h)||h<-1.969||h>down.y+.15)continue;
      candidate.set(s,h,t);
      this.barriers.resolve(candidate,world.obstacles?.(candidate));
      if(tangent){
        if(candidate.z < -6.45||candidate.z>8.16||Math.abs(candidate.x)>(candidate.z>4.35?5.436:4.19))continue;
        if(candidate.z< -3.82)candidate.y-=.0095;
      }else{
        const landed=ground(candidate.x,candidate.z,level);
        if(landed<-1.969||!Number.isFinite(landed)||Math.abs(landed-h)>.162)continue;
        candidate.y=landed;
      }
      // Recheck after any push out of a building and an elevation change.
      tmp.copy(candidate);this.barriers.resolve(tmp,world.obstacles?.(candidate));
      if(tmp.distanceToSquared(candidate)>.0004)continue;
      this.flight=false;this.p.copy(candidate);this.eye=EYE;
      this.speed=0;this.sway=0;this.distance=0;this.align(0,true);return true;
    }
    return false;
  }
  tick(dt,input,world,reduce=false){
    this.distance=0;
    if(dt<=0){this.align(dt);return}
    dt=Math.min(dt,.1);
    const {x,z,run,vertical=0}=input;
    const scale=1/Math.max(1,Math.hypot(x,z,vertical));
    if(this.flight){
      const pose=toSHZ(this.world,this.p);
      const clearance=pose.y-world.height(pose.x,pose.z,pose.y);
      const fast=run?300:mix(6,62,smooth(0,220,clearance));
      // Forward and vertical controls can point almost the same way
      // when looking straight up. Bound their combined physical speed.
      const speed=input.slow?2.5:fast;
      v.set(x,0,z).applyQuaternion(this.camera.quaternion);
      v.add(tmp.set(0,vertical,0).applyQuaternion(this.flightQuat));
      v.multiplyScalar(Math.min(scale,1/Math.max(1,v.length())));
      // Ordinary local up reverses at the axis. Carry the course of an
      // uninterrupted gesture across the low-gravity core, independently
      // of the horizon. A turn, new input or release returns control.
      const course=this.course;
      if(course&&(x!==course.x||vertical!==course.vertical||z!==course.z||
        this.yaw!==course.yaw||this.pitch!==course.pitch))this.course=null;
      if(!this.course&&R-pose.y<380&&v.lengthSq()>.0001)
        this.course={x,vertical,z,yaw:this.yaw,pitch:this.pitch,direction:v.clone()};
      if(this.course)v.copy(this.course.direction);
      this.velocity.lerp(v.multiplyScalar(speed),1-Math.exp(-dt*(run?5:8)));
      this.world.addScaledVector(this.velocity,dt);
      toSHZ(this.world,pose);
      const min=Math.max(WATER,world.height(pose.x,pose.z,-Infinity))+.38;
      if(pose.y<min||Math.abs(pose.z)>L/2-.8){
        pose.y=Math.max(min,pose.y);pose.z=clamp(pose.z,-L/2+.8,L/2-.8);
        toXYZ(pose.x,pose.y,pose.z,this.world);
      }
      groundQuat(pose.x,aim);
      const distance=R-pose.y;
      const target=this.flightQuat.angleTo(aim);
      const rate=reduce?.3:.49;
      const amount=Math.min(dt*rate,target*(1-Math.exp(-dt*6)))*smooth(40,310,distance);
      if(amount>0)this.flightQuat.rotateTowards(aim,amount);
      this.sway=0;this.speed=this.velocity.length();this.align(dt);return;
    }
    if(Math.abs(x)+Math.abs(z)>.02)this.sitting=false;
    if(this.stand<1){
      if(!this.sitting)this.stand=reduce?1:Math.min(1,this.stand+dt/.93);
      const t=this.stand;
      // Shift the head over the supporting foot before extending the knees.
      this.lean=1.-smooth(0.,.672,t);
      this.eye=mix(seatedEye,EYE,t*t*t*(10.+t*(-15.+6.*t)));
    }else this.eye=damp(this.eye,EYE,reduce?38:5.8,dt);
    if(reduce||Math.abs(x)>.12||z>.02)this.firstWalk=null;
    const speed=(run?4.28:1.54)*scale*mix(.136,1.,smooth(.13,.87,this.stand));
    const c=Math.cos(this.yaw),s=Math.sin(this.yaw);
    v.set(x*c+z*s,0,z*c-x*s).multiplyScalar(speed);
    this.velocity.lerp(v,1-Math.exp(-(v.lengthSq()>.01?11:19)*dt));
    if(this.velocity.lengthSq()<.00001)this.velocity.set(0,0,0);
    // Keep each substep well below the body radius to hit even thin partitions.
    const count=Math.max(1,Math.ceil(this.velocity.length()*dt/.065));
    const p=this.p;
    for(let k=0;k<count;k++){
      const sx=p.x,sz=p.z,sy=p.y;
      const metric=this.tangent?1:Math.max(.1,1-p.y/R);
      p.x=wrap(sx+dt*this.velocity.x/(metric*count),C);p.z=clamp(sz+dt*this.velocity.z/count,-L*.5+.4,L*.5-.4);
      this.barriers.resolve(p,world.obstacles?.(p));
      if(!world.support(p,sx,sy,sz)){p.set(sx,sy,sz);continue}
      this.distance+=Math.hypot(wrap(p.x-sx,C)*metric,p.z-sz);
    }
    this.speed=this.distance/dt;this.total+=this.distance;
    // Let an uninterrupted first walk carry the gaze from the near light
    // on the floor to the river and then up the valley. Any look input,
    // turn back or side step immediately returns full manual direction.
    const first=this.firstWalk;
    if(first&&this.total>0.&&this.distance>0.){
      const rise=smooth(0.,1.98,this.total);
      const out=smooth(2.41,7.86,this.total);
      this.pitch=mix(first.pitch,-.025,rise)+out*.236;
      this.yaw=mix(first.yaw,-.037,out);
      if(this.total>=7.86||Math.abs(p.y-HOME)>.1)this.firstWalk=null;
    }
    this.phase+=Math.PI*this.distance/mix(STRIDE,RUN_STRIDE,smooth(1.7,4.1,this.speed));
    this.sway=damp(this.sway,reduce?0:Math.min(1.48,this.speed/1.54)*smooth(.4,1.,this.stand),14,dt);
    this.align(dt);
  }
}
