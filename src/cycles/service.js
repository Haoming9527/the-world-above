import {smooth,TAU} from '../base/space.js';

export const serviceAge=Object.freeze([.80,.97,.24,.54,.37,.71]);

// Store the broad wear in the shared vertex colours. These arcs are in
// the turned part's original UV frame, so the marks stay on the same
// rubber and paint during steering, pickup and changes of detail.
export function wheelDirt(r,tape,u,age,rear,right){
  // The rubber swatch starts at pixel 524. Both the sidewall and the
  // reflector tape use one full revolution, duplicated at the seam.
  const t=TAU*(1024*u-524)/232;
  const patch=age*6.7+(rear?1.57:0)+(right?0:2.8);
  const film=(.63+.54*age)*(1+.27*Math.cos(4*t-patch)+.19*Math.sin(13*t+patch));
  // A kerb scuffs a short section of the raised tape and the casing
  // beside it. The two faces of a tyre take different knocks.
  const rub=smooth(.963,.996,Math.cos(t-patch));
  if(tape)return .26*film+.29*rub;
  // A ring of road grime below the tape, above the rim's rolled edge.
  const bead=1-smooth(.313,.326,r);
  const shoulder=smooth(.329,.336,r);
  return (.083+.35*bead+.16*shoulder)*film+.135*rub*(1-bead);
}

export function guardDirt(x,y,flap,u,age,rear){
  const load=.61+.64*age;
  if(flap){
    const tide=1-smooth(.004,.051,y-(rear?.142:.093));
    return load*(.029+.19*tide+.046*smooth(.019,.026,x));
  }
  // The crown sheds water towards both rolled edges. On the trailing
  // end it collects behind the reflector and drains onto the mudflap.
  const t=(1024*u-12)/232;
  const end=(1-t)*(rear?1.29:1.08);
  const lip=smooth(.016,.031,x);
  const spray=1-smooth(.03,.49,end);
  const trace=1+.26*Math.sin(end*66+age*7)+.15*Math.cos(end*28-age*5);
  const rim=rear?1-smooth(.029,.062,Math.abs(end-.186)):0;
  return load*(.064*lip+spray*(.18+.12*lip)*trace+.13*rim);
}
