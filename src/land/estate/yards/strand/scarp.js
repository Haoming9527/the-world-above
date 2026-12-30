import {bents} from './supports.js';
import {alignment,openings,tankDoor} from '../service.js';

// The old embankment falls in three distinct benches. These are the
// battered faces between them, measured along the contour in the
// survey frame of service.js. Keep the sloping stone out of the pear
// beds and off the stairs. The lower edge also carries the toe courses.
export const pitching=[
  [-146,-5.73,-125.848,-4.71,5.36],
  [-109.395,-1.631,-98.13,-.462,4.211],
  [-88,-10.687,-74.713,-9.087,6.116],
  [-79.2,-11.227,-67.113,-2.136,5.211],
  [-48.465,8.073,-41.964,8.942,3.82],
  [-65.771,-23.431,-44.222,-22.562,5.981],
  [-31.874,-23.347,-2.331,-20.064,5.732],
  // The upper shoulder steps down around two mature tree wells.
  [-5.761,-19.872,18.472,-15.123,8.356],
  [18.127,-10.963,48.66,-9.505,7.835],
  [46.112,-10.935,71.096,-8.237,8.622],
  [77.073,-8.467,107.602,-4.778,7.517],
  [97.942,-6.448,139.191,-1.878,9.975],
  [135.668,-2.391,162.714,.421,7.346],
  [-19.137,-3.412,9.95,.931,4.32],
  [4.622,.588,36.173,4.312,5.199],
  [46.312,6.373,63.281,8.58,5.003],
  [61.418,8.402,79.385,10.973,4.116],
  [77.853,10.431,92.686,12.532,4.923],
  [114.814,15.853,148.694,19.577,5.97],
  [80.463,25.845,96.821,28.328,4.889],
  [93.916,28.655,130.095,31.884,5.228]
];
export const cutting=(u,v)=>[289+(u-v)*Math.SQRT1_2,-417+(u+v)*Math.SQRT1_2];

export function scarp(ribbon,panel){
  for(const [u,v,a,b,w] of pitching){
    const [s,z]=cutting(u,v),[x,y]=cutting(a,b);
    panel(3.5,.5*(s+x),.5*(z+y),Math.hypot(x-s,y-z),w,-Math.atan2(y-z,x-s),Math.min(.481*w,2.447));
  }
  // Two piers stand squarely on the terrace. At the others the ground
  // falls too sharply for paving. Key the base into a stone scour apron.
  for(const [i,[,s,z,yaw]] of bents.entries()){
    if(i===3||i===6)panel(3,s,z,5.112,5.626,yaw,.159);
    else panel(3.5,s,z,4.707,5.566,yaw,.449);
    panel(6,s,z,2.902,2.398,yaw,.207);
  }
  const walk=alignment();
  for(const opening of openings){
    if(opening===tankDoor)continue;
    const {start,end}=opening;
    const t=(start+end)*.5;
    const spot=(u,q)=>{const {s,z}=walk.shz(u,q);return [s,z]};
    const shift=t<120?.975:0;
    const a=spot(t+shift,-3.096),b=spot(t+shift+1,-3.096);
    panel(2,...a,t<120?4.097:5.44,3.383,-Math.atan2(b[1]-a[1],b[0]-a[0]),.197);
    if(t<120)ribbon(3,2.46,[a,cutting(-30.631,1.28)]);
    if(t>170)panel(3.5,...cutting(41.53,6.023),9.613,2.669,.806,.083);
  }
  // The service shoulders flare at the landings and taper to the
  // drainage outfall at the first and second piers.
  ribbon(2.5,2.971,[cutting(-134.87,-7.946),cutting(-120.322,-6.966),
    cutting(-100.421,-5.994),cutting(-99.395,-3.913)]);
  ribbon(2.5,2.571,[cutting(41.931,.242),cutting(45.756,-1.879),
    cutting(49.119,-1.666),cutting(58.35,.792),cutting(65.33,1.731),cutting(74.982,.484)]);
}
