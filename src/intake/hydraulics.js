// The returns leave a vertical nozzle with radial speed v. During the
// short unconfined fall they conserve both inertial velocity components.
// The settling cell and nozzle rotate with the frame, so the plume lags.
import {R,OMEGA} from '../base/space.js';
import {H} from './works.js';

export const exit=1.492,water=.224,z0=6.07,offset=2.65;
const launchR=R-H-exit;
export const speed=1.13;
export function jet(t){
  const a=OMEGA*t,s=Math.sin(a),c=Math.cos(a);
  const x=launchR*(a*c-s)-speed*t*s;
  const y=exit+launchR*(1-c-a*s)-speed*t*c;
  // x and y above are local rectangular coordinates. Return intrinsic
  // arc and elevation so the terminal point exactly meets the free surface.
  return {
    x:R*Math.atan2(x,R-H-y),y:R-H-Math.hypot(x,R-H-y),
    speed:Math.hypot(speed+launchR*OMEGA*a,speed*a),
  };
}
let lo=0,hi=1;
for(let i=0;i<42;i++){
  const mid=(lo+hi)*.5;
  if(jet(mid).y>water)lo=mid;
  else hi=mid;
}
export const jetTime=(lo+hi)*.5,drift=jet(jetTime).x;
