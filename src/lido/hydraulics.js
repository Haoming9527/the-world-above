import {R,OMEGA,TAU,smooth} from '../base/space.js';
import {H,water} from './site.js';

export const jets=8,elevation=.814,lip=.559,nozzle=.743,duration=14;
const station=R-H-nozzle,surface=R-H-water;
const xx=Math.cos(elevation),yy=Math.sin(elevation);
export const outlets=Array.from({length:jets},(_,i)=>{
  const a=TAU*(i+.5)/jets;
  return {a,x:Math.cos(a),z:Math.sin(a)};
});

// An eight-lobed cam turns twice behind the plinth. A permanent bypass
// prevents backwash. A short chord opens every needle before the return.
export function pressure(i,t){
  if(t<=0||t>=13.17)return .24;
  const arrival=.658*i+.052;
  const open=a=>smooth(.0,.896,a)-smooth(1.064,1.948,a);
  const beat=open(t-arrival)+open(t-arrival-5.11);
  const coda=smooth(10.833,11.986,t)-smooth(12.115,13.17,t);
  return .24+.76*Math.min(1,Math.max(beat,coda));
}
// Initial absolute velocity includes the rim speed at the nozzle. In the
// inertial frame the parcel goes straight. Rotate both the displacement
// and velocity into the moving frame, then recover true arc and height.
export function stream(i,amount,t,target={}){
  const f=outlets[i];
  const speed=1.05+2.37*amount;
  const vx=f.x*xx*speed,vy=yy*speed,vz=f.z*xx*speed;
  const V=OMEGA*station+vx,aw=OMEGA*t,c=Math.cos(aw),s=Math.sin(aw);
  const along=V*t*c-(station-vy*t)*s;
  const radial=(station-vy*t)*c+V*t*s;
  const ux=vx+vy*aw,uy=vy-V*aw;
  target.x=f.x*lip+R*Math.atan2(along,radial);
  target.y=R-H-Math.sqrt(radial*radial+along*along);
  target.z=f.z*lip+vz*t;
  target.dx=ux*c+uy*s;
  target.dy=uy*c-ux*s;
  target.dz=vz;
  target.speed=Math.sqrt(ux*ux+uy*uy+vz*vz);
  target.width=.0211*Math.sqrt(3.42*amount/target.speed);
  return target;
}
export function flight(i,amount){
  const speed=1.05+2.37*amount;
  const y=yy*speed,V=station*OMEGA+xx*speed*outlets[i].x;
  const b=station*y,k=V*V+y*y;
  return (b+Math.sqrt(b*b+k*(surface*surface-station*station)))/k;
}
// A parcel entering the basin now left the nozzle about half a second
// ago. Solve the departure time for the travelling pressure envelope.
export function reach(i,age){
  let t=flight(i,.24);
  if(age>0&&age<duration){
    let a=.32,b=.91;
    for(let n=0;n<16;n++){
      t=(a+b)*.5;
      if(flight(i,pressure(i,age-t))>t)a=t;else b=t;
    }
  }
  return t;
}
