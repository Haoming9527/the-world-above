import * as T from 'three';
import {toXYZ,groundQuat,R,smooth,TAU,clamp} from '../base/space.js';
import {driftRate,axialSpeed} from '../clouds/shadow.js';

// Survey station 07, measured in the same coordinates as the city. A horizontal
// anchor here is the centre of the station-keeping box, not a physical tether.
export const station={s:222.59,h:230.884,z:-601.683};
export const length=21.6,radius=2.86,gores=16;
export const motor={x:-.59,y:-3.25,z:1.94,r:.563};
export const outlet={x:-2.742,y:-4.016,z:0};
const scale=radius/1.00069009;
export const uAt=x=>clamp(.5+x/length,0,1);
export function profile(u){
  return 2*scale*Math.sqrt(Math.max(0,u*(1-u)))*(1.109-u*(.12+.62*u*u));
}
export function point(x,a,offset=0){
  const r=profile(uAt(x))+offset;
  return new T.Vector3(x,r*Math.sin(a),r*Math.cos(a));
}

// A servo-held position still wanders. Slow altitude and yaw corrections follow
// small gusts, with the lower mass pulling the keel back below the gas cell.
const {sin,cos}=Math;
export function state(t){
  const {h,s,z}=station;
  const xWind=(R-h)*driftRate;
  const yaw=Math.atan2(axialSpeed,xWind)+.066*sin(.089*t+.33)+.037*sin(.174*t-1.9);
  const base=.587*Math.hypot(xWind,axialSpeed);
  const air=base+.49*sin(.255*t+.63)+.23*sin(.83*t+.47);
  const along=1.21*sin(.088*t+.11)+.51*sin(.173*t-.86);
  const cross=1.06*sin(.102*t-2.54)+.27*sin(.21*t);
  const ds=along*cos(yaw)-cross*sin(yaw);
  const dz=along*sin(yaw)+cross*cos(yaw);
  const dh=.78*sin(.096*t+.4)+.32*sin(.198*t-1.7)+.076*cos(.493*t);
  const roll=.014*sin(.511*t+.18)+.009*sin(.89*t-1.55);
  const pitch=.017*sin(.255*t-.63)+.009*sin(.511*t+2.11)-.009;

  // An aspirated instrument samples a series of heights. The wire rides a
  // little downwind under drag on itself and the pod. Carry a small residual
  // swing with a period close to 2π sqrt(length / effective gravity).
  const drop=3.64+5.48*smooth(-.85,.85,sin(.0341*t-1.55));
  const speed=air-1.21*.088*cos(.088*t+.11)-.51*.173*cos(.173*t-.86);
  const pull=.5*1.165*speed*speed*(.056+drop*.0064);
  const trim=pull/(2.91*8.9);
  const swing=.016*sin(1.221*t+.12*sin(.48*t))+.006*sin(.89*t+.18);
  const tow=trim+swing;
  const slip=.011*sin(1.31*t-.13)+.008*cos(.711*t);
  const cable=new T.Vector3(tow,-1,slip).normalize().multiplyScalar(drop);
  // Integrate local wind speed so the contra-rotating propellers keep
  // their advance ratio under these modest variations in air speed.
  const travel=base*t-(.49/.255)*cos(.255*t+.63)-(.23/.83)*cos(.83*t+.47)-along;
  const rps=6.39*speed/base;
  const angle=TAU*(6.39/base)*travel;
  const vane=yaw-Math.atan2(axialSpeed,xWind)+.054*sin(1.168*t)+.032*cos(2.125*t);
  return {vane,s:s+ds*R/(R-h),h:h+dh,z:z+dz,yaw,roll,pitch,air,drop,cable,angle,speed,rps};
}

const attitude=new T.Euler();
const down=new T.Vector3(0,-1,0),unit=new T.Vector3(),axis=new T.Vector3(0,1,0);
const align=new T.Quaternion(),twist=new T.Quaternion(),matrix=new T.Matrix4();
export function place(root,st){
  toXYZ(st.s,st.h,st.z,root.position);
  groundQuat(st.s,root.quaternion);
  root.rotateY(-st.yaw);
  root.rotateZ(st.pitch);
  root.rotateX(st.roll);
  // Keep the hanging instrument in the gravity frame, compensating the
  // rotation of the airframe around its long axis and the pitching moment.
  st.cable.applyEuler(attitude.set(-st.roll,0,-st.pitch,'XYZ'));
  root.updateMatrixWorld();
}

// A low-friction swivel lets the wind vane and instrument below it
// turn independently of the airframe. Its load axis follows the line.
export function podMatrix(st,out){
  align.setFromUnitVectors(down,unit.copy(st.cable).normalize());
  align.multiply(twist.setFromAxisAngle(axis,st.vane));
  return out.setFromMatrix4(matrix.makeRotationFromQuaternion(align));
}
