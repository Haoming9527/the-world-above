import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera,Vector3} from 'three';
import {R,groundQuat,toXYZ,upAt} from '../src/base/space.js';
import {travelExposure} from '../src/optics/travel.js';

function setup(s=72,h=.119,yaw=-1.57,pitch=0,pan=.41){
  const active={riding:true,speed:7.22,distance:.12,mountBlend:1,grounded:true,
    p:new Vector3(s,h,67),groundY:h,yaw,groundPitch:pitch};
  const rim=groundQuat(s),base=toXYZ(s,h,67);
  const camera=new PerspectiveCamera(71,1.8,.04,23000);
  camera.setViewOffset(1856,1080,32,21,1800,1000);
  camera.position.copy(base).addScaledVector(upAt(s),1.5);
  camera.quaternion.copy(rim);
  camera.rotateY(yaw+pan);camera.rotateX(-.43);camera.rotateZ(.16);
  camera.updateMatrixWorld();
  const lens=travelExposure();
  return {base,rim,camera,active,lens,cycling:{bikes:{active},settings:{reduce:false},ui:{busy:false}},
    road:lens.u.uRoadPlane.value,sweep:lens.u.uTravel.value};
}

test('The swept road follows the local grade around the cylinder and excludes the bars',()=>{
  for(const s of [0,70,.5*Math.PI*R,-Math.PI*R])for(const grade of [-.16,0,.175]){
    const {base,rim,camera,active,lens,cycling,road}=setup(s,12.36,.4,grade);
    lens.update(camera,cycling,1);
    const world=base.clone();
    const course=camera.clone();
    course.quaternion.copy(rim);course.rotateY(active.yaw);course.rotateX(grade);
    for(const h of [0,.018,1.09])for(const d of [-1,0,1]){
      world.set(d,h,-4).applyQuaternion(course.quaternion).add(base);
      const z=-world.clone().applyMatrix4(camera.matrixWorldInverse).z;
      const p=world.clone().project(camera);
      const height=(.5*p.x*road.x+.5*p.y*road.y+road.z)*z+road.w;
      assert.ok(Math.abs(height-h)<1e-9);
    }
  }
});

test('Projected shutter sweep matches actual ray travel during free look and a hop',()=>{
  for(const pan of [0,1.1,2.9])for(const day of [0,.33,1])for(const air of [false,true]){
    const {rim,camera,active,lens,cycling,sweep}=setup(-5102,.22,.75,.11,pan);
    if(air)Object.assign(active,{grounded:false,vy:-1.4,launchPitch:.07});
    const pose=camera.matrixWorld.clone(),projection=camera.projectionMatrix.clone();
    lens.update(camera,cycling,day);
    assert.ok(camera.matrixWorld.equals(pose)&&camera.projectionMatrix.equals(projection));
    assert.equal(sweep.w,1);
    const {speed,yaw,groundPitch,launchPitch,vy}=active;
    const frame=camera.clone();frame.quaternion.copy(rim);
    frame.rotateY(yaw);frame.rotateX(air?launchPitch:groundPitch);
    const velocity=frame.getWorldDirection(new Vector3()).multiplyScalar(speed);
    if(air)velocity.addScaledVector(upAt(active.p.x),vy-speed*Math.sin(launchPitch));
    const exposure=1/(55+175*day);
    for(const z of [1.2,3.34,8]){
      const p=new Vector3(.32*z,-.27*z,-z).applyMatrix4(camera.matrixWorld);
      const centre=p.clone().project(camera);
      // Central difference of the projected position in frame UVs.
      const epsilon=.001;
      const endpoint=k=>p.clone().addScaledVector(velocity,k*exposure*epsilon).project(camera);
      const delta=endpoint(1).sub(endpoint(-1)).divideScalar(4*epsilon);
      assert.ok(Math.abs((sweep.x+.5*centre.x*sweep.z)/z-delta.x)<1e-8);
      assert.ok(Math.abs((sweep.y+.5*centre.y*sweep.z)/z-delta.y)<1e-8);
    }
  }
});

test('Walking, stopping, a modal and reduced motion each close the shutter immediately',()=>{
  for(const stop of [c=>c.bikes.active=null,c=>c.bikes.active.riding=false,
    c=>c.bikes.active.distance=0,c=>c.bikes.active.speed=0,c=>c.ui.busy=true,c=>c.settings.reduce=true]){
    const {lens,camera,cycling,sweep}=setup();
    lens.update(camera,cycling,1);
    assert.equal(sweep.w,1);
    stop(cycling);
    lens.update(camera,cycling,1);
    assert.equal(sweep.w,0);
    lens.update(camera,null,1);
    assert.equal(sweep.w,0);
  }
});
