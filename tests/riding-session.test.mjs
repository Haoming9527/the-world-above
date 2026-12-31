import test from 'node:test';
import assert from 'node:assert/strict';
import {setImmediate as ready} from 'node:timers/promises';
import {PerspectiveCamera,Scene,Texture} from 'three';
import {Barriers,Player} from '../src/controls/physics.js';
import {createCycles} from '../src/cycles/index.js';
import {cycling} from '../src/riding/index.js';

const depot={loader:{load:()=>new Texture()}};
const cycles=await createCycles(depot);
function visit(){
  const barriers=new Barriers(),camera=new PerspectiveCamera(60,16/9,.035,26000);
  const user=new Player(camera,barriers),scene=new Scene();
  user.pose([0,0,3],0,-.22);
  const messages=[];
  const app={barriers,camera,user,scene,depot,ward:{garden:{cycles}},
    world:{surface:()=>0,describe:()=>({zone:'street',title:'Tamarind Quay'})},
    rig:{uniforms:{uNight:{value:0}}},quay:{light:{decorate(){}}},
    actions:{reset(){},notice(text){messages.push(text)}},settings:{tier:2},
    ui:{busy:false},trip:{active:false}};
  const b=app.bikes=cycling(app);
  const tick=(frames=1,x=0,z=0,run=false)=>{
    for(let i=0;i<frames;i++){
      b.advance(1/60,{x,z,run});b.refresh();b.camera(1/60);b.update(1/60);
    }
  };
  return {...app,b,tick,messages};
}

test('a pending summon is cancellable and does not duplicate the personal bicycle',async()=>{
  const {b,scene,barriers,ui,user,world}=visit();
  assert.ok(b.summon());assert.ok(!b.summon());
  b.reset();await ready();
  assert.ok(!b.personal);assert.equal(scene.children.length,0);
  assert.ok(b.summon());ui.busy=true;await ready();
  assert.ok(!b.personal);assert.equal(scene.children.length,0);
  ui.busy=false;
  assert.ok(b.summon());await ready();
  const personal=b.personal;
  assert.ok(personal&&personal===b.near);
  for(let n=1;n<=32;n++){
    const before=personal.barriers;
    user.pose([n*10,0,3],0,-.22);
    assert.ok(b.summon());
    assert.equal(b.personal,personal);
    assert.equal(b.moved.length,1);
    assert.equal(barriers.items.length,3);
    assert.equal(scene.children.length,1);
    assert.ok(personal.p.x===n*10&&personal.p.z<3);
    for(const a of barriers.grid.values())assert.ok(!a.some(o=>before.includes(o)));
  }
  world.describe=()=>({zone:'street',title:'Second Bloom'});
  assert.ok(!b.summon());
  assert.equal(b.personal,personal);
});

test('rapid mounting and leaving never strands barriers or reuses a stale prompt through a wall',async()=>{
  const {b,tick,user,barriers,scene}=visit();
  b.summon();await ready();
  const wall=barriers.box(0,2.3,7,.03,0,3);
  assert.ok(!b.use());assert.ok(!b.active);
  barriers.remove(wall);
  for(let i=0;i<24;i++){
    assert.ok(b.use());tick(3);
    assert.equal(b.active,b.personal);
    assert.equal(barriers.items.length,0);
    b.use();tick(3);
    assert.ok(!b.active&&b.near===b.personal);
    assert.ok(user.p.distanceTo(b.personal.p)>.5);
    assert.equal(barriers.items.length,3);
    assert.equal(scene.children.length,1);
  }
});

test('a moving dismount brakes after a hop, parks once and can be remounted after streaming out',async()=>{
  const {b,tick,user,barriers,scene,ui}=visit();
  b.summon();await ready();b.use();tick(165,0,-1,true);
  const bike=b.active;
  b.hop();tick(4);assert.ok(!bike.grounded);
  b.use();assert.equal(b.active,bike);
  tick(155);
  assert.ok(!b.active&&bike.grounded&&!bike.speed);
  assert.equal(barriers.items.length,3);
  const p=bike.p.clone(),foot=user.p.clone();
  user.pose([600,0,3],0,0);tick();
  assert.equal(scene.children.length,0);assert.ok(!bike.model);
  user.pose(foot.toArray(),bike.yaw,-.21);tick();await ready();tick();
  assert.equal(scene.children.length,1);
  assert.ok(bike.p.equals(p)&&b.near===bike);
  assert.ok(b.use());tick(4);
  ui.busy=true;tick(6,1,-1);
  assert.ok(b.active===bike&&bike.p.equals(p));
  ui.busy=false;b.reset();
  assert.equal(barriers.items.length,3);
});
