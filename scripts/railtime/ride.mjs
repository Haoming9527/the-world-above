// Measure a stationary passenger at each observation window. Keep the person
// in the same physical car even as an empty express reverses in the siding.
import { Vector3, Quaternion } from 'three';
import assert from 'node:assert/strict';
import { rail, record, rounded } from './helpers.mjs';
import { railcar } from '../../src/transit/form.js';

const net=rail();
const frames=60;
const dt=1/frames;
const reused={};
const speed=new Vector3(),point=new Vector3(),angular=new Vector3();
const turn=new Quaternion(),facing=new Quaternion(),yAxis=new Vector3(0,1,0);
for(const c of net.circuits) {
  const train=c.trains[0],stats={};
  const eyes=[-1,1].map(end=>({
    end,
    local:new Vector3(railcar.eye[0],railcar.eye[1],Math.abs(railcar.eye[2])*end),
    twist:new Quaternion().setFromAxisAngle(yAxis,end===1?Math.PI:0),
    previous:new Vector3(),velocity:new Vector3(),heading:new Quaternion(),w:new Vector3()
  }));
  for(let frame=0;frame<=Math.ceil(c.period*frames);frame++) {
    const elapsed=frame/frames;
    const v=net.train(train.id,train.start+elapsed,reused);
    for (const eye of eyes) {
      const test=(name,value)=>{
        if (!(stats[name]?.value>=value)) record(stats,name,value,{elapsed,end:eye.end});
      };
      const m=(eye.end<0?v.cars[0]:v.cars.at(-1)).matrix;
      point.copy(eye.local).applyMatrix4(m);
      facing.setFromRotationMatrix(m).multiply(eye.twist);
      if (frame) {
        speed.subVectors(point,eye.previous).multiplyScalar(1/dt);
        turn.copy(eye.heading).invert().premultiply(facing);
        angular.set(turn.x,turn.y,turn.z);
        const sine=angular.length();
        const angle=2*Math.atan2(sine,Math.abs(turn.w));
        if (sine>0) angular.multiplyScalar(angle*Math.sign(turn.w)/(sine*dt));
        test('speed',speed.length());
        test('radiansPerSecond',angle/dt);
        if (frame>1) {
          test('acceleration',speed.distanceTo(eye.velocity)/dt);
          test('angularAcceleration',angular.distanceTo(eye.w)/dt);
        }
        eye.velocity.copy(speed);
        eye.w.copy(angular);
      }
      eye.previous.copy(point);
      eye.heading.copy(facing);
    }
  }
  console.log(train.id,rounded(stats));
  assert(stats.radiansPerSecond.value<.1);
  assert(stats.angularAcceleration.value<.1);
  assert(stats.acceleration.value<2);
}
