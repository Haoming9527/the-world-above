import {Vector3} from 'three';
import {clamp,smooth} from '../base/space.js';
import {F,Y,shift} from '../cycles/workshop.js';
import {joints} from '../civic/articulation.js';

export const spindle=new Vector3(-.133,1.085,.167);
export const paddle=[-.188,1.103,.221],face=new Vector3(-.45,.40,.815).normalize();
export const stroke=.115;
const touch=.125,trip=.181,returnAt=.202,release=.277,end=.492;

// Replace just the brass stamping in the close draw. The fleet uses
// the original, cheaper shell with the very same mounting dimensions.
export function onDome(position,uv,i){
  const h=position.getY(i)-spindle.y;
  return h>.005&&h<.029&&Math.floor(uv.getX(i)*4)===2&&Math.floor(uv.getY(i)*4)===2&&
    Math.hypot(position.getX(i)-spindle.x,position.getZ(i)-spindle.z)<.028;
}

// Thumb, paddle, the sound emitter and nearby walkers use one clock.
// Queue a second tap without snapping the wrist back between strokes.
export function bellGesture(){
  let last=0,age=end,waiting=false;
  const motion={reach:0,turn:0,pressure:0,cloth:0,update};
  const reachAt=t=>smooth(0,touch,t)*(1-smooth(release,end,t));
  // The cuff follows the wrist directly. Slack farther up the forearm
  // takes a few frames to gather and settle. Integrate the moving target
  // over simulation time so short taps survive a long display interval.
  function gather(from,to){
    const n=Math.ceil((to-from)*240);
    if(n<=0)return;
    const step=(to-from)/n,gain=1-Math.exp(-step/.041);
    for(let i=0;i<n;i++)motion.cloth+=gain*(reachAt(from+(i+.5)*step)-motion.cloth);
  }
  function update(state,dt,now){
    const count=state.bell??0;
    if(!state.riding||count<last){
      age=end;waiting=false;motion.cloth=0;
      state.strikes=0;
    }else if(count>last){
      if(age<release)waiting=true;
      else age=touch*clamp((end-age)/(end-release),0,1);
      if(count>last+1)waiting=true;
    }
    last=count;
    while(age<end&&dt>0){
      const next=age+dt;
      if(age<trip&&next>=trip){
        state.strikes=(state.strikes??0)+1;
        state.lastRing=now;
      }
      if(waiting&&next>=release){
        gather(age,release);
        waiting=false;age=touch;dt=next-release;
      }else{
        gather(age,Math.min(end,next));
        dt=Math.max(0,next-end);
        age=Math.min(end,next);
        break;
      }
    }
    if(age===end&&motion.cloth>0){
      motion.cloth*=Math.exp(-dt/.041);
      if(motion.cloth<.0005)motion.cloth=0;
    }
    motion.reach=reachAt(age);
    motion.turn=-stroke*smooth(touch,trip,age)*(1-smooth(returnAt,release,age));
    motion.pressure=-motion.turn/stroke;
  }
  return motion;
}

// Short push-button extension for the swept bars. The elbow picks up the
// steel arm under the brass dome. The face is knurled across the direction
// of travel so a wet thumb can still work the spring.
export function bellHardware(g,trigger){
  g.section(joints.steer);
  const base=spindle.toArray();
  const axis=new Vector3(-1,.17,.24).normalize().toArray();
  g.turn(F.black,shift(base,0,-.023,.001),axis,[
    [-.008,.0113],[-.007,.014],[-.0055,.0146],[.0055,.0146],[.007,.014],[.008,.0113]
  ],20);
  g.turn(F.steel,base,Y,[[-.005,.0177],[-.0045,.0184],[-.0026,.0184],[-.002,.0177]],24);
  // Drawn brass, 54 mm across. Roll the edge back under the lip and
  // seat the existing screw in a shallow recess at the apex. Turn the
  // grain along the profile so the machining follows each latitude.
  g.turn(F.brass,base,Y,[
    [.0067,.014,.63],[.0061,.0248,.64],[.0056,.0261,.81],[.0058,.02675],
    [.0064,.0271],[.0071,.0272],[.0078,.027],[.0083,.02665],
    [.0104,.02634],[.0128,.02587],[.0154,.02511],[.0178,.02398],
    [.0202,.02226],[.0224,.02015],[.0242,.01762],[.02575,.01437],
    [.02694,.01129],[.02775,.0075],[.028,.00575],[.02798,.0044],
    [.02764,.00378,.81],[.02734,.00338,.61],[.02723,.0016,.53]
  ],56);
  g.section(trigger);
  const elbow=shift(base,-.034,.007,.023);
  const n=face.toArray();
  const at=d=>paddle.map((v,i)=>v+d*n[i]);
  g.wire(F.black,[elbow,[-.175,1.095,.198],[-.182,1.1,.208],at(-.004)],.00285,10,10);
  g.barrel(F.black,elbow,Y,.0042,.0078,16);
  g.bolt(shift(elbow,0,.0038),Y,.00265,F.nickel);
  g.turn(F.steel,paddle,n,[[-.006,.003],[-.004,.006],[-.004,.008],[-.0035,.009],[-.001,.009]],20);
  g.turn(F.matte,paddle,n,[
    [-.003,.0084],[-.0027,.0099],[-.002,.01035],[.002,.01035],[.0036,.0097],[.004,.0083]
  ],24);
  g.disc(F.matte,at(.004),n,.0083,24);
  const across=new Vector3().crossVectors(face,new Vector3(0,1,0)).normalize();
  const up=new Vector3().crossVectors(across,face);
  for(let k=-3;k<=3;k++){
    const y=.0021*k,w=Math.sqrt(.008**2-y*y);
    const p=new Vector3(...at(.00393)).addScaledVector(up,y);
    g.pipe(F.rubber,p.clone().addScaledVector(across,-w).toArray(),
      p.addScaledVector(across,w).toArray(),.00045,7,.00045,true);
  }
}
