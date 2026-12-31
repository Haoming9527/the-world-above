import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera,Vector3} from 'three';
import {C,TAU,toXYZ,toSHZ,upAt,groundQuat,wrap} from '../src/base/space.js';
import {Barriers,Player} from '../src/controls/physics.js';
import {defaultFov} from '../src/controls/walk.js';
import {createBikeCamera} from '../src/riding/camera.js';
import {paddle,spindle,stroke} from '../src/riding/bell.js';
import {WHEELBASE} from '../src/cycles/wheels.js';

function rig(aspect=16/9,reduce=false,crowd){
  const camera=new PerspectiveCamera(defaultFov(aspect),aspect,.038,26000);
  const barriers=new Barriers(),user=new Player(camera,barriers);
  const world={surface:()=>0},settings={reduce};
  const view=createBikeCamera({camera,user,world,barriers,settings,crowd});
  user.pose([.91,0,.25],-.55,-.13);
  const state={p:new Vector3(),yaw:0,lean:0,pitch:0,crank:0,speed:0,grounded:true};
  function run(n=60,hz=60){
    for(let i=0;i<n;i++)view.update(state,1/hz);
  }
  view.mount(state);
  return {camera,user,view,world,barriers,state,run};
}
function between(x,a,b){
  assert.ok(x>=a&&x<=b,`${x} is outside [${a}, ${b}]`);
}

test('Cockpit framing keeps both grips and the road in view across phone and desktop aspects',()=>{
  for(const aspect of [.43,.46,9/16,1,4/3,16/9,21/9]){
    const {run,view,state,user,camera}=rig(aspect);
    run();
    const project=(x,y,z)=>new Vector3(x,y,z).project(camera);
    for(const x of [-.263,.263]){
      const grip=project(x,1.093,-.297);
      between(grip.x,-1,1);between(grip.y,-.94,-.32);
    }
    between(project(0,1.5,-42).y,.24,.50);
    between(project(0,0,-4).y,-.35,.1);
    assert.ok(camera.position.equals(user.world)&&state.hideRider);
    assert.ok(user.forward.distanceTo(camera.getWorldDirection(new Vector3()))<1e-7);
    view.look(0,.29);run();
    between(project(0,1.056,-.406).y,-.31,.1);
    between(project(0,.35,-.57).y,-1,-.28);
    state.speed=11;run(240);
    between(camera.fov,defaultFov(aspect),99);
    between(project(0,1.5,-42).y,.21,.48);
  }
});

test('The thumb contact, released paddle and brass shell fit the default view without a look input',()=>{
  const axis=new Vector3(0,1,0);
  const edge=new Vector3(...paddle);
  const pressed=edge.clone().sub(spindle).applyAxisAngle(axis,-stroke).add(spindle);
  for(const aspect of [390/844,9/16,1,4/3,16/9,21/9,32/9]){
    for(const reduce of [false,true]){
      const {run,state,camera}=rig(aspect,reduce);
      for(const speed of [0,4.5,11]){
        state.speed=speed;
        run(100);
        for(const part of [spindle,edge,pressed]){
          const point=part.clone();
          point.z-=WHEELBASE/2;
          point.project(camera);
          between(point.x,-.91,-.035);
          between(point.y,-.94,-.27);
          between(point.z,-1,1);
        }
      }
    }
  }
});

test('Third-person framing follows curves through yaw wrap and honors local gravity overhead',()=>{
  for(const aspect of [.46,1,16/9,21/9])for(const s of [0,.25*C,.5*C-.67,-.33*C]){
    const {state,camera,run,view,user}=rig(aspect);
    state.p.set(s,0,0);state.yaw=Math.PI-.001;
    view.toggle(state);run(120);
    assert.ok(state.third&&!state.hideRider);
    const local=(x,y,z)=>new Vector3(x,y,z).applyQuaternion(groundQuat(s)).add(toXYZ(s,0,0)).project(camera);
    between(local(0,1.74,0).y,.04,.19);
    for(const z of [-.57,.57]){
      const tyre=local(0,0,z);
      between(tyre.x,-.1,.1);between(tyre.y,-.95,-.26);
    }
    assert.ok(user.up.dot(upAt(s))>.94);
    const q=camera.quaternion.clone(),eye=camera.position.clone();
    state.yaw=wrap(state.yaw+.018,TAU);run(1);
    between(camera.quaternion.angleTo(q),0,.012);
    between(camera.position.distanceTo(eye),0,.038);
    const heading=state.yaw;
    view.look(-1.23,.16);run(7);
    between(camera.position.distanceTo(eye),3,5);
    assert.equal(state.yaw,heading);
  }
});

test('Chase retracts at a thin angled wall, respects headroom and extends gradually after clearance',()=>{
  const {state,barriers,view,run,camera}=rig();
  state.p.z=7.8;
  let closed=true;
  barriers.box(0,9.8,2,.005,-.25,3,.35,()=>closed);
  barriers.post(0,8.18,.36,0,1.18);
  barriers.box(0,9,4,1,2.9,5);
  view.toggle(state);run(60);
  between(camera.position.z,8.8,9.66);
  closed=false;run(1);
  between(camera.position.z,9,10.12);
  run(100);between(camera.position.z,11.25,11.4);
  barriers.post(0,8.5,.12,0,3);
  run(1);
  assert.ok(state.third&&state.hideRider);
  between(camera.position.z,7.83,8.1);
});

test('Chase avoids both moving bodies and terrain, even across the meridian',()=>{
  for(const obstruction of ['post','terrain','dynamic']){
    const {state,world,view,barriers,run,camera}=rig();
    const x=-C/2+1.47;
    state.p.x=C/2-.53;
    state.yaw=Math.PI/2;
    if(obstruction==='post')barriers.post(x,0,.2,0,3);
    if(obstruction==='terrain')world.surface=s=>s>=x&&s<0?2.86:0;
    if(obstruction==='dynamic')world.obstacles=p=>Math.abs(p.x-x)<.47?[{x,z:0,r:.2,low:0,high:3}]:[];
    view.toggle(state);run(120);
    const relative=wrap(toSHZ(camera.position).x-state.p.x,C);
    between(relative,.92,obstruction==='terrain'?1.99:1.69);
  }
});

test('Mount, reverse the perspective switch and return to a moving walking camera without a cut',()=>{
  for(const hz of [24,30,60,90,144]){
    const {camera,user,state,view,run}=rig();
    let pos=camera.position.clone(),rot=camera.quaternion.clone();
    function continuity(){
      between(pos.distanceTo(camera.position)*hz,0,10.7);
      between(rot.angleTo(camera.quaternion)*hz,0,3.25);
      pos.copy(camera.position);rot.copy(camera.quaternion);
    }
    for(let i=0;i<hz*3;i++){
      if(i===hz||i===Math.floor(1.36*hz)||i===2*hz)view.toggle(state);
      run(1,hz);continuity();
    }
    assert.equal(state.viewBlend,1);assert.ok(!state.hideRider);
    view.dismount(state);
    for(let i=0;i<hz;i++){
      camera.fov=defaultFov(camera.aspect);
      user.pose([.91,0,-i/hz],-.24,-.08);
      view.update(null,1/hz);continuity();
    }
    assert.ok(camera.position.distanceTo(toXYZ(.91,1.62,1/hz-1))<1e-6);
    view.mount(state);run(1,hz);view.reset();
    user.reset();const original=camera.position.clone();
    view.update(null,.05);assert.ok(camera.position.equals(original));
  }
});

test('Reduced motion suppresses pedal motion, landing kick, horizon roll and speed zoom',()=>{
  const {camera,state,run}=rig(16/9,true);
  run();
  const fov=camera.fov;
  Object.assign(state,{speed:12,lean:.23,pedalling:true});
  run(120);
  const eye=camera.position.clone();
  for(let i=0;i<60;i++){
    state.crank-=.25;state.impact=i===0?4:0;run(1);
    assert.equal(camera.fov,fov);
    between(camera.position.distanceTo(eye),0,.00001);
    between(Math.abs(camera.matrixWorld.elements[1]),0,.00001);
  }
});

test('A hop carries the camera through the apex and compresses gently on landing',()=>{
  const {camera,state,run}=rig();
  run();
  const y=camera.position.y;
  state.grounded=false;
  for(let i=0;i<=30;i++){
    state.p.y=.32*Math.sin(i/30*Math.PI);
    run(1);between(camera.position.y-y-state.p.y,-.0001,.0001);
  }
  state.grounded=true;state.impact=3.6;run(1);state.impact=0;run(5);
  between(y-camera.position.y,.008,.017);
  run(60);between(y-camera.position.y,0,.0001);
});

test('Mount progress and dismount collision guard keep the lens outside a closing panel',()=>{
  const {camera,user,state,view,barriers,run}=rig();
  assert.equal(state.mountBlend,0);run(12);between(state.mountBlend,.25,.49);
  run(24);assert.equal(state.mountBlend,1);
  view.toggle(state);run();
  view.dismount(state);
  user.pose([.85,0,0],0,-.25);
  barriers.box(0,1.51,6,.004,0,3);
  view.update(null,1/60);
  between(camera.position.z,1.27,1.397);
});

test('Stopping against a wall settles in cockpit or chase, never the in-between fade',()=>{
  const {state,barriers,view,run}=rig();
  for(let j=0;j<=14;j++){
    barriers.box(0,.83+j*.08,2,.006,-.2,3,0,()=>wall===j);
  }
  let wall=14;
  view.toggle(state);
  for(const k of [-1,1])for(let i=0;i<=14;i++){
    wall=k<0?14-i:i;
    run(72);
    assert.ok((state.hideRider&&state.viewBlend===0)||(!state.hideRider&&state.viewBlend>=.253));
    if(wall===0)assert.ok(state.hideRider);
    if(wall===14)assert.ok(!state.hideRider);
  }
});


test('Bridge side view clears a passing head without snapping through the rider',()=>{
  const person={x:1.08,z:-5,r:.213,low:0,high:1.71};
  const crowd={bodies:[person],traffic:[]};
  const {world,state,view,run,camera}=rig(16/9,false,crowd);
  world.obstacles=p=>Math.abs(person.z-p.z)<1.06?crowd.bodies:[];
  view.toggle(state);view.look(-1.39,-.048);
  run(65);
  state.speed=8.72;
  const last=camera.position.clone();
  for(let n=0;n<60;n++){
    person.z+=.17;
    view.look(0,0);run(1);
    between(camera.position.distanceTo(last),0,.055);
    between(state.viewBlend,.99,1);
    last.copy(camera.position);
  }
});

test('A close chase camera clears the head of a walker at the lens and keeps solid walls in front',()=>{
  const person={x:-2,z:3.61,r:.22,low:0,high:1.78};
  const crowd={bodies:[person],traffic:[]};
  const {world,state,barriers,view,run,camera}=rig(16/9,false,crowd);
  world.obstacles=()=>crowd.bodies;
  view.toggle(state);view.look(0,-.217);run(72);
  const last=camera.position.clone();
  for(let n=0;n<120;n++){
    person.x+=.033;
    run(1);
    if(Math.abs(person.x)<.34)between(camera.position.y,1.92,2.21);
    between(camera.position.distanceTo(last),0,.065);
    between(state.viewBlend,.94,1);
    last.copy(camera.position);
  }
  barriers.box(0,2,5,.01,0,3);run(1);
  between(camera.position.z,1.6,1.9);
});
