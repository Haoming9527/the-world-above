import {Vector3} from 'three';
import {clamp,smooth} from '../base/space.js';

// Same spindle and short oval thumb piece as the original city cycles.
// Keep these in the steering frame, in metres relative to the front hub.
export const spindle=new Vector3(-.133,1.085,.167);
export const paddle=[-.167,1.092,.190],radii=[.007,.006,.012];
export const stroke=.115;
export const touch=.252,trip=.316,returnAt=.338,release=.414,end=.693;
// For another tap, let the thumb come back out beside the lever.
// Smoothstep is symmetric, so replaying from half reach is continuous.
export const rearm=(release+end)*.5;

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
      if(age<rearm)waiting=true;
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
      if(waiting&&next>=rearm){
        gather(age,rearm);
        waiting=false;age=touch*.5;dt=next-rearm;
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
