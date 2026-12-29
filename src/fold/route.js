// Coordinates in the cylinder chart. Stations t increase toward the north
// bank, x runs across the footway and h is elevation above the quay datum.
import {clamp,mix,smooth,toXYZ} from '../base/space.js';

export const S=82.667, SOUTH=-132, LENGTH=200, HALF=2.82;
export const sides=[-1,1], station=z=>SOUTH-z, Z=t=>SOUTH-t;
export const name='Spindle Bridge';
export const arcStart=46, arcEnd=154;

const run=.0828;
const crestSlope=.0216;
const tangent=.119+(49-1.5)*run;
const shoulder=tangent+6*(run+crestSlope);

// Ease onto the two gradients at the abutments. The upper transition
// ends tangent to the parabolic crown over the navigation channel.
export function grade(t){
  const a=clamp(Math.min(t,LENGTH-t),0,100);
  // Recess the first five boards beneath the southern coping. A short
  // bearing plate eases back onto the approach at the same tangent.
  if(t<1.4&&t>=0){
    const step=.534,raise=.00872,end=6*raise/(run*step);
    if(t<step)return .119+raise*smooth(0,step,t);
    if(t<end)return .119+raise+run*end/(6*(end-step))*(t-step)**2;
  }
  if(a<3)return .119+run*a*a/6;
  if(a<=49)return .119+run*(a-1.5);
  if(a<=61){
    const b=a-49;
    return tangent+b*(run+(crestSlope-run)*b/24);
  }
  const d=a-61;
  return shoulder+d*crestSlope*(1-d/78);
}

export function ground(t,x=0){
  const drain=.011*(x/HALF)**2;
  return grade(t)-drain*smooth(0,3,Math.min(t,LENGTH-t));
}
export const position=(t,x,y=0,v)=>toXYZ(S+x,ground(t,x)+y,Z(t),v);
export const absolute=(t,x,h,v)=>toXYZ(S+x,h,Z(t),v);
export function stations(a,b,step) {
  const n=Math.ceil((b-a)/step-1.e-8);
  return Array.from({length:n+1},(_,i)=>mix(a,b,i/n));
}
// Refine the lips and vertical transitions. On a straight approach
// metre-long subdivisions would all be coplanar.
export function profileSteps(distant=false,edge=false){
  const sequence=[[.534,.13],[1.2,.115],[3,.27],[35.5,5.5],[45.1,edge?.738:5],
    [46,1],[49,3],[61,.75],[100,2.05],[139,2.05],[151,.75],[154,3],
    [154.9,1],[164.5,edge?.738:5],[197,5.5],[200,.27]];
  const rows=[0];
  for(const [t,step] of sequence){
    const size=distant?Math.max(2.67,step*2.27):step;
    rows.push(...stations(rows.at(-1),t,size).slice(1));
  }
  return rows;
}
export function deckSteps(step) {
  const rows=[0];
  for(const t of [3,46,49,61,100,139,151,154,197,200]){
    const a=rows.at(-1);
    rows.push(...stations(a,t,step).slice(1));
  }
  return rows;
}

// Keep the collision envelope in the same datum and stations as the mesh.
// The solid floor also accepts a landing from free flight.
export function registerBridge({ward:{access},barriers}){
  access.register(S-HALF-.04,S+HALF+.04,Z(LENGTH),Z(0),
    (s,z)=>ground(station(z),s-S),name,'wood',2);
  const rows=deckSteps(2);
  for(let i=1;i<rows.length;i++){
    const a=rows[i-1],b=rows[i],m=.5*(a+b),len=b-a;
    const low=Math.min(grade(a),grade(b)),high=Math.max(grade(a),grade(b));
    for(const side of sides){
      barriers.box(S+side*(HALF+.194),Z(m),.388,len+.001,low-.304,high+1.214);
    }
    barriers.box(S,Z(m),2*HALF,len,low-.267,low-.074);
  }
}

