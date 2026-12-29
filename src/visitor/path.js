import {V,clamp,mix,smooth} from './skin.js';

// Each knot carries a time, position and velocity in metres and seconds.
// Both arcs end below the balcony outside its glass guard. The return arc
// climbs from the opposite side of the quay and brakes into the last perch.
export const outbound=[
  [0,0,0,0,1.18,.86,0],
  [.235,.492,.252,-.383,2.27,.68,-2.47],
  [.696,1.709,.219,-1.766,3.42,-.72,-2.84],
  [1.126,3.16,-.411,-2.365,3.03,-2.39,.47],
  [1.478,3.994,-1.598,-1.628,.995,-3.75,3.01],
  [1.935,4.24,-3.666,-.294,.076,-4.06,1.81]
];
export const inbound=[
  [0,-2.72,-3.56,-.28,-1.2,3.86,-1.9],
  [.61,-3.07,-1.276,-2.054,.92,3.286,-2.517],
  [1.14,-1.874,.011,-2.72,2.99,1.443,.621],
  [1.685,-.727,.365,-1.07,1.845,-.118,3.218],
  [2.025,-.197,.132,-.21,1.324,-.771,1.349],
  [2.21,0,0,0,.86,-.68,.549]
];
export const outEnd=outbound.at(-1)[0],inEnd=inbound.at(-1)[0];
export const landingYaw=Math.atan2(-.86,-.549);

const velocity=V(),a=V(),b=V(),p=V();
function sample(knots,t,position,v){
  const last=knots.length-1;
  t=clamp(t,0,knots[last][0]);
  let j=1;
  while(j<last&&t>knots[j][0])j++;
  const x=knots[j-1],y=knots[j],d=y[0]-x[0],u=(t-x[0])/d;
  const q=u*u,r=q*u,s=3*q-2*r;
  for(let i=0;i<3;i++){
    const x0=x[i+1],x1=y[i+1],v0=x[i+4],v1=y[i+4];
    position.setComponent(i,mix(x0,x1,s)+d*((r-2*q+u)*v0+(r-q)*v1));
    v.setComponent(i,(x1-x0)*(6*u-6*q)/d+(3*q-4*u+1)*v0+(3*q-2*u)*v1);
  }
}
export function track(knots,t,point,controls) {
  sample(knots,t,point,velocity);
  sample(knots,t-.117,p,a);
  sample(knots,t+.117,p,b);
  const speed=Math.hypot(velocity.x,velocity.z);
  const rate=Math.atan2(a.z*b.x-a.x*b.z,a.x*b.x+a.z*b.z)/.234;
  const fade=smooth(0,.24,t)*smooth(knots.at(-1)[0],knots.at(-1)[0]-.36,t);
  controls.bank=clamp(Math.atan2(speed*rate,9.81),-.69,.69)*fade;
  controls.angle=Math.atan2(-velocity.x,-velocity.z);
  controls.elevation=clamp(Math.atan2(velocity.y,speed),-.756,.632);
}
