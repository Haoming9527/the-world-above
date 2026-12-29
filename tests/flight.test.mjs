import assert from 'node:assert/strict';
import {test} from 'node:test';
import {PerspectiveCamera,Vector3} from 'three';
import {Player,Barriers} from '../src/controls/physics.js';
import {R,C,WATER,upAt} from '../src/base/space.js';
const floor={height:()=>0};
function pilot(s=0,h=R-160,pitch=0){
  const p=new Player(new PerspectiveCamera(),new Barriers());
  p.pose([s,h,-110],0,pitch);
  assert.ok(p.fly(true,floor));
  return p;
}

test('A held climb traverses the axis once without spinning or exceeding flight speed',t=>{
  let peak=0,count=0;
  for(const hz of [15,30,60,90,120]){
    for(const fraction of [0,-.47,.22])for(const reduce of [false,true]){
      const s=C*fraction,p=pilot(s),start=p.world.clone(),up=upAt(s);
      const before=p.camera.quaternion.clone(),offset=new Vector3();
      let last=0;
      for(let i=0;i<13*hz;i++){
        const dt=1/hz;
        p.tick(dt,{x:0,z:0,vertical:1,run:true},floor,reduce);
        const rate=before.angleTo(p.camera.quaternion)*hz;
        before.copy(p.camera.quaternion);
        assert.ok(rate<=(reduce?.30001:.49001));
        assert.ok(p.speed<=300.00001);
        peak=Math.max(peak,rate);
        offset.copy(p.world).sub(start);
        const along=up.dot(offset);
        assert.ok(along>=last-1e-6);
        assert.ok(offset.addScaledVector(up,-along).length()<1e-4);
        last=along;count++;
      }
      assert.ok(last>R+157);
      assert.ok(p.up.dot(up)<-.9999);
      assert.ok(p.fly(false,floor));
      assert.ok(p.p.y===0&&!p.flight);
      assert.ok(p.up.dot(up)<-.9999);
    }
  }
  t.diagnostic(count+' steps, '+(peak*180/Math.PI).toFixed(3)+' degrees per second peak');
});
test('Pitch, mixed controls and a release keep the flight path continuous through zero gravity',()=>{
  const p=pilot(0,R-160,1.548);
  for(let i=0;i<220;i++){
    p.tick(1/60,{x:0,z:-1,vertical:1,run:true},floor);
    assert.ok(p.speed<=300.00001);
  }
  assert.ok(p.world.y>R+850&&Math.abs(p.world.x)<1e-6);
  for(let i=0;i<160;i++)p.tick(1/60,{x:0,z:0},floor);
  assert.ok(p.speed<.001);
  const start=p.camera.position.clone();
  p.look(.71,.52);
  p.align(0,true);
  const gaze=p.forward.clone();
  for(let i=0;i<4;i++)p.tick(1/60,{x:0,z:-1,slow:true},floor);
  assert.ok(p.world.clone().sub(start).normalize().dot(gaze)>.997);
});
test('Changing course in the core restores steering and a water landing leaves the pilot in flight',()=>{
  const p=pilot();
  for(let i=0;i<42;i++)p.tick(1/60,{x:0,z:0,vertical:1,run:true},floor);
  const before=p.world.clone();
  for(let i=0;i<120;i++)p.tick(1/60,{x:0,z:-1},floor);
  assert.ok(p.world.z<before.z-105);
  assert.equal(p.fly(false,{height:()=>WATER}),false);
  assert.ok(p.flight);
  assert.ok(p.fly(false,floor));
});
