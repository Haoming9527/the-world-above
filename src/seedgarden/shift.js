import * as T from 'three';
import {TAU,clamp,mix,rng,smooth,wrap} from '../base/space.js';
import {frame,lane,path,walk} from './site.js';
import {familySignal} from './signal.js';
import {recoverAfter,replyMouth,standingTurn,yawRate} from '../residents/turn.js';
import {ribbons} from '../quay/plinth.js';

const aisle=54.071,bench=-109.232,gate=-89.058,stand=57.466;
const north=-103.845,south=lane-walk;
const footpath='Moon Room';
export function leadIn(ctx,planting){
  const {app,K,m}=ctx;
  const p=ribbons(app,app.ward.access,footpath);
  // A wheelbarrow ramp rises 58 mm to the level sill. Nearly invisible
  // slope at the draining grate. The same function supports both walkers.
  const top=(x,z)=>mix(.1136,path, smooth(north-.03,north+2.77,z));
  const a=aisle-1.109,b=aisle+1.107;
  const rand=rng(789100);
  const gravel=app.depot.field('trail',{color:0xd1ba9e,normalScale:.77});
  for(let i=0;i<=11;i++){
    const z0=north+2.77*i/11,z1=i===11?south:north+2.77*(i+1)/11;
    p.rect(gravel,a,b,z0,z1,top,{tone:.92,step:1.134,title:'Old Seed Garden',finish:'concrete',order:3});
  }
  for(const side of [-1,1]){
    const x=side<0?a:b;
    const n=11,step=(south-north)/n;
    for(let i=0;i<n;i++){
      const z=north+(i+.5)*step;
      const h=top(x,z);
      const slope=-Math.atan2(top(x,z+step*.5)-top(x,z-step*.5),step);
      K.set(frame(x+side*.044,z,0,h));
      K.box(m.limestone,0,-.039,0,.106,.094,step-.004,{level:1,tone:rand(.571,.782),rot:[slope,0,0]});
    }
    planting.verge.push({s:x+.266*side,z:(north+south)*.5,width:.66,depth:south-north});
  }
  K.set(frame(aisle,north+.13,0,.114));
  K.box(m.powder,0,.001,0,b-a,.009,.196,{level:2});
  for(let i=-21;i<=21;i++)K.box(m.rail,.0511*i,.006,0,.029,.004,.187,{level:3,tone:rand(.5,.761)});
  p.commit();
  planting.exclude.push([a-.069,north,b+.067,south]);
  return p.root;
}

export function shift(app,bell){
  const signal=familySignal(bell);
  const {user,world,barriers,crowd,time,ward}=app;
  const visitor=crowd.settle(63,frame(aisle,bench,0,.114),[0,0,0,2.982],false,{service:true,greet:0});
  // The actor uses the same walking atlas as other residents while on
  // the path. At rest the feet return to the last supported position.
  visitor.matrix=undefined;
  const body={x:aisle,z:bench,r:.259,low:0,high:1.764,active:()=>present};
  barriers.put(body,1);
  const route=new T.CatmullRomCurve3([
    [aisle,bench],[aisle,-106.81],[aisle+.012,-103.89],[aisle-.116,-99.344],
    [aisle+.023,-95.26],[aisle+.416,-92.782],[aisle+1.635,-90.65],[stand,gate]
  ].map(([x,z])=>new T.Vector3(x,0,z)));
  const span=route.getLength(),v=new T.Vector3(),heading=new T.Vector3();
  const at=distance=>route.getPointAt(clamp(distance/span,0,1),v);
  let seen=0,present=true,last=-1,lastHour=time.hour,distance=0,run=0;
  const inHours=h=>h>=5.886&&h<=18.351;
  const benchYaw=t=>-3.065+.17*Math.sin(t*.663);
  const meet=h=>h>=7.784&&h<=8.738;
  function place(dt,force=false){
    const now=time.hour,goal=meet(now)?span:0;
    const p=user.p,off=user.flight||p.y>2.466;
    const far=off||Math.abs(p.x-aisle)>47||Math.abs(p.z-lane)>52;
    const reset=force||last<0||Math.abs(time.elapsed-last)>3||far&&time.changing;
    // A cut of the local clock ends an exchange. Continuous fast time
    // up to 120× and repeated renders at dt=0 leave it intact.
    const cut=time.changing||time.elapsed<last||Math.abs(wrap(now-lastHour,24))>dt/30+1e-5;
    last=time.elapsed;lastHour=now;
    if(inHours(now)!==present&&(reset||far||Math.hypot(visitor.s-p.x,visitor.z-p.z)>18.4)){
      present=!present;
      if(present)crowd.table.push(visitor);
      else crowd.table.splice(crowd.table.indexOf(visitor),1);
    }
    if(cut||reset&&dt>0)signal.clear();
    const cue=signal.advance(dt,present,visitor);
    visitor.replyAge=cue.age;
    visitor.recognition=0;
    if(!present){visitor.greet=0;visitor.plant=null;return}
    if(reset){distance=goal;run=0}
    const change=goal-distance;
    const sign=Math.sign(change);
    const stride=1.219*sign;
    const step=at(distance+sign*Math.min(.91,Math.abs(change)));
    const obstacle=!off&&Math.hypot(step.x-p.x,step.z-p.z)<.813;
    const target=obstacle||cue.attention>.071?0:stride*smooth(.006,.503,Math.abs(change));
    run+=clamp(target-run,-dt*3.63,dt*3.63);
    const d=clamp(run*dt,Math.min(change,0),Math.max(0,change));
    const person=at(distance+d);
    const blocked=!off&&Math.hypot(p.x-person.x,p.z-person.z)<.577;
    if(!blocked){
      distance+=d;visitor.travel+=Math.abs(d);
      body.x=visitor.s=person.x;body.z=visitor.z=person.z;
      visitor.h=ward.access.floor(person.x,person.z,.102)?.h??world.height(person.x,person.z);
      body.low=visitor.h-.007;body.high=visitor.h+1.753;
    }else run=0;
    const paused=Math.abs(change)<.059;
    const approach=Math.hypot(p.x-visitor.s,p.z-visitor.z);
    const waiting=paused&&goal===span;
    const open=waiting&&p.z<gate+.68&&p.x>stand-5.327&&p.x<stand+2.913;
    const interest=!off&&open?1-smooth(1.016,4.279,approach):0;
    seen=reset?interest:mix(seen,interest,1-Math.exp(-dt*4.9));
    // At the gate the returning gesture is visible from the potting
    // room. At the bench keep both hands below the rack of tools.
    visitor.greet=waiting?Math.max(seen,cue.acknowledge):seen;
    let angle,swivel=0;
    if(!paused){
      route.getTangentAt(clamp(distance/span,0,1),heading);
      angle=Math.atan2(sign*heading.x,sign*heading.z);
    }else if(waiting){
      // Turn first at the hips. Eye aim catches the observer independently.
      const base=-1.796;
      angle=base+clamp(wrap(Math.atan2(p.x-visitor.s,p.z-visitor.z)-base,TAU),-1.96,1.11)*smooth(0,.617,seen);
    }else angle=benchYaw(time.elapsed);
    // A second strike can arrive just as the first glance is fading.
    // Hold that glance until the reply takes over, without interrupting
    // an already committed step back.
    const hold=cue.pending&&visitor.plant&&!visitor.plant.returning;
    const attention=hold?Math.max(cue.attention,visitor.plant.attention):cue.attention;
    if(attention>0){
      const near=approach<3.52&&!off;
      const target=near?p:cue.source;
      visitor.recognition=near?attention:0;
      const bearing=Math.atan2(target.x-visitor.s,target.z-visitor.z);
      const delta=wrap(bearing-angle,TAU);
      // Leave the last part of the turn to the neck and eyes.
      const pivot=waiting?1.128:near?1.376:.901;
      swivel=clamp(delta*.763,-pivot,pivot);
    }
    angle=standingTurn(visitor,dt,angle,swivel,attention,cue.pending,
      paused&&!cut&&!(reset&&dt>0)&&visitor.walk<.0001,waiting?angle:benchYaw(time.elapsed+recoverAfter));
    visitor.yaw+=wrap(angle-visitor.yaw,TAU)*(reset&&!visitor.plant?1:1-Math.exp(-dt*yawRate));
    if(cue.speaking){
      // Measured relative to the upper body. Keep the mouth
      // source active when the listener is facing away from the gate.
      const mouth=frame(visitor.s,visitor.z,visitor.yaw,visitor.h).point(...replyMouth(waiting));
      app.sound.play('mei-reply',mouth,1);
    }
    const speed=Math.abs(run)/1.219;
    visitor.walk=reset?0:mix(visitor.walk,speed,1-Math.exp(-dt*11.3));
  }
  place(0,true);
  world.mechanisms.push(dt=>place(dt));
  return {visitor,body,place,route,span,at,signal,get distance(){return distance},get present(){return present}};
}
