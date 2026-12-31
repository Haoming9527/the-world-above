import {Euler,Matrix4,Quaternion,Vector3,BufferAttribute} from 'three';
import {clamp,damp,mix,smooth} from '../base/space.js';
import {lampProjection,seatedPedal,setupRide,toe} from '../residents/pedal.js';
import {tailor} from './tailor.js';
import {bellGesture} from './bell.js';
import {slide,rollGrip} from './thumb.js';
import {WHEELBASE} from '../cycles/wheels.js';

// Nilo's rig was fitted to a 1:1 frame. Resident +Z points forward and
// the pose origin is 860 mm aft of the front hub. The player's model
// faces -Z, with its pivot halfway between the two contact patches.
const half=WHEELBASE*.5;
const seat=new Matrix4().makeScale(-1,1,-1).setPosition(0,0,.86-half);
const rear=new Matrix4().makeScale(-1,1,-1).setPosition(0,0,half);
const planted=seat.clone().multiply(new Matrix4().makeRotationZ(-.133));
const head=new Vector3(0,.742,.86-.168),axis=new Vector3(0,1,-.364).normalize();
const grip=new Vector3(),brace=new Quaternion();
const angles=new Euler(0,0,0,'YXZ');
const radians=Math.PI/180;
const wrist=new Quaternion(),twist=new Quaternion();
const q=new Quaternion(),dual=new Quaternion(),spine=new Quaternion(),orientation=new Quaternion();
const pivot=new Vector3(),translation=new Vector3(),position=new Vector3();
const rootPoint=new Vector3(),mid=new Vector3(),end=new Vector3(),pole=new Vector3();
const direction=new Vector3(),upper=new Vector3(),lower=new Vector3(),plane=new Vector3();
const x=new Vector3(),z=new Vector3(),basis=new Matrix4(),correct=new Matrix4();
const firstLeg=new Quaternion(),secondLeg=new Quaternion(),roll=new Quaternion();
const correction=new Quaternion(),fork=new Quaternion(),target=new Vector3();

// Work in bind space, exactly as the dual-quaternion skinning pass does.
// Quaternions from adjacent motion samples need their norm restored.
function read(data,i,out,rotation,base=0){
  const at=base+8*i;
  rotation.fromArray(data,at);
  const scale=2/rotation.length();
  rotation.normalize();
  dual.fromArray(data,at+4).multiply(rotation.conjugate());
  rotation.conjugate();
  return out.set(dual.x,dual.y,dual.z).multiplyScalar(scale);
}
function joint(data,joints,i,out,rotation,parent=i,base=0){
  read(data,parent,translation,rotation,base);
  return out.copy(joints[i]).applyQuaternion(rotation).add(translation);
}
function write(data,joints,i,point,r){
  if(r.w<0)r.set(-r.x,-r.y,-r.z,-r.w);
  translation.copy(joints[i]).applyQuaternion(r).negate().add(point);
  r.toArray(data,i*8);
  dual.set(.5*translation.x,.5*translation.y,.5*translation.z,0).multiply(r).toArray(data,i*8+4);
}

function frame(segment,normal,out){
  x.copy(segment).normalize();
  z.crossVectors(x,normal);
  return out.setFromRotationMatrix(basis.makeBasis(x,normal,z));
}

const fit=new WeakMap();
function dimensions(model){
  if(!fit.has(model)){
    const joints=model.joints.map(p=>new Vector3(...p));
    const limbs={};
    for(const i of [7,15,10,18]){
      const a=joints[i+1].clone().sub(joints[i]),b=joints[i+2].clone().sub(joints[i+1]);
      plane.crossVectors(a,b).normalize();
      limbs[i]={length:a.length(),distal:b.length(),a:a.normalize(),b:b.normalize(),
        upper:frame(a,plane,new Quaternion()).invert(),lower:frame(b,plane,new Quaternion()).invert()};
    }
    fit.set(model,{joints,limbs});
  }
  return fit.get(model);
}

// Circle of reachable elbows (or knees), biased by the rider's preferred
// bend direction. Keep upper arm twist aligned to the forearm plane.
function solve(data,fit,i,arm){
  const {joints,limbs}=fit,limb=limbs[i];
  const d=direction.subVectors(end,rootPoint).length();
  direction.multiplyScalar(1/d);
  const along=(limb.length**2-limb.distal**2+d*d)/(2*d);
  const offset=Math.sqrt(Math.max(0,limb.length**2-along*along));
  pole.addScaledVector(direction,-direction.dot(pole)).normalize();
  mid.copy(rootPoint).addScaledVector(direction,along).addScaledVector(pole,offset);
  upper.subVectors(mid,rootPoint).normalize();
  lower.subVectors(end,mid).normalize();
  if(arm){
    plane.crossVectors(upper,lower).normalize();
    frame(upper,plane,q).multiply(limb.upper);
    frame(lower,plane,orientation).multiply(limb.lower);
    // Pronation is spread along the forearm. Isolate rotation around
    // its long axis so the cuff needn't absorb the full turn by itself.
    read(data,i+2,translation,wrist);
    twist.copy(orientation).invert().premultiply(wrist);
    const spin=lower.dot(twist);
    twist.set(lower.x*spin,lower.y*spin,lower.z*spin,twist.w).normalize();
    orientation.premultiply(wrist.identity().slerp(twist,.73));
  }else{
    q.setFromUnitVectors(limb.a,upper);
    orientation.setFromUnitVectors(limb.b,lower);
  }
  write(data,joints,i,rootPoint,q);
  write(data,joints,i+1,mid,orientation);
}

function reach(data,fit,steer,eye=0,ring=0){
  const {joints}=fit;
  fork.setFromAxisAngle(axis,steer);
  for(const clavicle of [6,14]){
    const side=clavicle===6?1:-1;
    // Rotate the complete neutral grip, including the compressed palm
    // and thumb, with the fork. The traffic clips only cover ±.326 rad.
    const hand=clavicle+3;
    joint(data,joints,hand,end,q);
    if(!eye){
      // Let the left hand sit nearer the bell. The right hand rests
      // farther onto its pommel. Rotation about the grip keeps the pad
      // of each palm seated while giving each wrist its own extension.
      grip.set(.089*side,.020,-.099).normalize();
      brace.setFromAxisAngle(grip,side===1?rollGrip(ring):-.017);
      position.set(.218*side,1.083,.86-.223);
      end.sub(position).applyQuaternion(brace).add(position).addScaledVector(grip,side===1?slide(ring):.005);
      q.premultiply(brace);
      end.sub(head).applyQuaternion(fork).add(head);
      write(data,joints,hand,end,q.premultiply(fork));
    }
    joint(data,joints,clavicle,pivot,spine,3);
    q.setFromEuler(angles.set(0,(-side*9+17*steer)*radians,-side*2.7*radians)).multiply(spine);
    write(data,joints,clavicle,pivot,q);
    rootPoint.subVectors(joints[clavicle+1],joints[clavicle]).applyQuaternion(q).add(pivot);
    if(eye){
      // Place the shoulder below the near eye and reach farther around the
      // turn. Keep the same rigid hand and forearm transforms at the bars.
      const limb=fit.limbs[clavicle+1],length=limb.length+limb.distal;
      const d=Math.max(length*.655,Math.min(rootPoint.distanceTo(end),length*.956));
      direction.subVectors(rootPoint,end).normalize();
      rootPoint.copy(end).addScaledVector(direction,d);
      pole.set(mix(.01*side-.42*steer,.386*side-.1*steer,eye),-.8-.12*eye,-1+.86*eye);
    }else pole.set(.01*side-.42*steer,-.8,-1);
    solve(data,fit,clavicle+1,true);
  }
}

function footDown(data,model,fit,rest,road,body){
  const {joints}=fit,{motion}=model;
  const [start,count]=model.ride.motion.plant;
  const last=(start+count-1)*data.length;
  // Retain the actual stopped crank phase. The left foot swings clear
  // while the other shoe remains on its pedal, whichever way it stopped.
  for(let i=0;i<48;i++)data[i]+=rest*(motion[last+i]-data[i]);
  correct.copy(body).invert().multiply(road).multiply(planted);
  correction.setFromRotationMatrix(correct);
  joint(data,joints,12,end,firstLeg);
  joint(motion,joints,12,target,q,12,last).applyMatrix4(correct);
  const arc=Math.sin(Math.PI*rest);
  end.lerp(target,rest);
  end.x+=.079*arc;end.y+=.108*arc;
  firstLeg.slerp(q.premultiply(correction),rest);
  read(data,13,translation,secondLeg);
  read(motion,13,translation,q,last);
  secondLeg.slerp(q.premultiply(correction),rest);
  write(data,joints,12,end,firstLeg);
  position.subVectors(joints[13],joints[12]).applyQuaternion(firstLeg).add(end);
  write(data,joints,13,position,secondLeg);
  for(const i of [10,18]){
    joint(data,joints,i,rootPoint,q,0);
    if(i===18)joint(data,joints,20,end,q);
    pole.set(i===10?.227:-.227,0,1);
    solve(data,fit,i,false);
  }
}

// Share the original vertex streams so the cockpit keeps all articulated
// fingers, footwear, cuffs and fabric shading. Remove the head and collar
// in this view only. The complete body still casts its sun shadow.
function cockpitIndex(model){
  const {ids,finish}=model.attributes,src=model.indices[0].array;
  const visible=i=>{
    const bone=ids.getX(i),part=finish.getX(i)%16;
    return bone!==5&&(part!==0||bone>=8);
  };
  const dst=[];
  for(let i=0;i<src.length;i+=3){
    if(visible(src[i])&&visible(src[i+1])&&visible(src[i+2]))dst.push(src[i],src[i+1],src[i+2]);
  }
  return new BufferAttribute(new Uint16Array(dst),1);
}

export function createCharacter(app,root,index,vehicle,ground){
  const people=app.crowd?.people;
  const ride=setupRide(),cycle={speed:0,curvature:0};
  const signal=bellGesture();
  const character={id:0,cycle,ride,tailor,cockpitIndex,sample,update,cockpit,signal,first:false,coverage:1,brake:0};
  function cockpit(data,model){
    if(!nearEye)return;
    const fit=dimensions(model);
    // The lens sits below, and just behind, the rider's brow. Draw the
    // jacket from that viewpoint, keeping the collar behind the near plane.
    for(let i=1;i<=4;i++){
      joint(data,fit.joints,i,position,q);
      const t=nearEye*(i===1?.12:i===2?.51:1);
      position.z-=.335*t;
      position.y-=.15*t;
      write(data,fit.joints,i,position,q);
    }
    reach(data,fit,steer,nearEye);
  }
  let steer=0,rest=0,effort=0,thrust=0,bank=0,compression=0,nearEye=0;
  function update(state,dt){
    // The listener is muted in settings. Hold the spring until both
    // the hand and its matching sound can resume together.
    signal.update(state,app.ui?.busy?0:dt,app.time?.elapsed);
    if(!state.riding){
      people?.setCyclist(character,false);
      effort=thrust=bank=compression=character.brake=0;
      return;
    }
    character.brake=damp(character.brake,Number(!!state.braking),32,dt);
    ride.phase=-state.crank;
    state.leftPitch=-toe(ride.phase+Math.PI);
    state.rightPitch=-toe(ride.phase);
    state.saddleDrop=.024;
    steer=state.steer;
    rest=clamp(state.rest||0,0,1);
    cycle.speed=state.speed;
    cycle.curvature=Math.tan(steer)/WHEELBASE;
    ride.lamps=state.grounded?state.lamps||0:0;
    effort=damp(effort,(state.pedalling?.093:.042)*smooth(1,11,state.speed),4,dt);
    thrust=damp(thrust,state.pedalling?smooth(.4,3.5,state.speed):0,8,dt);
    bank=damp(bank,(state.lean||0)*(1-rest),15,dt);
    compression=Math.min(.091,compression+.027*(state.impact||0))*Math.exp(-10*dt);
    const blend=state.viewBlend??(state.third?1:0);
    character.first=state.hideRider??!state.third;
    character.keepHands=(state.mountBlend??1)>=.98;
    nearEye=1-smooth(.035,.116,blend);
    const visibility=character.first?1-smooth(.012,.058,blend):smooth(.116,.253,blend);
    character.coverage=visibility*smooth(.77,.98,state.mountBlend??1);
    people?.setCyclist(character,true);
  }
  function sample(data,model,mat,time){
    mat.multiplyMatrices(root.matrixWorld,seat);
    const fit=dimensions(model);
    seatedPedal(data,ride,model);
    if(rest>0)footDown(data,model,fit,rest,ground,mat);
    // The loaded pedal draws the opposite shoulder toward the grip.
    // Settle back into a slightly off-centre posture when freewheeling.
    const flex=effort+compression+.006*Math.sin(time*2)+.007*thrust*Math.sin(2*ride.phase);
    const yaw=-.022+.051*thrust*Math.cos(ride.phase)+.052*steer+.108*bank;
    const shift=.013+.054*thrust*Math.sin(ride.phase)-.035*steer+.013*rest-.18*bank;
    roll.setFromEuler(angles.set(flex,yaw,shift));
    joint(data,fit.joints,1,pivot,q);
    for(let i=1;i<=5;i++){
      joint(data,fit.joints,i,position,q).sub(pivot).applyQuaternion(roll).add(pivot);
      write(data,fit.joints,i,position,q.premultiply(roll));
    }
    tailor(model).thumb(signal,character.brake);
    reach(data,fit,steer,0,signal.reach);
    if(ride.lamps>0){
      ride.road.multiplyMatrices(ground,rear);
      ride.local.copy(ride.road).invert().multiply(root.matrixWorld).multiply(rear);
      lampProjection(ride,vehicle);
    }
  }
  return character;
}
