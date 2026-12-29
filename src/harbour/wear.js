import {clamp,smooth} from '../base/space.js';
import {rainBeds} from './avenue.js';
import {stair,ramp} from './plan.js';

const bell=t=>1/(1+t*t)**2;
const mid=(a,b)=>(a+b)*.5;
const queue=mid(stair.a,stair.b),access=mid(ramp.b,ramp.e);

// The busiest two cycle runs turn inland near the old stair. Distances
// follow the tangent arcs of Market morning and Doors in citylife/lines.
// Distinguish the broad aggregate darkened by many soles from the narrower
// track of rolling rubber. No paint or shadow is stamped into the stone.
function track(x,z,tangent,drive,radius){
  const a=x-(tangent+radius),b=z-(drive+radius);
  if(a>0)return Math.abs(b+radius);
  if(b>0)return Math.abs(a+radius);
  return Math.abs(Math.hypot(a,b)-radius);
}

// Condensate follows the stone joints to the open slots. Repeated washing
// at the fountain cools the paving below its outlet. A little finer dust
// survives along the still-sheltered edge of each cistern cover.
const pits=rainBeds.filter(({s})=>s> -52&&s<64);
const taps=pits.filter(p=>p.fixture==='fountain');

export function passageWear(x,z){
  if(x< -49||x>60||z> -111)return 1;
  const weight=smooth(-49,-32,x)*smooth(60,48,x)*smooth(-111,-117,z);
  const grain=Math.sin(1.147*x-.397*z)*Math.cos(.671*x+.877*z);
  const fleck=Math.cos(3.119*x-2.43*z)*Math.sin(3.471*z+.781*x);
  const worn=.841+.134*grain+.097*fleck;
  // Pairs of cycle lanes, one turning west and one east.
  const tire=Math.min(track(-x,z,1.491,-126.236,5.809),track(x,z,1.639,-126.571,5.729));
  const rubber=bell(tire/(.483+.07*grain));
  const landing=smooth(-124.4,-131.8,z);
  const steps=bell((x-queue+.37*(1-landing)+.062*grain)/(2.668-1.23*landing));
  const wheels=bell((x-access+(z+132)*.14)/1.686);
  const shore=bell((z+130.7+.156*Math.sin(x*.263))/.99);
  const traders=bell((z+125.137+.086*grain)/1.123);
  let wash=0;
  if(z> -124.32){
    for(const {s,w,z:c,d} of pits){
      if(Math.abs(s-x)>w*.5+2.1)continue;
      const pad=Math.hypot(Math.max(0,Math.abs(s-x)-w*.5),Math.max(0,Math.abs(c-z)-d*.5));
      wash=Math.max(wash,.29*bell(pad/(.553+.082*grain)));
    }
    for(const {spot,sign,z:c} of taps){
      const tap=spot-sign*.081;
      const wet=Math.hypot((x-tap-.119*grain)/.742,(z-c-.173)/1.16);
      wash=Math.max(wash,.41*bell(wet));
    }
  }
  const path=Math.max(.224*steps,.216*wheels,.124*traders,.11*shore)+.166*rubber;
  return clamp(1+weight*(.035*grain+.041*fleck-worn*(wash+path)),.501,1.086);
}
