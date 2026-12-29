import { Vector3 } from 'three';
import assert from 'node:assert/strict';
import { R, OMEGA } from '../../src/base/space.js';
import { limits } from '../../src/railtime/index.js';
import { rail, record } from './helpers.mjs';

const fwd=new Vector3(), curve=new Vector3(), a=new Vector3();
const radial=new Vector3(), sideways=new Vector3();
const previous=new Vector3(), next=new Vector3(), zAxis=new Vector3(0,0,1);
const before={}, after={};
const net=rail(), result={};
for (const circuit of net.circuits) {
  const stats={}, line=circuit.line;
  const key=line.route+(line.closed ? circuit.events[0].dir:'');
  for (const e of circuit.events) {
    const run=e.run, path=run.path, dir=path.dir;
    const span=line.closed?26.7:44.7;
    for (const shift of [-span,0,span]) {
      const n=Math.ceil(run.duration*16), dt=run.duration/n;
      const live={};
      let lastLat=0;
      const h=.01;
      for (let j=0;j<=n;j++) {
        const sec=j*dt;
        // Second, independent estimate in the nonrotating inertial frame.
        // Rotate past and future positions about the actual habitat axis.
        path.point(run.at(sec-h,before).u+shift,previous);
        path.point(run.at(sec+h,after).u+shift,next);
        previous.y-=R; next.y-=R;
        previous.applyAxisAngle(zAxis,-OMEGA*h);
        next.applyAxisAngle(zAxis, OMEGA*h);
        previous.y+=R; next.y+=R;
        run.at(sec,live);
        const u=live.u+shift, speed=live.speed, v=speed*dir;
        const d=path.center(u);
        fwd.copy(path.frame(u-0.625).z);
        curve.subVectors(path.frame(u+0.625).z,fwd).multiplyScalar(0.8);
        const frame=path.frame(u), p=frame.p, z=frame.z, y=frame.y, x=frame.x;
        radial.set(-p.x,R-p.y,0);
        const r=radial.length();
        radial.multiplyScalar(1/r);
        sideways.set(radial.y,-radial.x,0);
        // Required support acceleration in the inertial frame, expressed in
        // the rotating shell's instantaneous basis. Includes centripetal and
        // Coriolis acceleration plus motion along the graded curved rails.
        a.copy(curve).multiplyScalar(v*v).addScaledVector(z,live.acceleration*dir);
        a.x-=2*OMEGA*v*z.y;
        a.y+=2*OMEGA*v*z.x;
        a.addScaledVector(radial,OMEGA*OMEGA*r);
        const lat=a.dot(x), load=a.dot(y)/9.80665;
        const vs=v*sideways.dot(z);
        const bump=curve.dot(y)*v*v-vs*vs/r*y.dot(radial);
        const test=(name,value)=>{
          if (!(stats[name]?.value>=value)) record(stats,name,value,{station:e.id,dir,shift,sec,u,d});
        };
        test('speed',speed); test('longitudinal',Math.abs(live.acceleration));
        test('jerk',Math.abs(live.jerk)); test('lateral',Math.abs(lat));
        test('lateralJerk',Math.abs(lat-lastLat)/dt); test('normalBump',Math.abs(bump));
        test('traction',Math.abs(a.dot(z))); test('maxG',load); test('negMinG',-load);
        test('tangential',Math.abs(vs)); test('curve',Math.abs(curve.dot(x)));
        test('supportError',next.add(previous).addScaledVector(p,-2).multiplyScalar(1/(h*h)).distanceTo(a));
        test('tractionRatio',Math.abs(a.dot(z))/a.dot(y));
        lastLat=lat;
      }
    }
  }
  result[key]=stats;
  for (const metric of ['longitudinal','jerk','lateral','lateralJerk','tangential','speed','normalBump']) {
    const ceiling=metric==='speed' ? limits[line.route] :
      metric==='normalBump' ? limits.profileNormal : limits[metric];
    assert(stats[metric].value<=ceiling+1e-8,key+' '+metric+' '+JSON.stringify(stats[metric]));
  }
  assert(stats.negMinG.value<0);
  // The chord-derived curvature spans 1.25 m. Direct finite differences
  // use a 20 ms interval and should agree within about 0.0005 g.
  assert(stats.supportError.value<.005);
}
console.log(JSON.stringify(result,null,2));
