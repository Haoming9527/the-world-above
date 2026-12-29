import {test} from 'node:test';
import assert from 'node:assert/strict';
import {MeshStandardMaterial,PerspectiveCamera,Scene,Vector3} from 'three';
import {Barriers,Player} from '../src/controls/physics.js';
import {localWorld} from '../src/controls/walk.js';
import {toXYZ,toSHZ,mix} from '../src/base/space.js';
import {decks} from '../src/quay/plinth.js';
import {works} from '../src/quay/works.js';
import {COURT} from '../src/quay/address.js';
import {FLOOR,dockAccess,ramp,descent,stair,height} from '../src/harbour/plan.js';
import {walkways,brow} from '../src/harbour/ramp.js';
import {pontoons} from '../src/harbour/dock.js';
import {parapet} from '../src/harbour/embankment.js';
import {shelter} from '../src/harbour/shelter.js';
import {safetyGate} from '../src/harbour/doors.js';

function landing(){
  const mat=new MeshStandardMaterial();
  const m=new Proxy({},{get(){return mat}});
  const world=localWorld({height:(x,z)=>z>=-132?0:-5},{});
  const barriers=new Barriers();
  const app={scene:new Scene(),barriers,world,settings:{tier:2},actions:{add(){}},
    quay:{m,light:{decorate(){}}},fleet:{vessels:[{gate:0}]}};
  const K=works(app),access=decks(app);
  access.rect(-190,110,-132,-118,COURT);
  dockAccess(access,barriers);
  parapet(K,m);pontoons(K,m);walkways(K,m,access);shelter(app,K,m);
  const gate=safetyGate(app,K);
  const camera=new PerspectiveCamera();
  return {world,user:new Player(camera,barriers),barriers,gate,app,camera};
}

test('A rigid gangway follows its chord from the float to the quay',()=>{
  const b=brow();
  const inv=b.f.mat.clone().invert();
  for(let j=0;j<=512;j++){
    const s=mix(ramp.a,ramp.b,j/512);
    const h=b.cross(s),p=toXYZ(s,h,-134.29).applyMatrix4(inv);
    assert.ok(Math.abs(p.y-p.x*Math.tan(b.rise))<2e-12);
    assert.ok(h>=height(s)-1e-10 && h<=height(s)+.044);
    if(!j)assert.ok(Math.abs(h-FLOOR)<1e-10);
    if(j===512)assert.ok(Math.abs(h-COURT)<1e-10);
  }
  assert.ok(Math.tan(b.rise)<.055);
  assert.ok(b.mid>.042 && b.mid<.044);
});

test('Walk and run both ways along both entrances, across the float and through the landing joints',()=>{
  const {world,user}=landing();
  const testPath=(path,dt,run)=>{
    const speed=run?4.28:1.54;
    const [s,z,h]=path[0];
    user.pose([s,h,z],0,0);
    let steps=0;
    for(let i=1;i<path.length;i++){
      const [x,z,target]=path[i],p=user.p;
      const length=Math.hypot(x-p.x,z-p.z);
      user.yaw=Math.atan2(p.x-x,p.z-z);
      const axis=new Vector3(x-p.x,0,z-p.z).normalize();
      const remaining=()=>(x-p.x)*axis.x+(z-p.z)*axis.z;
      for(let k=0;remaining()>.0004 && k<Math.ceil(length/speed/dt)+60;k++){
        const sy=p.y;
        user.tick(Math.min(dt,remaining()/speed),{x:0,z:-1,run},world);
        assert.ok(Math.abs(p.y-sy)<dt*speed*.49+.0006);
        assert.ok(p.y>=FLOOR-.0002 && p.y<=COURT+.0002);
        steps++;
      }
      user.velocity.set(0,0,0);
      assert.ok(Math.hypot(p.x-x,p.z-z)<.002,JSON.stringify({path,p,target:[x,z],dt,run}));
      assert.ok(Math.abs(p.y-target)<.0012);
    }
    return steps;
  };
  const stairs=[[.468,-126,COURT],[.468,-138.75,FLOOR],[13,-138.75,FLOOR],[13,-139.91,FLOOR]];
  const ramped=[[44.434,-126,COURT],[44.434,-134.26,COURT],[11.302,-134.26,FLOOR],[11.302,-138.75,FLOOR],[13,-138.75,FLOOR],[13,-139.91,FLOOR]];
  let steps=0;
  for(const hz of [10,30,60,120])for(const run of [true,false]){
    for(const path of [stairs,ramped]){
      steps+=testPath(path,1/hz,run);
      steps+=testPath([...path].reverse(),1/hz,run);
    }
  }
  assert.ok(steps>12000);
});

test('Flying visitors can land on every part of the ramp, stay on deck, and never fall through a rail',()=>{
  const {world,user}=landing();
  for(let i=0;i<56;i++){
    const s=mix(ramp.a+.13,ramp.b-.13,i/55);
    user.pose([s,3.28,-134.215],0,.12);
    user.fly(true,world);assert.ok(user.fly(false,world));
    const p=user.p;
    assert.ok(Math.abs(p.y-brow().cross(s))<1e-5);
    user.yaw=i%2?Math.PI:0;
    for(let j=0;j<20;j++)user.tick(.1,{x:0,z:-1,run:true},world);
    assert.ok(p.z>ramp.c+.211 && p.z<ramp.d-.211);
  }
  for(const x of [-3,.46,7,9.55,11.37,13,14.6,16.71,22.33,25.81]){
    user.pose([x,FLOOR,-138.73],0,0);
    for(let j=0;j<20;j++)user.tick(.1,{x:0,z:-1,run:true},world);
    assert.ok(user.p.z>-140.742);
    assert.ok(Math.abs(user.p.y-FLOOR)<.0001);
  }
});

test('Shore leaves mirror the ship interlock and clear the plate on both sides',()=>{
  const {app,camera,gate}=landing();
  toXYZ(13,0,-138,camera.position);
  for(let i=0;i<=120;i++){
    const t=i/120;
    app.fleet.vessels[0].gate=t;
    gate.update(camera);
    const [l,r]=gate.leaves;
    assert.ok(Math.abs(l.g.position.x+r.g.position.x)<1e-7);
    const gap=2*r.g.position.x-1.242;
    assert.ok(gap>=.007);
    if(!i)assert.ok(gap>2.5);
    if(i===120)assert.ok(gap<.009);
  }
});
