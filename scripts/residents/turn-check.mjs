// Tug the real clapper, run the garden shift, then sample the production
// pose at each frame. Check material points on both decoded treads.
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import * as T from 'three';
import {ExtendedTriangle} from 'three-mesh-bvh';
import {decodeResidents} from '../../src/residents/load.js';
import {sample,wardrobe} from '../../src/residents/index.js';
import {clearApron,plantFeet,standingTurn} from '../../src/residents/turn.js';
import {greeting,expression,attend} from '../../src/residents/expression.js';
import {whistle,whistleTarget} from '../../src/residents/whistle.js';
import {smooth,toXYZ,Y} from '../../src/base/space.js';
import {shift} from '../../src/seedgarden/shift.js';
import {chime} from '../../src/seedgarden/hammer.js';
import {frame} from '../../src/seedgarden/site.js';
import {familySignal} from '../../src/seedgarden/signal.js';

const data=await decodeResidents(await readFile(process.argv[2]||'public/residents/quay.bin'));
const model=data.models[63%data.models.length];
const {position,ids,blend,finish}=model.attributes;
const lips=whistleTarget(model),bytes=new DataView(lips.data.buffer);
const pose=new Float32Array(data.bones*8+8),weights=new Float64Array(8);
const shoe=[[],[]];
for(let i=0;i<position.count;i++){
  if(finish.getX(i)%16===5)shoe[position.getX(i)>0?0:1].push(i);
}
const mm=x=>+(x*1000).toFixed(3);
const rotation=new T.Quaternion(),dual=new T.Quaternion();
function skin(out,pose,offset=0){
  rotation.fromArray(pose,offset);
  const scale=2/rotation.lengthSq();
  dual.fromArray(pose,offset+4).multiply(rotation.conjugate());
  out.applyQuaternion(rotation.conjugate().normalize());
  out.x+=scale*dual.x;out.y+=scale*dual.y;out.z+=scale*dual.z;
  return out;
}
const joint=(i,j=i)=>skin(new T.Vector3().fromArray(model.joints[j]),pose,8*i);
function vertex(i,out,pressure=0,shape=null){
  weights.fill(0);
  for(let k=0;k<4;k++){
    const w=blend.getComponent(i,k);
    if(!w)break;
    const slot=ids.getComponent(i,k)*8;
    for(let j=0;j<8;j++)weights[j]+=w*pose[slot+j];
  }
  out.fromBufferAttribute(position,i);
  if(shape)shape(i,out);
  if(pressure){
    const word=bytes.getUint32(8*(i-lips.start),true);
    const move=new T.Vector3(...[0,10,20].map(k=>((word>>>k&1023)-512)));
    out.addScaledVector(move,pressure/48000);
  }
  return skin(out,weights);
}
// Check the finger and sleeve side of the forearm against the two
// fitted layers. Include the current grip and the actual hem bend.
const body=new Map(),arms=[],clothes=[];
const index=model.indices[0].array;
function location(i){
  if(!body.has(i))body.set(i,new T.Vector3());
  return body.get(i);
}
for(let k=0;k<index.length;k+=3){
  const a=index[k],b=index[k+1],c=index[k+2];
  const code=finish.getX(a);
  const arm=code%16===0&&[8,9,16,17].includes(ids.getX(a));
  if(!arm){
    if(code!==86&&code!==4)continue;
    if(Math.min(position.getY(a),position.getY(b),position.getY(c))>1.11)continue;
    if(Math.max(position.getY(a),position.getY(b),position.getY(c))<.64)continue;
  }
  const tri=new ExtendedTriangle(location(a),location(b),location(c));
  (arm?arms:clothes).push({tri,a,bounds:new T.Box3()});
}
const lateral=new T.Vector3(),change=new T.Vector3();
function checkHands(hello,smile){
  const forward=new T.Vector3(0,0,1).applyQuaternion(rotation.fromArray(pose).normalize());
  const reach=(i,side)=>lateral.set(.102*side,-.992,.08)
    .applyQuaternion(rotation.fromArray(pose,8*i).normalize()).dot(forward)-.08;
  const left=reach(10,1),right=reach(18,-1);
  const open=smooth(.113,.291,hello)*(1-smooth(.668,.905,hello));
  function shape(i,p){
    const code=finish.getX(i);
    if(code===86){
      const h=Math.max(0,.944-p.y);
      const a=left*(1-.68*smooth(-.105,.144,-p.x));
      const b=right*(1-.68*smooth(-.105,.144,p.x));
      const c=.5*(a+b+Math.hypot(a-b,.031))-.111;
      const lift=.354*(c+Math.hypot(c,.035))*smooth(0,.069,h);
      p.z+=.004*smooth(0,.029,h)*smooth(.012,.089,Math.abs(left-right));
      p.z+=h*(Math.sin(.182+lift)-Math.sin(.182));
      p.y+=h*(Math.cos(.182)-Math.cos(.182+lift));
    }else if(code===96||code===192){
      const amount=code===192?4*open:p.x<0?1.39-.92*smile:1.12-.26*smile;
      p.addScaledVector(change.fromBufferAttribute(model.attributes.lids,i),amount/data.lids);
    }
  }
  for(const [i,point] of body)vertex(i,point,0,shape);
  const order=(a,b)=>a.bounds.min.x-b.bounds.min.x;
  for(const set of [arms,clothes]){
    for(const {tri,bounds} of set){
      tri.needsUpdate=true;
      bounds.makeEmpty().expandByPoint(tri.a).expandByPoint(tri.b).expandByPoint(tri.c);
    }
    set.sort(order);
  }
  let start=0;
  for(const a of arms){
    while(start<clothes.length&&clothes[start].bounds.max.x<a.bounds.min.x)start++;
    for(let k=start;k<clothes.length&&clothes[k].bounds.min.x<=a.bounds.max.x;k++){
      const b=clothes[k];
      if(a.bounds.intersectsBox(b.bounds)){
        assert(!a.tri.intersectsTriangle(b.tri),'Hand passed through cloth at '+a.a+' / '+b.a);
      }
    }
  }
}

function trial(hour,interval,offset,fps){
  const dt=1/fps,h=hour<7?.1136:0,voices=[];
  const user={p:new T.Vector3(53.392,.11392,-108.969)};
  const bell={at:toXYZ(53.379,1.876,-110.412),count:0};
  const mechanism=chime(1.876,()=>bell.count++);
  const time={hour,elapsed:offset};
  const crowd={table:[],settle:(id,_,__,seat,flags)=>({id,yaw:0,walk:0,travel:0,...flags})};
  const world={mechanisms:[],height:()=>h};
  const barriers={put(){}},ward={access:{floor:()=>({h})}};
  const sound={play:(name,p)=>voices.push(p)};
  const mei=shift({time,user,world,barriers,crowd,ward,sound},bell);
  const a=mei.visitor,look=wardrobe(63,data.models),signals=new Float32Array(6);
  const eye=toXYZ(user.p.x,user.p.y+1.64,user.p.z);
  const soles=shoe.map(foot=>foot.map(()=>new T.Vector3()));
  const loaded=[null,null],previous=[null,null],lifts=[0,0];
  let floor=1,gap=1,drag=0,settle=0,minFlex=180,maxFlex=0,lift=0;
  let voice=0,steps=0,frames=0,first=-1,speed=0,notes=0;
  for(let k=0;k<fps*(interval+5.62);k++){
    if(!k||k===Math.round(interval*fps))assert(mechanism.tug());
    mechanism.advance(dt);
    time.elapsed+=dt;mei.place(dt);
    const hello=greeting(look,a,time.elapsed);
    sample(data,look,pose,time.elapsed,a,hello);
    const pressure=whistle(a.replyAge);
    expression(signals,look,time.elapsed,a,true,pressure);
    const view=frame(a.s,a.z,a.yaw,a.h).mat.scale(look.stroll);
    attend(signals,pose,model,view,eye,time.elapsed,look,a,eye.distanceToSquared(new T.Vector3().setFromMatrixPosition(view)));
    const state=a.plant;
    if(state)plantFeet(pose,model,a);
    const raised=joint(17);
    clearApron(pose,model,a);
    if(raised.y>=1.213)assert(raised.equals(joint(17)),'Raised hand moved');
    if(k%Math.ceil(fps/10)===0)checkHands(hello,signals[0]);
    if(!state){loaded.fill(null);previous.fill(null);continue}
    frames++;
    const mat=frame(a.s,a.z,state.anchor,a.h).mat.scale(look.stroll);
    if(pressure>=.84){
      // Two centre points on opposite sides of the lip opening.
      const centre=vertex(10465,new T.Vector3(),pressure).lerp(vertex(10521,new T.Vector3(),pressure),.5);
      voice=Math.max(voice,centre.applyMatrix4(mat).distanceTo(voices[0]));
      notes++;
    }
    const axis=joint(12).sub(joint(20)).setY(0).normalize();
    const forward=new T.Vector3(0,0,1).applyQuaternion(rotation.fromArray(pose).normalize());
    let support=0,clearance=0;
    for(let j=0;j<2;j++){
      const i=10+8*j;
      const hip=joint(i),knee=joint(i+1),ankle=joint(i+2);
      assert(joint(0,i).distanceTo(hip)<.00001&&joint(i,i+1).distanceTo(knee)<.00001);
      assert(joint(i+1,i+2).distanceTo(ankle)<.00001);
      const thigh=knee.clone().sub(hip),calf=ankle.sub(knee);
      const angle=thigh.angleTo(calf)*180/Math.PI;
      minFlex=Math.min(minFlex,angle);maxFlex=Math.max(maxFlex,angle);
      assert(thigh.normalize().sub(calf.normalize()).normalize().dot(forward)>.8,'Knee reversed');
      const toe=joint(i+3).applyMatrix4(mat);
      if(previous[j])speed=Math.max(speed,toe.distanceTo(previous[j])*fps);
      previous[j]=toe;
      const points=soles[j];
      let low=1,edge=1;
      for(let n=0;n<points.length;n++){
        const p=vertex(shoe[j][n],points[n]);
        edge=Math.min(edge,(1-2*j)*p.dot(axis));
        low=Math.min(low,p.y);
        // The actor stays at a fixed point on the rim. Measure in its
        // tangent plane, retaining the real width scale and bearing.
        p.multiply(look.stroll).applyAxisAngle(Y,state.anchor);
      }
      clearance+=edge;
      assert(Math.abs(low-pose[pose.length-7+4*j])<.00001,'Contact shadow lost the sole');
      lift=Math.max(lift,low);floor=Math.min(floor,low);
      if(low>.005&&!lifts[j]){if(first===-1)first=j;steps++}
      lifts[j]=low>.005;
      if(low>.0002){loaded[j]=null;continue}
      support++;
      if(!loaded[j])loaded[j]=points.map(v=>v.clone());
      for(let n=0;n<points.length;n++){
        const v=points[n];
        const start=loaded[j][n];
        if(v.y>low+.0016)continue;
        const slip=Math.hypot(v.x-start.x,v.z-start.z);
        if(state.end===1)drag=Math.max(drag,slip);
        else settle=Math.max(settle,slip);
      }
    }
    assert(support>=1,'Both shoes airborne');
    gap=Math.min(gap,clearance);
  }
  assert.equal(bell.count,2);assert.equal(voices.length,1);assert(notes>0);
  assert.equal(mei.signal.state.pending,false);assert.equal(a.plant,null);
  assert.equal(first,hour<7?0:1);
  if(interval<1.61)assert.equal(steps,4);
  assert(floor>-.0001&&lift>.017&&lift<.026&&gap>.04);
  assert(minFlex>5&&maxFlex<40&&speed<1.55);
  assert(drag<.002&&settle<.005);
  assert(voice<(hour<7?.045:.08));
  return {hour,interval,frames,steps,lift:mm(lift),floor:mm(floor),gap:mm(gap),drag:mm(drag),
    settle:mm(settle),knee:[minFlex,maxFlex].map(x=>+x.toFixed(2)),speed:+speed.toFixed(3),voice:mm(voice)};
}
// A cut or a missing host must not leave an outstanding second tug.
for(const how of ['clear','absent','gap','rewind']){
  const bell={at:toXYZ(53.379,1.876,-110.412),count:0};
  const actor={s:54.071,h:.1136,z:-109.232};
  const signal=familySignal(bell);
  bell.count++;signal.advance(.01,true,actor);
  bell.count++;signal.advance(.85,true,actor);
  assert(signal.state.pending);
  if(how==='clear')signal.clear();
  else signal.advance(how==='gap'?3:how==='rewind'?-.01:.03,how!=='absent',actor);
  assert(!signal.state.pending);
}
for(const dt of [-.01,1.1]){
  const actor={yaw:0};
  standingTurn(actor,.06,0,1,.4,false,true,0);
  assert(actor.plant);
  standingTurn(actor,dt,0,0,0,false,true,0);
  assert(!actor.plant);
}
// The same base mesh appears on several figures. Only the gardener's
// hanging arms need space around this apron. Preserve the walking clip.
for(const overrides of [{id:7},{walk:.84},{service:false},{seat:1}]){
  const actor={id:63,service:true,walk:0,...overrides};
  sample(data,wardrobe(actor.id,data.models),pose,1.37,actor,-1);
  const original=pose.slice();
  clearApron(pose,model,actor);
  assert.deepEqual(pose,original);
}
const report=[];
for(const hour of [6.3,8])for(const [interval,offset,fps] of [[.867,0,60],[1.18,2.64,30],[1.55,3.1,24],[2.61,5.76,60],[5.2,1.2,30]]){
  report.push(trial(hour,interval,offset,fps));
}
console.table(report);
