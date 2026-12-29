import {shz,pi,half} from './paving.js';
// Set out along the house front. Yaw zero looks down the axial valley.
// The long axis of each block runs from left to right in the entry court.
// format: house, family, s, z, yaw, bay pitch, bays, depth, occupied floors.
const houses=[
  ['Wren Works','loft',-200.63,-102.02,.04,4.53,7,12.77,3],
  ['Salt Box','store',-186.691,-72.38,half,3.998,5,11.15,4],
  ['The Locks','loft',-206.247,-72.711,-half-.151,4.111,5,10.817,2],
  ['Tern Gallery','screen',106.741,-105.44,-pi+.067,4.562,6,11.802,5],
  ['Lantern','screen',98.67,-76.913,-half,4.119,6,11.152,4],
  ['Marker House','loft',131.715,-78.813,.234,4.174,6,12.587,6],
  ['Ribbon Row','store',-192.81,-19.629,half,4.12,7,12.127,3],
  ['Cutter Terrace','store',-147.577,-29.213,0,4.241,8,10.614,4],
  ['Mill Court','store',-146.04,-9.818,pi,4.191,8,10.391,3],
  ['Wax House','screen',-105.332,-19.439,half,4.103,7,12.761,6],
  ['Pollen','screen',-85.183,-19.439,-half,4.067,7,10.864,5],
  ['The Reeds','loft',-53.955,-19.661,half,4.026,7,14.106,7],
  ['Brass Court','loft',48.891,-18.244,-half,4.282,6,11.489,5],
  ['Ink House','screen',96.443,-16.845,-half,4.151,6,11.345,3],

  ['Wilder Steps','screen',-193.713,29.969,-half+.079,4.267,9,14.337,5],
  ['Post Cottages','store',-147.241,19.629,.041,4.392,8,10.863,2],
  ['Sparrow','loft',-145.851,46.061,pi+.035,4.721,7,12.581,4],
  ['Rain Bird','screen',-94.247,20.717,0,4.364,7,12.376,6],
  ['High Water','beacon',-92.143,45.081,pi,4.289,5,16.16,15],
  ['Jasmine Walk','screen',-53.514,31.418,half,4.297,8,12.91,5],
  ['Little Quay','store',-30.489,38.213,-half,4.337,7,11.407,3],
  ['Myrtle','loft',-11.629,38.681,half,4.17,7,11.308,4],
  ['Olive Row','screen',18.873,38.19,-half,4.43,7,11.606,3],
  ['Lever House','screen',46.627,27.034,0,4.367,7,11.96,8],
  ['Thimble','loft',61.566,46.46,pi+.048,4.564,5,12.846,4],
  ['New Keys','beacon',97.733,23.052,-half,4.027,5,14.866,10],
  ['Kite Exchange','loft',99.169,44.171,0,3.937,5,10.473,3],
  ['Pool Road','store',123.412,42.092,pi-.135,4.226,5,9.186,2],

  ['Chestnut','store',-57.678,83.376,.018,4.411,7,11.043,3],
  ['South Steps','store',-24.287,92.522,half-.039,4.145,8,11.731,3],
  ['Another Spring','screen',-43.224,117.42,pi-.101,4.78,8,11.264,5],
  ['Seed Exchange','loft',23.384,90.369,-half-.184,4.144,8,13.462,5],
  ['East Field','screen',56.517,81.828,0,4.302,8,12.259,4],
  ['Linden','screen',53.174,108.114,pi+.108,4.301,7,12.429,3],
  ['White Cloud','loft',91.105,96.391,-half+.231,4.33,9,13.01,4],
  ['Stone Fruit','store',124.114,91.238,-.127,4.363,8,11.184,2]
];

export const lots=houses.map(([name,family,s,z,yaw,pitch,n,d,levels],i)=>{
  const w=n*pitch+.272;
  const rise=family==='store'?3.126:family==='screen'?3.146:3.271;
  const floor=family==='store'?3.673:family==='beacon'?4.725:3.968;
  const high=floor+rise*(levels-1);
  const frame=shz(s,z,yaw,.096);
  const seed=3014113+i*4153;
  return {name,family,s,z,yaw,pitch,n,w,d,levels,rise,floor,high,frame,seed,
    addr:21+4*i,roof:family==='store'||family==='loft'&&levels<4?'fold':'terrace'};
});

export function footprint({s,z,w,d,yaw},fringe=0){
  return {s,z,width:w+fringe*2,depth:d+fringe*2,angle:yaw,pad:0};
}
export function planCorners(lot,pad=.0){
  const u=(lot.w/2+pad),v=(lot.d/2+pad);
  const c=Math.cos(lot.yaw),s=Math.sin(lot.yaw);
  return [[u,v],[-u,v],[-u,-v],[u,-v]].map(([x,z])=>[lot.s+c*x+s*z,lot.z-s*x+c*z]);
}
