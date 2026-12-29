import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera} from 'three';
import {Barriers,Player,homeBarriers} from '../src/controls/physics.js';
const floor={support:()=>true,height:()=>0};
function setup(){
 const b=new Barriers();homeBarriers(b);return new Player(new PerspectiveCamera(),b);
}
test('Walk out through a fully retracted door, push against the rail and return',()=>{
 const p=setup(),step=(z)=>p.tick(1/60,{x:0,z},floor);
 for(let i=0;i<400;i++)step(-1);
 assert.ok(Math.abs(p.p.z+6.169)<.002,p.p.toArray().join(' '));
 assert.ok(p.distance>0); // the rightward component of this diagonal remains free
 p.yaw=0;
 for(let i=0;i<90;i++)step(-1);
 assert.ok(p.distance<.000001&&p.sway<.0001);
 p.yaw=-.148;
 for(let i=0;i<300;i++)step(1);
 assert.ok(p.p.z>.9);
});
test('Long frame and high speed cannot tunnel through a narrow panel',()=>{
 const p=setup();
 p.pose([0,54,0],0,0);
 p.barriers.box(0,-2,8,.002,54,57);
 for(let i=0;i<20;i++)p.tick(.4,{x:0,z:-1,run:true},floor);
 assert.ok(p.p.z>=-1.765&&p.p.z<-1.76);
 assert.ok(p.speed<.0001);
});

test('Physical rise, forward view and rail approach at walking and running speeds',()=>{
 for(const aspect of [.391,.462,1.,1.39,1.778,2.33])for(const run of [true,false])for(const rate of [15,30,48,60,120]){
   const p=setup();p.camera.aspect=aspect;p.reset();
   const c=p.camera,last=c.position.clone(),start=last.clone();
   assert.ok(start.distanceTo({x:-2.028,y:54.928,z:1.666})<1e-7);
   let up=0,side=0,angle=0,i=0,handled=false;
   for(;i<rate*8;i++){
     const yaw=p.yaw,pitch=p.pitch;
     p.tick(1/rate,{z:-1,x:0,run},floor);
     up=Math.max(up,(c.position.y-last.y)*rate);
     side=Math.max(side,Math.hypot(c.position.x-last.x,c.position.z-last.z)*rate);
     angle=Math.max(angle,Math.hypot(yaw-p.yaw,pitch-p.pitch)*rate);
     last.copy(c.position);
     if(Math.abs(p.p.z+3.75)<.18){
       assert.ok(Math.abs(p.p.x)<1.0,JSON.stringify({p:p.p,aspect,run,rate}));
       handled=true;
     }
     if(p.p.z<=-6.163)break;
   }
   const arrival=(i+1)/rate;
   const summary=JSON.stringify({up,side,angle,arrival,rate,run,aspect,at:p.p});
   assert.ok(handled,summary);
   assert.ok(up<=1.55&&side<(run?4.6:2.),summary);
   assert.ok(angle<(run?.502:.206),summary);
   assert.ok(Math.abs(p.p.z+6.169)<.006&&Math.abs(p.p.x)<.78,summary);
   assert.ok(Math.abs(p.pitch-.211)<.003&&Math.abs(p.yaw+.037)<.003,summary);
   assert.ok(arrival>(run?2:5.35)&&arrival<(run?2.58:5.99),summary);
 }
});
test('Manual input, flight, a side step and reduced motion cancel the first-walk gaze',()=>{
 for(const what of ['look','fly','side','reverse','reduce','pose']){
   const p=setup();
   for(let i=0;i<87;i++)p.tick(1/60,{x:0,z:-1},floor);
   assert.ok(p.firstWalk);
   if(what==='look')p.look(.004,.007);
   if(what==='fly'){p.fly(true,floor);p.fly(false,floor)}
   if(what==='pose')p.pose(p.p.toArray(),.55,.235);
   p.tick(1/60,{x:what==='side'?1:0,z:what==='reverse'?1:0},floor,what==='reduce');
   const aim=[p.yaw,p.pitch];
   for(let i=0;i<160;i++)p.tick(1/60,{x:0,z:-1},floor);
   assert.equal(p.firstWalk,null,what);
   assert.deepEqual([p.yaw,p.pitch],aim);
 }
});

