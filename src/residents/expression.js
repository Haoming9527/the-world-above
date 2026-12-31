import * as T from 'three';
import {clamp,fract,smooth} from '../base/space.js';

// Adjacent fixations share their endpoints. Each person has independent
// intervals and a brief saccade to the next point of regard.
function glance(t,phase,seed){
  const i=Math.floor(t);
  const change=smooth(.0,.042,fract(t));
  const a=Math.sin(i*seed+phase),b=Math.sin((i+1)*seed+phase);
  return a+change*(b-a);
}

// One short greeting for an approach. A visitor staying at the gate
// should see the hand settle rather than another wave on every circuit.
export function greeting(look,actor,time){
  if(actor.id!==63||!actor.service)return -1;
  const near=actor.greet||0;
  if(near<.04||time<look.waveStart)look.met=false;
  if(!look.met&&near>.26){
    look.waveStart=time;
    look.met=true;
  }
  const t=(time-look.waveStart)/1.87;
  return t>=0&&t<1?t:-1;
}

export function expression(out,look,time,actor,close,pressure=0){
  out.fill(0);
  if(!close)return 0;
  const seed=13.47*look.phase;
  const converse=actor.converse||actor.service;
  // At 3–5 s intervals with deterministic jitter. Closing and opening
  // speeds are deliberately different. The fully closed phase is short.
  const phase=(time/look.lids+look.phase*.91);
  const rest=.44+.29*Math.sin(Math.floor(phase)*1.96+seed);
  const blink=(fract(phase)-rest)*look.lids;
  let closure=smooth(.0,.065,blink)*(1-smooth(.075,.208,blink));
  const beat=time/look.breath;
  const t=(2.56+.51*Math.sin(seed))*beat+seed;
  const side=glance(t,seed,2.42),alt=glance(t+.002,.89*seed,3.64);
  const interest=.5+.5*Math.sin(4.2*beat+seed+.62*Math.sin(2.22*beat));
  const emphasis=(converse ? .96 : .43)*smooth(.135,.94,interest);
  const phrase=converse ? .14*Math.sin(15.6*time+seed+.6*Math.sin(24.5*time)):0.;
  out[0]=emphasis*(.81+.19*Math.sin(4.5*time+seed)+phrase)-.11;
  out[1]=.91*emphasis-.18+.145*Math.sin(6.283*beat+.79*seed);
  out[2]=(converse ? .047 : .083)*side+.003*Math.sin(time*17.+seed);
  out[3]=.032*alt-.018+(actor.service ? -.036 : 0);
  if(actor.brace){
    const notice=Math.abs(actor.brace);
    // Eyes lead the neck and stay on the incoming shoulder, rather than
    // continuing to scan shop fronts through the close pass.
    out[1]+=.18*notice;
    out[2]+=.093*actor.brace-.93*notice*out[2];
    out[3]+=notice*(-.037-.77*out[3]);
  }
  if(actor.cycle){
    const effort=smooth(1.3,6.2,actor.cycle.speed);
    out[0]=.69*out[0]+(.057+.079*effort)*Math.sin(beat*8.34+seed);
    out[1]=.74*out[1]-.08*effort;
    out[2]=clamp(.66*out[2]+.263*(actor.cycle.curvature||0),-.095,.095);
    out[3]=.70*out[3]-.019;
  }
  if(actor.id===63&&actor.service){
    const familiar=smooth(.06,.84,actor.greet||0);
    out[0]=.47*out[0]+.72*familiar;
    out[1]=.72*out[1]+.216*familiar;
    out[3]+=.031*familiar;
    // A slight narrowing during expiration. Preserve full blink closure
    // and convergence on the visitor.
    closure+=.113*pressure*(1-closure);
    out[1]+=(.062-.57*out[1])*pressure;
  }
  if((actor.id===55||actor.id===56)&&actor.matrix&&actor.carriage===false){
    const line=fract(.658*time+look.phase);
    out[0]*=.42;
    out[2]=.062-.118*line+.011*side+.108*smooth(.93,1.,line);
    out[3]=-.127+.018*alt;
    return clamp(closure-.97*out[3]*(1-closure),0,1);
  }
  return clamp(closure-.29*Math.min(0,out[3])*(1-closure),0,1);
}


// Turn the head about the neck joint in the current pose. Applying one
// rigid change to both dual quaternions keeps the shared pivot stationary.
const alignment=new T.Quaternion(),dual=new T.Quaternion();
const bind=new T.Vector3(),origin=new T.Vector3(),moved=new T.Vector3();
const turn=new T.Quaternion(),twist=new T.Euler(0,0,0,'YXZ');

// Aim the two corneas at the same physical point. Rotate the neck first,
// transferring any remaining error to the eye muscles. A raised head
// during a pause in reading releases the fixation and the convergence.
const inverted=new T.Matrix4();
const goal=new T.Vector3(),centre=new T.Vector3(),axis=new T.Vector3(),ray=new T.Vector3();
const target=new T.Vector3(),shift=new T.Vector3();
const desired=new T.Quaternion(),item=new T.Vector3();
// Staff lower their gaze once in each work cycle. The points coincide
// with the breakfast tray, pears, day book and case of grafts, measured
// relative to the respective counter position in the room.
const tasks={
  3:[.071,1.014,.902],5:[.025,1.056,1.132],
  51:[-.059,1.075,.889],53:[.091,1.052,.848]
};

function headFrame(pose){
  alignment.fromArray(pose,40);
  const norm=1./alignment.length();
  alignment.normalize();
  dual.fromArray(pose,44).multiply(alignment.conjugate());
  alignment.conjugate();
  centre.set(dual.x,dual.y,dual.z).multiplyScalar(2.*norm);
}
function aim(view,eye,time,phase,look,actor){
  const reading=!actor.service;
  let focus,participation,inspect=0.;
  if(reading){
    const parcel=actor.id===55;
    const row=.5+.5*Math.sin(.49*time+look.phase*6.28);
    goal.set((parcel?.0965:-.018)/(look.scale?.x??1),parcel?.8193:.7704,.725-.038*row);
    const down=-axis.set(0,0,1).applyQuaternion(alignment).y;
    focus=smooth(parcel?.347:.415,parcel?.467:.509,down);
    participation=(.93+.04*Math.cos(phase))*focus;
  }else{
    goal.copy(eye).applyMatrix4(inverted.copy(view).invert());
    const x=goal.x,z=goal.z-.096,up=goal.y-centre.y;
    const range=Math.hypot(x,z);
    const bearing=Math.atan2(x,z);
    const response=actor.id===63?(actor.recognition||0):0;
    const interest=(1.-smooth(2.26,4.23,range))*(1.-smooth(.31+.49*response,1.094+.29*response,Math.abs(bearing)))*
      (1.-smooth(.63,1.54,Math.abs(up)));
    focus=smooth(.12,.84,interest);
    const familiar=actor.id===63?smooth(.06,.82,actor.greet||0):0.;
    participation=interest*(.89+.04*familiar+(.083-.032*familiar)*Math.sin(phase));
    const station=tasks[actor.id];
    if(station){
      const clip=fract(time/(2.*look.breath)+look.phase);
      const beat=actor.id<8?.713:.741;
      inspect=1.-smooth(.037,.127,Math.abs(clip-beat));
      if(inspect>0.){
        item.fromArray(station);
        item.x/=look.scale?.x??1;
        const share=inspect/(inspect+(1.-inspect)*interest);
        goal.lerp(item,share);
        focus+=inspect*(1.-focus);
        participation+=inspect*(.955-participation);
      }
    }
  }
  if(focus<=.0001&&participation<=.0001)return -1.;
  // The eyes lie ahead of the neck pivot. For a given eye direction,
  // intersect the gaze with a sphere whose radius is the pivot-to-target
  // distance. The shortest arc to the target gives the exact head turn.
  target.subVectors(goal,origin);
  shift.subVectors(centre,origin);
  const depression=reading?.123:.124*inspect;
  axis.set(0,-Math.sin(depression),Math.cos(depression)).applyQuaternion(alignment);
  const proj=shift.dot(axis);
  const h=Math.sqrt(Math.max(.00001,proj*proj+target.lengthSq()-shift.lengthSq()))-proj;
  ray.copy(shift).addScaledVector(axis,h).normalize();
  desired.setFromUnitVectors(ray,target.normalize());
  const limit=reading?.324:.565;
  const weight=Math.min(participation,limit/Math.max(.001,2.*Math.acos(Math.min(1.,desired.w))));
  turn.identity().slerp(desired,weight);
  return focus;
}
function fixate(out,eyes,pose,actor,focus){
  const reading=!actor.service;
  if(reading)goal.x+=out[2]*.52;
  headFrame(pose);
  target.subVectors(goal,centre).applyQuaternion(alignment.conjugate());
  const sx=out[2],sy=out[3];
  for(let i=0;i<2;i++){
    ray.subVectors(target,eyes[i]).normalize();
    const s=1./Math.sqrt(Math.max(.01,.5+.5*ray.z));
    const x=ray.x*s+(reading?0.:.111*sx);
    const y=ray.y*s+(reading?.091*(sy+.127):.103*(sy+.05));
    out[2+2*i]=sx+(x-sx)*focus;
    out[3+2*i]=sy+(y-sy)*focus;
  }
  // Limit the conjugate movement and preserve the convergence.
  // Clamping each eye independently would flatten the depth at the
  // end of a long line or during a sideways glance.
  const x=out[4]-out[2],y=out[5]-out[3];
  out[4]=clamp(.5*x,-.088,.088);
  out[5]=clamp(.5*y,-.035,.035);
  out[2]=clamp(out[2]+.5*x,-.107+Math.abs(out[4]),.107-Math.abs(out[4]));
  out[3]=clamp(out[3]+.5*y,-.155+Math.abs(out[5]),.066-Math.abs(out[5]));
}

export function attend(signals,pose,model,view,eye,time,look,actor,d2){
  const staff=actor.service&&!actor.cycle;
  const reader=!actor.cycle&&(actor.id===55||actor.id===56)&&actor.matrix&&actor.carriage===false;
  const walk=actor.walk??(actor.travel?1:0);
  const guest=!staff&&actor.id===54&&actor.converse;
  if((!staff&&!reader&&!guest&&!actor.cycle&&walk<=0)||d2>490)return;
  const phase=look.phase*12.78+time/look.breath*4.2;
  let yaw=0.,pitch=0.,focus=0.;
  if(actor.cycle){
    // Look through a bend. A stopped rider checks the crossing before
    // departing. Counter-rotation of the head keeps the horizon quieter.
    const {speed:v,curvature:k=0}=actor.cycle;
    const scan=1.-smooth(.15,2.3,v);
    const side=Math.sin(.83*phase+.41*Math.cos(phase*1.51));
    yaw=clamp(k*Math.min(3.4,.71*v),-.34,.34)+(.066+.34*scan)*side**7;
    pitch=.021*Math.cos(1.28*phase)+.059*scan*Math.sin(phase*1.19);
  }else if(guest){
    const interest=.5+.5*Math.sin(phase+.21*Math.cos(1.13*phase));
    yaw=.13-.29*interest;
    pitch=.103+.258*interest;
    signals[3]-=.063*interest;
  }else if(staff||reader){
    bind.fromArray(model.joints[4]);
    alignment.fromArray(pose,32);
    const scale=1./alignment.length();
    alignment.normalize();
    dual.fromArray(pose,36).multiply(alignment.conjugate());
    moved.set(dual.x,dual.y,dual.z).multiplyScalar(2.*scale);
    origin.copy(bind).applyQuaternion(alignment.conjugate()).add(moved);
    headFrame(pose);
    centre.add(shift.lerpVectors(model.eyes[0],model.eyes[1],.5).applyQuaternion(alignment));
    focus=aim(view,eye,time,phase,look,actor);
    if(focus<0.)return;
  }else{
    const w=walk*(1.-smooth(196,484,d2))*(1-.93*Math.abs(actor.brace||0));
    const glance=Math.sin(.73*phase+.31*Math.cos(2.94*phase));
    yaw=w*(.039*Math.sin(phase)+.141*glance**5);
    pitch=w*(.014*Math.cos(phase*1.6)+.047*Math.sin(phase*.89)**4);
  }
  const level=actor.cycle&&!actor.cycle.trike ? .47*clamp(Math.atan(actor.cycle.speed**2*(actor.cycle.curvature||0)/9.80665),-.24,.24):0.;
  if(!staff&&!reader)turn.setFromEuler(twist.set(pitch,yaw,level,'YXZ'));
  bind.fromArray(model.joints[4]);
  for(let offset=32;offset<=40;offset+=8){
    alignment.fromArray(pose,offset);
    const scale=1./alignment.length();
    alignment.normalize();
    dual.fromArray(pose,offset+4).multiply(alignment.conjugate());
    alignment.conjugate();
    moved.set(dual.x,dual.y,dual.z).multiplyScalar(2.*scale);
    if(offset===32)origin.copy(bind).applyQuaternion(alignment).add(moved);
    moved.sub(origin).applyQuaternion(turn).add(origin);
    alignment.premultiply(turn).toArray(pose,offset);
    dual.set(.5*moved.x,.5*moved.y,.5*moved.z,0).multiply(alignment).toArray(pose,offset+4);
  }
  if(focus>0.)fixate(signals,model.eyes,pose,actor,focus);
}
