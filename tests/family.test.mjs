import test from 'node:test';
import assert from 'node:assert/strict';
import {SOUND_SPEED} from '../src/audio/acoustics.js';
import {toXYZ,toSHZ} from '../src/base/space.js';
import {chime} from '../src/seedgarden/hammer.js';
import {familySignal} from '../src/seedgarden/signal.js';
import {shift} from '../src/seedgarden/shift.js';

const actor={s:57.466,h:.056,z:-89.058};
const bellPoint=toXYZ(53.63,1.871,-110.2);
test('The response is keyed to two physical clapper contacts and includes travel to the gate',()=>{
  const propagation=bellPoint.distanceTo(toXYZ(actor.s,actor.h+1.545,actor.z))/SOUND_SPEED;
  for(const rate of [16,24,30,60,90,144,240]){
    const dt=1/rate,impacts=[],voices=[],bell={at:bellPoint,count:0};
    let i=0,max=0,armed=0;
    const mechanism=chime(1.872,()=>{bell.count++;impacts.push(i*dt)});
    const signal=familySignal(bell);
    for(;i<=rate*11;i++){
      if(i===0||i===rate||i===rate*5||i===rate*6)assert.ok(mechanism.tug());
      if(i===1)assert.ok(!mechanism.tug());
      mechanism.advance(dt);
      const current=signal.advance(dt,true,actor);
      if(current.speaking)voices.push(i*dt);
      if(current.age>=0)armed++;
      max=Math.max(current.acknowledge,max);
      if(i*dt<.185+propagation)assert.equal(current.attention,0);
    }
    assert.equal(impacts.length,4);
    assert.equal(voices.length,1);
    assert.ok(Math.abs(voices[0]-impacts[1]-propagation-.948)<dt+.0001);
    assert.ok(Math.abs(armed*dt-1.689)<dt+.0001);
    assert.equal(max,1);
    assert.equal(signal.state.attention,0);assert.equal(signal.state.age,-1);
  }
});

test('An empty garden, a solitary pull, a stale second pull and a clock cut receive no reply',()=>{
  for(const how of ['absent','single','late','cut','burst']){
    const bell={at:bellPoint,count:0};
    const signal=familySignal(bell);
    for(let i=0;i<720;i++){
      if(i===10||i===(how==='late'?444:80)&&how!=='single')bell.count+=how==='burst'?2:1;
      signal.advance(i===93&&how==='cut'?8:1/60,how!=='absent',actor);
    }
    assert.equal(signal.replies,0,how);
  }
});

test('The sound comes from Mei even with the observer looking away',()=>{
  for(const hour of [6.32,8.03,23.37]){
    const voices=[];
    const fake={
      user:{p:{x:53.382,y:.114,z:-108.98}},barriers:{put(){}},
      world:{mechanisms:[],height:()=>.1136},
      ward:{access:{floor:()=>({h:hour<7?.1136:.056})}},
      crowd:{settle:()=>({yaw:2.982,travel:0}),table:[]},time:{elapsed:0,hour},
      sound:{play(id,point,gain){voices.push({id,p:toSHZ(point),gain})}}
    };
    const bell={at:bellPoint,count:0};
    const mei=shift(fake,bell);
    let wave=0;
    for(let i=0;i<360;i++){
      if(i===20||i===68)bell.count++;
      fake.time.elapsed+=1/60;
      mei.place(1/60);
      wave=Math.max(wave,mei.visitor.greet);
    }
    if(hour>20){assert.equal(voices.length,0);continue}
    assert.equal(voices.length,1);
    const {id,p,gain}=voices[0];
    assert.equal(id,'mei-reply');assert.equal(gain,1);
    assert.ok(Math.abs(p.y-mei.visitor.h-1.52)<.015);
    assert.ok(Math.hypot(p.x-mei.visitor.s,p.z-mei.visitor.z)<.16);
    assert.equal(wave,hour>7?1:0);
    assert.equal(mei.visitor.replyAge,-1);
  }
});


test('Time cuts clear an exchange. A quick continuous day and a repeated draw preserve it',()=>{
  for(const mode of ['warp','step','back','fast']){
    const time={elapsed:0,hour:6.317},bell={at:bellPoint,count:0};
    const fake={user:{p:{x:53.382,y:.114,z:-108.98}},barriers:{put(){}},
      world:{mechanisms:[],height:()=>.1136},
      ward:{access:{floor:()=>({h:.1136})}},
      crowd:{settle:()=>({yaw:2.982,travel:0}),table:[]},time,sound:{play(){}}};
    const mei=shift(fake,bell);
    for(let i=0;i<200;i++){
      if(i===20||i===68)bell.count++;
      time.elapsed+=1/60;
      time.hour+=(mode==='fast'?120:1)/216000;
      if(i===76){
        if(mode==='warp')time.changing=true;
        if(mode==='step')time.hour=6.98;
        if(mode==='back')time.elapsed-=.06;
      }else time.changing=false;
      mei.place(1/60);
      mei.place(0,true);
    }
    assert.equal(mei.signal.replies,mode==='fast'?1:0,mode);
  }
});

