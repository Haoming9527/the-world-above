import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera,Vector3} from 'three';
import {Barriers,Player,homeBarriers} from '../src/controls/physics.js';
import {localWorld} from '../src/controls/walk.js';
import {liftDrive,liftSeconds,rise,rate,accel} from '../src/controls/drive.js';
import {connectGallery,AXIS,COURT,HALL,FRONT} from '../src/quay/address.js';
import {attention} from '../src/controls/attention.js';
import {OMEGA} from '../src/base/space.js';
const EPS=1e-6;
const log={};
test('Cable drive extrema agree with velocity, acceleration and jerk limits',()=>{
  for(const d of [2,6,12,23,32,HALL-COURT,122]){
    const T=liftSeconds(d);
    const peaks=[0,0,0,0];
    let lastV=0,lastA=0,y=0;
    for(let i=1;i<=4000;i++){
      const u=i/4000,dt=T/4000,next=rise(u)*d,v=rate(u)*d/T,a=accel(u)*d/T**2,j=(a-lastA)/dt;
      assert.ok(next>=y-EPS);
      assert.ok(Math.abs((next-y)/dt-(lastV+v)*.5)<EPS*8);
      assert.ok(Math.abs((v-lastV)/dt-(lastA+a)*.5)<EPS*8);
      [v,a,j,2*OMEGA*v].forEach((n,k)=>peaks[k]=Math.max(peaks[k],Math.abs(n)));
      y=next;lastV=v;lastA=a;
    }
    assert.ok(peaks[0]<=6.001&&peaks[1]<=1.121&&peaks[2]<=1.751);
    assert.ok(Math.abs(y-d)<EPS&&lastV===0&&lastA===0);
    if(d===HALL-COURT)console.info('Tamarind',d,'m in',T,'s. Peak m/s, m/s², m/s³, lateral rail constraint m/s²',peaks);
  }
});
test('Lift never travels with any door open and stops exactly at the requested deck',()=>{
  const sound=[];
  const drive=liftDrive([COURT,HALL],1,name=>sound.push(name));
  for(let i=0;i<24;i++){
    const dt=1/[10,17,30,60,90,120,144][i%7],last=drive.from,target=1-last;
    if(i%4!==0)drive.reset(last,true);
    assert.equal(drive.request(target),true);
    for(let t=0;t<24;t+=dt){
      drive.advance(dt,false,true);
      if(drive.phase==='moving'){
        assert.equal(drive.openWidth,0);
        assert.equal(drive.dock,-1);
        assert.equal(drive.request(last),false);
      }
      if(drive.gap>0)assert.equal(drive.h,drive.stops[drive.dock]);
    }
    assert.equal(drive.from,target);assert.equal(drive.gap,1);assert.equal(drive.h,target===0?COURT:HALL);
  }
  assert.equal(sound.filter(n=>n==='chime').length,24);
});
function ready(){
  const barriers=new Barriers();homeBarriers(barriers);
  const world=localWorld({height:()=>0});
  const camera=new PerspectiveCamera(),user=new Player(camera,barriers);
  const sound={play(){}},actions=attention(user,camera,world,sound);
  const {well}=connectGallery({user,barriers,actions,world,sound});
  user.pose([AXIS,HALL,2.3],Math.PI,-.052);
  const tick=(dt,z=0,run=false,x=0)=>{
    world.update(dt);user.tick(dt,{x,z,run},world);
    actions.frame(dt,58,true);
  };
  return {tick,user,well,actions,world};
}
test('Walk through 17D, call the car, descend, exit, return and walk through the apartment',()=>{
  for(const fps of [10,16,24,30,60,90,144]){
    const {tick,user,well,actions,world}=ready();
    const drive=well.motor;
    const go=(sec,z=0)=>{for(let i=0;i<sec*fps;i++)tick(1/fps,z)};
    go(3,-1);go(.4);
    assert.equal(world.describe(user).zone,'hall');
    assert.equal(actions.gaze()?.id,'tamarind-call-1');
    assert.equal(actions.use(actions.gaze()),true);
    go(1.67);
    for(let lap=0;lap<2;lap++){
      const near=lap?COURT:HALL,far=lap?HALL:COURT;
      go(1.89,-1);go(.21);
      assert.ok(well.aboard(),JSON.stringify(user.p));
      assert.equal(world.describe(user).zone,'elevator');
      assert.equal(actions.gaze()?.id,'tamarind-ride');
      assert.equal(actions.use(actions.gaze()),true);
      for(let k=0;k<fps*21;k++){
        tick(1/fps);
        assert.ok(Math.abs(user.p.y-drive.h)<.001);
        assert.ok(Math.abs(user.camera.position.y-drive.h-1.62)<.001);
        assert.ok(user.p.z>FRONT+.38);
      }
      assert.equal(drive.h,far);
      user.yaw=0;go(lap?5.74:5,-1);go(.4);
      assert.ok(user.p.z<4.21);
      assert.ok(Math.abs(user.p.y-far)<.001);
      if(lap===0){user.yaw=Math.PI;go(3,-1);go(.4)}
    }
    assert.equal(world.describe(user).zone,'home');
  }
});
test('Crossing the optical curtain while the car is trying to leave cancels the trip and reopens the doors',()=>{
  for(const fps of [10,24,48,60,144]){
    const {tick,user,well,actions}=ready(),dt=1/fps;
    well.motor.reset(1,true);user.pose([AXIS,HALL,FRONT+.584],0,-.43);
    tick(dt);assert.equal(actions.use(actions.gaze()),true);
    for(let i=0;i<3*fps;i++)tick(dt,-1,true);
    assert.equal(well.motor.gap,1);assert.equal(well.motor.h,HALL);
    assert.ok(user.p.z<FRONT-.5);
  }
});
