import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3,Quaternion} from 'three';
import {Walking} from '../src/citylife/route.js';
import {glanceAtRider} from '../src/residents/turn.js';

const path={name:'towpath',at(t,p){return Object.assign(p,{x:0,z:t,tx:0,tz:1})}};
function crossing({bell=false,above=0,room=true,lane=.1,riding=true}={}){
  const subject=new Vector3(lane,above,-9.3);
  const bicycle={yaw:Math.PI,speed:7.5,lastRing:bell?0:-Infinity};
  const visitor=new Walking(37,{phase:.19,speed:1.27},path,0,.3);
  const result=[];
  for(let i=0;i<245;i++){
    const t=i/60;subject.z=-9.3+7.5*t;
    const a=visitor.advance(t,subject,()=>0,()=>room,riding?bicycle:null);
    result.push({s:a.s,z:a.z,angle:a.glance||0});
  }
  return result;
}

test('a bell behind a pedestrian gives time to look and make room before the bike draws level',()=>{
  const warning=crossing({bell:true}),quiet=crossing();
  assert.ok(warning[39].angle>.14);
  assert.ok(warning[39].s<quiet[39].s-.12);
  assert.ok(warning[88].s<-.75);
  assert.ok(Math.abs(warning.at(-1).angle)<.01);
  for(let i=1;i<warning.length;i++){
    assert.ok(Math.abs(warning[i].s-warning[i-1].s)<.015);
    assert.ok(Math.abs(warning[i].angle-warning[i-1].angle)<.15);
  }
});

test('passing responses preserve other levels, blocked verges and normal walking',()=>{
  const above=crossing({bell:true,above:8});
  assert.deepEqual(above,crossing({riding:false,above:8}));
  assert.ok(crossing({bell:true,room:false}).every(a=>Math.abs(a.s)<.05));
  assert.ok(crossing({bell:true,lane:7}).every(a=>!a.angle));
});

test('looking over a shoulder leaves the pelvis and both planted feet alone',()=>{
  const pose=new Float64Array(8*22);
  const model={joints:Array.from({length:22},(_,j)=>[.03*j,j*.083,.01*j])};
  for(let i=0;i<22;i++)pose[i*8+3]=1;
  const rest=pose.slice();
  glanceAtRider(pose,model,1);
  for(const id of [0,1,10,11,12,13,18,19,20,21])
    assert.deepEqual(pose.slice(id*8,id*8+8),rest.slice(id*8,id*8+8));
  const rotation=j=>new Quaternion().fromArray(pose,j*8).angleTo(new Quaternion());
  assert.ok(Math.abs(rotation(5)-1)<1e-6);
  assert.ok(Math.abs(rotation(8)-.27)<1e-6);
});
