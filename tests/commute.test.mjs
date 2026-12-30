import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as T from 'three';
import {groundQuat,toXYZ,toSHZ,Y} from '../src/base/space.js';
import {lightRig} from '../src/base/day.js';
import {additionalShifts,alongside} from '../src/citylife/commute.js';
import {walks,lanes} from '../src/citylife/lines.js';
import {circuit,Walking} from '../src/citylife/route.js';
import {course} from '../src/citylife/course.js';
import {courtesy} from '../src/citylife/courtesy.js';
import {Rider} from '../src/citylife/rider.js';
import {onDuty} from '../src/citylife/hours.js';
import {decodeResidents} from '../src/residents/load.js';
import {wardrobe,sample} from '../src/residents/index.js';
import {contactShadows,project} from '../src/residents/shadows.js';
import {gradeRotation,receiverType,solarRatio} from '../src/residents/grade.js';
import {upright} from '../src/residents/turn.js';
import {deckHeight as footing} from '../scripts/citylife/surface.mjs';

const paths=new Map(walks.map(([name,,,knots])=>[name,Object.assign(circuit(knots),{name})]));
const departures=[];
additionalShifts((id,name,station,hours,offset)=>departures.push({id,name,station,hours,offset}));

test('morning departures have unique tickets and keep to the surveyed deck',()=>{
  assert.equal(departures.length,85);
  assert.equal(new Set(departures.map(p=>p.id)).size,85);
  assert.equal(departures.filter(p=>onDuty(6.3,p.hours)).length,78);
  assert.equal(departures.filter(p=>p.offset).length,8);
  for(const [i,{station,hours,name,offset}] of departures.entries()){
    const path=paths.get(name)??course(lanes.find(x=>x[0]===name)[4],footing);
    assert.ok(station>0&&station<path.length,name+' station '+station);
    if(!offset)continue;
    assert.equal(departures[i-1].hours,hours);
    const other=alongside(path,offset);
    for(let d=0;d<path.length;d+=.08){
      const a=path.at(d+1.282),b=other.at(d);
      assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>.68,'space for a full step at '+d);
      if(b.z< -132&&b.z> -332)assert.ok(Math.abs(b.x-82.667)<2.3);
      if(b.z> -133||b.z< -332){
        const mid=path.at(d);
        assert.ok(Math.hypot(mid.x-b.x,mid.z-b.z)<1e-6);
      }
    }
  }
});

test('two people draw into file before steering around a visitor',()=>{
  const path=paths.get('Spindle'),other=alongside(path,.92);
  const view={x:81.15,y:footing(81.15,-236.6),z:-236.6};
  const group=[path,other].map((p,i)=>new Walking(41+i,{speed:1.34},p,208-1.282*i,1.3*i));
  const swarm=courtesy();
  let paired=false,single=false;
  for(let j=0;j<=30*27;j++){
    const time=j/30;
    swarm(group,[],time,view);
    const [a,b]=group.map(w=>w.advance(time,view,footing,()=>true));
    const dz=Math.abs(a.z-b.z);
    paired||=Math.abs(a.s-b.s)>.75&&dz<.48;
    single||=Math.abs(a.z-view.z)<2&&dz>.94;
    assert.ok(Math.hypot(a.s-b.s,dz)>.43);
    for(const p of [a,b])assert.ok(Math.hypot(p.s-view.x,p.z-view.z)>.477);
  }
  assert.ok(paired&&single);
  assert.ok(group.every(w=>w.actor.z<view.z-6));
});

test('a visitor beside the gangway elbow leaves both lanes open',()=>{
  const path=paths.get('Reed Line');
  const view={x:11.8,y:footing(11.8,-136),z:-136};
  const group=[72,74,134,137].map((d,i)=>new Walking(82050+i,{speed:1.244},path,d,.327*i));
  const swarm=courtesy();
  for(let j=0;j<30*30;j++){
    const time=j/30;
    swarm(group,[],time,view);
    for(const w of group){
      const a=w.advance(time,view,footing,()=>true);
      assert.ok(Math.hypot(a.s-view.x,a.z-view.z)>.477);
    }
  }
  for(const w of group)assert.ok(w.actual-w.distance>34);
});

test('a distant cyclist still brakes for a stopped rider',()=>{
  const [,type,speed,,knots]=lanes.find(([name])=>name==='Doors');
  const path=course(knots,footing);
  const riders=[36,26].map((s,i)=>new Rider(50+i,path,s/path.length,type,1,speed));
  const [lead,tail]=riders;
  const far={x:0,y:55,z:0};
  for(const w of riders)w.reset(0);
  lead.speed=0;
  for(let i=1;i<360;i++){
    tail.decide(far,{x:0,z:0},[],riders);
    tail.step(i/60,far);
    assert.ok(lead.actual-tail.actual>lead.rear+tail.front+.54);
  }
  assert.ok(tail.speed<.01);
});

const data=await decodeResidents(await readFile(new URL('../public/residents/quay.bin',import.meta.url)));
const count=data.bones*8,pose=new Float32Array(count+8);
function pivot(model,i){
  const pair=[];
  const y=project(pair,0,pose,i,model.joints[i],0,0,0);
  return new T.Vector3(pair[0],y,pair[1]);
}

test('the gait stays on the deck while head and arms balance about the hips',()=>{
  let worst=0;
  for(const [id,m] of data.models.entries()){
    const look=wardrobe(82000+id,data.models);
    for(const [s,z,yaw] of [[81.12,-164,Math.PI],[84.02,-300,0],[28,-133.77,-Math.PI/2],[19,-134.85,Math.PI/2]]){
      const h=footing(s,z),a={s,h,z,yaw,footing,walk:1};
      const tilt=gradeRotation(a,new T.Quaternion());
      const frame=groundQuat(s).multiply(new T.Quaternion().setFromAxisAngle(Y,yaw)).multiply(tilt);
      const mat=new T.Matrix4().compose(toXYZ(s,h,z),frame,look.stroll);
      for(let j=0;j<data.walk;j+=2){
        a.travel=(j/data.walk-look.phase)*look.stride;
        sample(data,look,pose,0,a,-1);
        const before=pivot(m,0),head=pivot(m,5).sub(before);
        const shoulders=pivot(m,9).distanceTo(pivot(m,17));
        upright(pose,m,tilt);
        assert.ok(before.distanceTo(pivot(m,0))<1e-6);
        assert.ok(Math.abs(shoulders-pivot(m,9).distanceTo(pivot(m,17)))<1e-6);
        assert.ok(head.angleTo(pivot(m,5).sub(before).applyQuaternion(tilt))<.015);
        for(const i of [count,count+4]){
          const foot=toSHZ(new T.Vector3().fromArray(pose,i).applyMatrix4(mat));
          worst=Math.max(worst,Math.abs(foot.y-footing(foot.x,foot.z)-pose[i+1]));
        }
      }
    }
  }
  assert.ok(worst<.002,'vertical error '+worst+' m');
});

test('the cast includes surveyed grades, distance coverage and the current light',()=>{
  const rig=lightRig(),group=new T.Group();
  const light=contactShadows(group,rig,{uniforms:{}},4);
  const mesh=group.getObjectByName('Quay • distant shade');
  const eye=toXYZ(0,55,-5);
  const s=81.29,z=-311,h=footing(s,z);
  const a={id:82000,s,z,h,street:'Spindle',footing,yaw:Math.PI,walk:1,travel:113};
  const tilt=gradeRotation(a,new T.Quaternion()),look=wardrobe(a.id,data.models);
  const rotation=groundQuat(s).multiply(new T.Quaternion().setFromAxisAngle(Y,a.yaw)).multiply(tilt);
  const mat=new T.Matrix4().compose(toXYZ(s,h,z),rotation,look.stroll);
  sample(data,look,pose,0,a,-1);upright(pose,data.models[0],tilt);
  rig.set(6.3);
  function exposure(cover){
    light.reset({position:eye});
    light.put(mat,321,pose,count,a,data.models[0],Infinity,true,null,cover);light.flush();
    return mesh.geometry.attributes.tint.getX(0);
  }
  const full=exposure(1);
  assert.equal(mesh.count,1);
  assert.ok(full>0&&full<1);
  assert.equal(mesh.instanceMatrix.array[11],1);
  assert.ok(Math.abs(exposure(.42)/full-.42)<.0001);
  exposure(0);assert.equal(mesh.count,0);
  const sun=new T.Vector3(0,.16,-1).normalize(),m=new T.Matrix4().elements;
  const opposite=solarRatio(new T.Vector3(0,.16,1),sun,m,sun.y,true);
  assert.ok(opposite>solarRatio(new T.Vector3(0,.16,-1),sun,m,sun.y,true));
  assert.equal(receiverType({...a,s:16,z:-134,street:'Reed Line'}),3);
  assert.equal(receiverType({...a,s:1,z:-138,street:'Reed Line'}),2);
  light.dispose();
});
