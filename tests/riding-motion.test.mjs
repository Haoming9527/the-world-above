import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {createMotion} from '../src/riding/motion.js';
import {stepOff} from '../src/riding/access.js';
import {HUB,WHEELBASE} from '../src/cycles/wheels.js';
import {C,R,toXYZ,wrap} from '../src/base/space.js';
import {Barriers} from '../src/controls/physics.js';
import {localWorld} from '../src/controls/walk.js';
import {decks} from '../src/quay/plinth.js';
import {S,HALF,ground,Z,registerBridge} from '../src/fold/route.js';
import {alignments,portals} from '../src/ways/alignment.js';
import {json,survey} from '../scripts/tracks/survey.mjs';

function road(height=()=>0,extras={}){
  const app={world:localWorld({height}),barriers:new Barriers(),ward:{},...extras};
  app.ward.access=decks(app);
  return {...app,...createMotion(app)};
}
function mount(scene,p=new Vector3(),yaw=0){
  const spot=scene.placement(p,yaw);
  assert.ok(spot,'Unsupported start '+p.toArray());
  return {...spot,speed:0,spin:0,frontSpin:0,crank:1.3,steer:0,lean:.133,grounded:true,vy:0};
}
function ride(scene,bike,time,control={},hz=60){
  const frames=Math.round(time*hz);
  for(let f=0;f<frames;f++)scene.step(bike,1/hz,{x:0,z:-1,...control});
}
const close=(a,b,epsilon)=>assert.ok(Math.abs(a-b)<=epsilon,a+' differs from '+b);

test('summon requires a clear approach, dry terrain and two supported wheels',()=>{
  const a=road((x,z)=>z< -3?-4:0);
  const start=new Vector3();
  const place=a.nearestPlacement(start,0);
  assert.ok(place.p.z< -1.2&&place.p.z> -2.1);
  assert.deepEqual(start.toArray(),[0,0,0]);
  const own=a.barriers.box(0,place.p.z,.63,1.91);
  assert.equal(a.placement(place.p,0),null);
  assert.ok(a.placement(place.p,0,{barrier:own}));
  assert.equal(a.placement(new Vector3(1,0,-2.6),0),null);
  assert.equal(a.free(new Vector3(0,54,0)),false);
  const bank=road(()=>-2.2),wet=new Vector3(5,-2.2,-1);
  assert.equal(bank.free(wet),false);
  assert.equal(bank.placement(wet,0),null);
  const gate=a.barriers.box(0,-.6,8,.01,-.2,2.8);
  assert.equal(a.pathFree(start,place.p,{barrier:own}),false);
  assert.equal(a.nearestPlacement(start,0,{barrier:own}),null);
  gate.active=()=>false;
  assert.ok(a.pathFree(start,place.p,{barrier:own}));
  a.ward.access.rect(-5,5,-3,3,.119,'Quay Archive');
  assert.equal(a.nearestPlacement(start,0),null);
});

test('pedal ratio, wheel travel, freewheeling, acceleration and emergency braking',()=>{
  const roadbed=road();
  const times=[];
  for(const hz of [10,30,60,90,144]){
    const b=mount(roadbed);
    ride(roadbed,b,4,{},hz);
    close(-b.spin*HUB,-b.p.z,1e-7);
    close(b.frontSpin,b.spin,1e-7);
    close(b.crank-1.3,b.spin*22/50,1e-7);
    assert.ok(b.pedalling&&b.speed>5&&b.speed<6.5);
    ride(roadbed,b,8,{run:true},hz);
    const {crank,spin,speed}=b;
    assert.ok(speed>10&&speed<12);
    ride(roadbed,b,.5,{z:0},hz);
    assert.ok(!b.pedalling&&b.crank===crank&&b.spin<spin&&b.speed<speed);
    const z=b.p.z;
    ride(roadbed,b,2,{z:1},hz);
    assert.ok(z-b.p.z>6&&z-b.p.z<8.6);
    assert.equal(b.speed,0);
    close(b.crank,crank,1e-9);
    times.push(b.p.z);
  }
  assert.ok(Math.max(...times)-Math.min(...times)<.03);
});

test('fast turns ease toward a bounded bank and follow a longer front track',()=>{
  const a=road(),slow=mount(a),fast=mount(a);
  slow.speed=2;fast.speed=10;
  for(const b of [slow,fast]){
    ride(a,b,.5,{x:-1,run:true});
    assert.ok(b.yaw>0&&b.lean>0&&b.lean<.55&&b.steer>0);
    assert.ok(b.frontSpin<b.spin);
  }
  assert.ok(slow.steer>4*fast.steer);
  ride(a,fast,.7,{x:1,run:true});
  assert.ok(fast.steer<0&&fast.lean<0);
  ride(a,fast,2.5,{z:1});
  close(fast.rest,1,.001);
  close(fast.lean,.133,.001);
});

test('turning out of collisions with thin screens, posts and passing residents',()=>{
  for(const kind of ['screen','post','pedestrian','traffic','trunk']){
    const obstacle={x:0,z:-5,low:0,high:1.84};
    const crowd={bodies:[],traffic:[]};
    if(kind==='pedestrian')crowd.bodies.push({...obstacle,r:.213});
    if(kind==='traffic')crowd.traffic.push({...obstacle,a:.29,b:.9,s:1,c:0});
    const woods={forest:{query:(x,z,r,fn)=>{
      if(kind==='trunk'&&Math.abs(z+5)<r+.18)fn('plane',0,-5,.18,4);
    }}};
    const a=road(()=>0,{crowd,woods});
    if(kind==='screen')a.barriers.box(0,-5,8,.001);
    if(kind==='post')a.barriers.post(0,-5,.005);
    const b=mount(a);
    b.speed=14;
    ride(a,b,1,{run:true},10);
    assert.ok(b.p.z>=-4.071&&b.p.z< -3.72&&b.speed<.1,kind);
    ride(a,b,2,{x:-1});
    assert.ok(b.p.x< -1&&b.speed>1,kind+' blocked after steering away');
  }
});

test('rounded tyre contact climbs and descends a 16 cm kerb, with the axles offset',()=>{
  const a=road((x,z)=>z< -3&&z> -7?.16:0),b=mount(a);
  let up=0,down=0;
  for(let i=0;i<280;i++){
    const y=b.p.y;
    ride(a,b,1/60);
    assert.ok(Math.abs(y-b.p.y)<.044&&b.p.y>=-1e-6&&b.p.y<=.16001);
    up=Math.max(up,b.pitch);down=Math.min(down,b.pitch);
  }
  assert.ok(up>.13&&down<-.13&&b.p.z< -10);
  close(b.p.y,0,1e-6);
  const wall=road((x,z)=>z< -2?.66:0),blocked=mount(wall);
  ride(wall,blocked,3);
  assert.equal(blocked.speed,0);
  assert.ok(blocked.p.z>=-2+WHEELBASE/2);
});

test('one hop per press, spinward gravity and one landing impulse',()=>{
  const a=road();
  function peak(yaw){
    const b=mount(a,new Vector3(),yaw);
    b.speed=10;
    let y=0,landings=0;
    for(let frame=0;frame<180;frame++){
      ride(a,b,1/90,{z:0,hop:true},90);
      y=Math.max(y,b.p.y);
      if(b.impact>0){
        assert.ok(b.impact>2.4&&b.impact<2.65);
        landings++;
      }
    }
    assert.equal(landings,1);assert.ok(b.grounded);
    close(b.p.y,0,1e-9);
    if(yaw===0)assert.ok(b.p.x>.011&&b.p.x<.017,'Coriolis lead at the rim');
    return y;
  }
  const across=peak(0);
  assert.ok(across>.31&&across<.34);
  assert.ok(peak(-Math.PI/2)<across&&peak(Math.PI/2)>across);
});

test('hops clear a low rail and absorb contact with a canopy',()=>{
  for(const kind of ['ride','hop','canopy']){
    const a=road();
    if(kind==='canopy')a.barriers.box(0,-2,20,10,2.03,2.09);
    else a.barriers.box(0,-2,.9,.02,-1,.32);
    const b=mount(a);
    b.speed=8;
    let height=0;
    for(let frame=0;frame<90;frame++){
      ride(a,b,1/90,{z:0,hop:kind!=='ride'},90);
      height=Math.max(height,b.p.y);
    }
    assert.ok(b.grounded);
    if(kind==='ride')assert.ok(b.p.z> -1.1&&b.speed<.01);
    else assert.ok(b.p.z< -7.7);
    if(kind==='canopy')close(height,.12,.001);
  }
});

test('landing on a raised path requires sufficient lift at both wheels',()=>{
  for(const rise of [.2,.6])for(const hop of [true,false]){
    const a=road((x,z)=>z< -2?rise:0),b=mount(a);
    b.speed=8;
    ride(a,b,1,{hop,z:0},90);
    assert.ok(b.grounded);
    assert.ok(a.placement(b.p,b.yaw,{p:b.p}));
    if(hop&&rise===.2){
      assert.ok(b.p.z< -7.7);
      close(b.p.y,rise,1e-6);
    }else{
      assert.ok(b.p.z> -1.14&&b.speed===0);
      ride(a,b,2,{x:1});
      assert.ok(b.speed>2&&b.p.x>1);
    }
  }
});

test('a harbour sprint cannot land inside the timber base of a riverside bench',()=>{
  // Observed approach on Tamarind Quay, immediately before takeoff.
  const a=road(()=>.119);
  a.barriers.box(13.947,-122.6195,4.41,1.351,.102,.414,Math.PI);
  a.barriers.box(13.947,-122.6195,1.95,.74,.324,1.354,Math.PI);
  for(const hz of [10,30,60,144])for(const z of [-1,0]){
    const b=mount(a,new Vector3(9.9718161286,.119,-123.2757367983),-1.5845250186);
    Object.assign(b,{speed:9.2609849622,steer:.0013964681,lean:.0632379698});
    let landings=0;
    for(let frame=0;frame<hz;frame++){
      ride(a,b,1/hz,{hop:frame===0,run:true,z},hz);
      if(b.impact>0)landings++;
    }
    assert.ok(b.grounded&&b.speed<.01&&landings===1);
    close(b.p.x,13.947-4.41/2-.931,.003);
    assert.ok(a.placement(b.p,b.yaw,{p:b.p}),'tyres clear after touchdown');
    assert.ok(stepOff(b,a),'space for a safe dismount');
    ride(a,b,2,{x:-1},hz);
    assert.ok(b.speed>1&&b.p.z< -124,'can turn back onto the promenade');
  }
});

test('a jump must clear the trailing tyre too, even if a second obstacle arrests the bike',()=>{
  for(const depth of [.025,.5,2]){
    const a=road(),b=mount(a);
    a.barriers.box(0,-2-depth/2,.93,depth,-.1,.24);
    a.barriers.box(0,-3.4,1.8,.2,0,1.88);
    b.speed=9;
    ride(a,b,1,{hop:true,z:0});
    assert.ok(b.grounded&&b.speed===0);
    assert.ok(a.placement(b.p,b.yaw,{p:b.p}));
    assert.ok(stepOff(b,a));
  }
});

test('public thresholds are traversable on a bike while new summons stay outside',()=>{
  const a=road();
  a.ward.access.rect(-2,2,-4,-2,.119,'Second Bloom');
  const p=new Vector3(0,.119,-3);
  assert.equal(a.placement(p,0),null);
  assert.ok(a.placement(p,0,{p}));
  const b=mount(a);
  ride(a,b,3,{run:true});
  assert.ok(b.p.z< -8);
});

test('both axles follow Spindle Bridge, coasting slows uphill and accelerates downhill',()=>{
  const a=road(()=>-5);
  registerBridge(a);
  const rolling=station=>{
    const b=mount(a,new Vector3(S,ground(station),Z(station)));
    b.speed=6;
    ride(a,b,1,{z:0});
    return b.speed;
  };
  assert.ok(rolling(8)<5.1&&rolling(163)>6.3);
  const b=mount(a,new Vector3(S,ground(1),Z(1)));
  let max=0;
  for(let i=0;i<900&&b.p.z>Z(199);i++){
    ride(a,b,1/30,{run:true},30);
    for(const sign of [-1,1]){
      const s=sign*WHEELBASE*.5;
      const t=Z(0)-b.p.z+Math.cos(b.pitch)*s;
      const h=b.p.y+Math.sin(b.pitch)*s;
      max=Math.max(max,Math.abs(h-ground(t)));
    }
  }
  assert.ok(b.p.z<=Z(199));
  assert.ok(max<.002,'maximum tyre clearance '+max);
  const cross=mount(a,new Vector3(S-.72,ground(73,-.72),Z(73)),-Math.PI/2);
  ride(a,cross,2.1,{run:true});
  close(S+HALF-cross.p.x,.935,.015);
  assert.ok(cross.speed<.1);
});

test('riding both directions on every public bridge alignment stays above its own deck',()=>{
  const {height}=survey();
  const a=road(height);
  const routes=alignments({bridges:json('bridges')},height);
  for(const r of routes)portals(a,a.ward.access,r);
  for(const r of routes)for(const sign of [1,-1]){
    const t=sign===1?1.8:r.length-1.8;
    const p=new Vector3(r.S(t),r.h(t),r.Z(t));
    const b=mount(a,p,Math.atan2(-r.ds*sign,-r.dz*sign));
    let u=t,q;
    for(let i=0;i<2000;i++){
      ride(a,b,.1,{run:true},10);
      [u,q]=r.from(b.p.x,b.p.z);
      assert.ok(Math.abs(q)<.31);
      // The final 100 ms may take the leading wheel onto the bank.
      // Compare the bicycle to the deck while both wheels are supported by it.
      if(u>=WHEELBASE*.5&&u<=r.length-WHEELBASE*.5)close(b.p.y,r.h(u,q),.011);
      if(sign===1?u>=r.length-1:u<=1)break;
    }
    assert.ok(sign===1?u>=r.length-1:u<=1,'Stopped on '+r.id+' at '+u);
  }
});

test('rim metric preserves measured road distance across the cylinder seam',()=>{
  const h=420,a=road(()=>h);
  const b=mount(a,new Vector3(C*.5-1,h,17),-Math.PI/2);
  const start=b.p.clone();
  ride(a,b,2,{run:true});
  assert.ok(b.p.x<0);
  const d=wrap(b.p.x-start.x,C)*(1-h/R);
  close(d,-b.spin*HUB,.000001);
  close(d,toXYZ(start.x,h,start.z).distanceTo(toXYZ(b.p.x,h,b.p.z)),.0001);
  a.barriers.post(-C*.5+.42,17,.15,h-1,h+1);
  const stopped=mount(a,start,-Math.PI/2);
  ride(a,stopped,1);
  assert.ok(stopped.p.x>0&&stopped.speed<.1);
});
