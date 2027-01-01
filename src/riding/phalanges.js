import {Vector3,Quaternion} from 'three';
import {smooth} from '../base/space.js';

// A thumb in millimetres, expressed in the frame of the swept left
// grip. First metacarpal, proximal phalanx and distal phalanx. The
// angles are grip-specific, measured from the direction of the stem.
const proximal=29.6;
// Loosen the grip *under* the bar before abducting the metacarpal.
// The wrist hardly moves. The last part of the sweep is back towards
// the index finger with the broad face of the thumb against the lever.
const keys=[
  [20.914,-6.928,-39.966,.99,-.648,-.83,.745],
  [8,-8,-43,.5,-.455,-.171,.223],
  [-11,9,-50,.212,.183,.665,-.145],
  [-11.4,14,-44.8,.131,.178,.79,.054],
  [-11.83118,17.92315,-40.42893,.11764,.15779,.947,.34944]
];
const pushed=[-11.64265,18.85847,-40.67199,.23317,.1654,.948,.48];
function slope(a,b){return a*b>0?2*a*b/(a+b):0}
function parameter(t,pressure,i){
  if(t>=1)return (1-pressure)*keys[4][i]+pressure*pushed[i];
  const j=Math.floor(t*4),s=4*t-j;
  const a=keys[j][i],b=keys[j+1][i];
  const x=j?slope(a-keys[j-1][i],b-a):b-a;
  const y=j<3?slope(b-a,keys[j+2][i]-b):b-a;
  return a+s*s*(3-2*s)*(b-a)+(1-s)*s*((1-s)*x-s*y);
}

// Sections measured from the first knuckle. Width, nail side and
// opposing pad are independent. The nail reaches almost to the edge
// while the pad rolls over from much farther back. Values in mm.
const profile=[
  // s     half width    dorsal     palm
  [ 3.2,   14.5,        13.18,    13.84],
  [ 5.4,   14.1,        12.94,    13.75],
  [ 7.5,   13.74,       12.42,    13.48],
  [ 8.8,   13.52,       12.10,    13.34],
  [ 9.5,   13.51,       12.22,    13.39],
  [10.1,   13.45,       12.15,    13.32],
  [10.7,   13.16,       11.84,    13.08],
  [11.2,   12.4,        11.03,    12.55],
  [11.8,   11.96,       10.55,    12.11],
  [12.8,   11.79,       10.28,    11.90],
  [14.4,   11.58,        9.94,    11.68],
  [16.5,   11.12,        9.37,    11.34],
  [18.6,   10.54,        8.82,    10.98],
  [20.6,   10.30,        8.55,    10.61],
  [22.5,   10.12,        8.34,    10.29],
  [23.9,   10.01,        8.21,    10.03],
  [25.1,    9.95,        8.12,     9.85],
  [26.4,    9.90,        8.07,     9.74],
  [27.6,    9.86,        8.05,     9.67],
  [28.6,    9.82,        8.02,     9.62],
  [29.6,    9.75,        7.99,     9.58],
  [30.8,    9.66,        7.92,     9.61],
  [32,      9.56,        7.82,     9.69],
  [33.4,    9.41,        7.63,     9.80],
  [34.8,    9.24,        7.33,     9.93],
  [36.2,    9.06,        6.97,    10.03],
  [37.6,    8.89,        6.54,    10.07],
  [39,      8.79,        6.29,    10.08],
  [40.6,    8.7,         6.17,    10.04],
  [42.2,    8.61,        6.13,     9.91],
  [43.8,    8.49,        6.09,     9.63],
  [45.4,    8.32,        6.04,     9.12],
  [46.9,    8.07,        5.96,     8.41],
  [48.25,   7.78,        5.86,     7.40],
  [49.5,    7.41,        5.76,     6.17],
  [50.5,    6.85,        5.62,     4.84],
  [51.3,    6.09,        5.44,     3.48],
  [51.95,   5.09,        5.03,     2.16],
  [52.45,   3.93,        4.38,     1.05],
  [52.85,   2.58,        3.45,     -.09],
  [53.1,    0,           1.83,    -1.83]
];
export const rows=profile.map(r=>r[0]);
const sq=x=>x*x;
const down=new Vector3(0,-1,0),up=new Vector3(0,1,0),inward=new Vector3(-1,0,0);
const first=new Vector3(),last=new Vector3(),normal=new Vector3(),hinge=new Vector3();
const knuckle=new Vector3(),joint=new Vector3(),p=new Vector3(),q=new Quaternion();
const base=new Vector3(),along=new Vector3(),side=new Vector3(),axis=new Vector3();
export const seatRoll=reach=>.52-.37*reach;

export function poseThumb(reach,force){
  const param=i=>parameter(reach,force,i);
  const heel=new Vector3(24-2*reach,27,-65);
  knuckle.set(param(0),param(1),param(2)).sub(heel).setLength(42.6).add(heel);
  const a=param(3),tilt=param(4);
  first.set(-Math.cos(a)*Math.cos(tilt),Math.sin(tilt),Math.sin(a)*Math.cos(tilt));
  normal.crossVectors(first,up).normalize().applyAxisAngle(first,-param(5));
  hinge.crossVectors(normal,first).normalize();
  last.copy(first).applyAxisAngle(hinge,param(6));
  joint.copy(knuckle).addScaledVector(first,proximal);
  // Dorsal side of the opening starts near the rolled-back index web.
  axis.subVectors(knuckle,heel).normalize().lerp(first,.68).normalize();
  q.setFromUnitVectors(down,axis);
  base.copy(inward).applyAxisAngle(down,seatRoll(reach)).applyQuaternion(q);
  return knuckle;
}

export function section(s){
  const h=s-proximal;
  // Spread flexion around the joint without shearing the outer arc.
  const d=13.35,t=Math.max(0,Math.min(1,(h+d)/(2*d)));
  const bend=.8*t+.2*t*t*(3-2*t),wrap=smooth(0,19,s);
  const u=h>d?h:d*t*t*(.8+.2*t*(2-t));
  p.copy(knuckle).addScaledVector(first,s-u).addScaledVector(last,u);
  along.copy(first).lerp(last,bend).lerp(axis,1-wrap).normalize();
  side.crossVectors(base,along).normalize().lerp(hinge,smooth(0,29,s)).normalize();
  normal.crossVectors(along,side).normalize();
  side.crossVectors(normal,along);
  return {p,across:side,dorsal:normal};
}

const gauss=x=>Math.exp(-x*x);
// Build the unposed skin only once. Lateral nail folds, shallow
// dorsal creases and a broader pad follow the bone through every pose.
export function contour(j,c,h){
  const [s,w,top,pad]=profile[j];
  const t=10*Math.atan2(h,c);
  const a=s-23.85-.15*t-.009*t*t-.18*Math.sin(.63*t);
  const b=s-28.89-.16*t+.017*t*t+.23*Math.sin(.58*t+.15);
  // Creases fade out before reaching the sides. Keep a continuous
  // taper across the joint, even as the skin folds during flexion.
  const hollow=(.118*gauss(a/.93)+.144*gauss(b/1.08)-.042*gauss((a-2)/1.68))*
    gauss((t-1)/10.75);
  const flesh=smooth(10,26,s)*(1-smooth(47,53.1,s));
  // The extensor tendon sits on a flatter plane just before the
  // hinge. Relieve the edge above it without enlarging the joint.
  const facet=gauss((s-21.1-.09*t)/4.76)*gauss((t-5.6)/8.2);
  const side=h*(w-.35*hollow-.29*facet)*(1+.039*c*flesh+.021*h*flesh-.058*flesh);
  const r=(top+pad)*.5*(1-.038*flesh);
  let depth=top-r*(1-c)-c*hollow;
  depth-=.013*h*r*flesh+.39*flesh+.33*facet;
  // The nail is a curved plate with a recessed border and soft walls.
  const v=s-44.47,u=side+.13-.035*v;
  const d=6.4*(Math.pow((u/6.39)**4+(v/7.04)**4+.97*sq(u/6.39*v/7.04),.25)-1);
  const plate=top-.39*flesh+Math.sqrt(Math.max(0,11.4*11.4-u*u))-11.4;
  const blend=smooth(.04,.48,c)*(1-smooth(-.33,1.4,d));
  depth+=(plate-depth)*blend;
  depth+=smooth(.1,.65,c)*(.24*gauss((d-1.16)/.88)-.31*gauss((d-.19)/.57))*
    (1-smooth(50.7,52.5,s));
  return {side,depth};
}
