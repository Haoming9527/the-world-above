import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {BufferAttribute,CatmullRomCurve3,Group,Matrix4,Quaternion,Vector3} from 'three';
import {decodeResidents} from '../src/residents/load.js';
import {mechanism,joints} from '../src/civic/articulation.js';
import {BB} from '../src/cycles/drive.js';
import {createCharacter} from '../src/riding/character.js';
import {tailor} from '../src/riding/tailor.js';

const {models,bones}=await decodeResidents(await readFile(new URL('../public/residents/quay.bin',import.meta.url)));
const model=models[0],costume=tailor(model);
const {position,finish,ids,blend}=costume.attributes;
const active=[...new Set(costume.indices[0].array)];
const hands=[1,-1].map(sign=>active.filter(i=>finish.getX(i)===13&&position.getX(i)*sign>0));
const shoes=[1,-1].map(sign=>active.filter(i=>finish.getX(i)%16===5&&position.getX(i)*sign>0));
const tau=2*Math.PI,xAxis=new Vector3(1,0,0),yAxis=new Vector3(0,1,0);
const q=new Quaternion(),d=new Quaternion(),offset=new Vector3(),dq=new Float64Array(8);
const pose=new Float32Array(8*bones+8);
const point=new Vector3();
function range(n,lo,hi,what){
  assert.ok(n>=lo&&n<=hi,`${what} = ${n}, expected ${lo} through ${hi}`);
}

// Reproduce the quantized four-weight skinning computation independently.
// The hands include the mitt padding and the additional finger movement.
function transform(out,array,start=0){
  q.fromArray(array,start);
  const scale=2/q.length();
  q.normalize();d.fromArray(array,start+4).multiply(q.conjugate());
  return out.applyQuaternion(q.conjugate()).addScaledVector(offset.set(d.x,d.y,d.z),scale);
}
function joint(i,parent=i){
  return transform(new Vector3(...model.joints[i]),pose,parent*8);
}
function vertex(i,brake=0){
  point.fromBufferAttribute(position,i);
  dq.fill(0);
  for(let j=0;j<4;j++){
    const w=blend.getComponent(i,j);
    if(!w)continue;
    const a=ids.getComponent(i,j)*8;
    for(let k=0;k<8;k++)dq[k]+=w*pose[a+k];
  }
  if(brake&&finish.getX(i)===13&&blend.getX(i)===1){
    point.addScaledVector(offset.set(ids.getY(i)-128,ids.getZ(i)-128,ids.getW(i)-128),brake/6000);
  }
  return transform(point,dq);
}

function scene(){
  const root=new Group(),road=new Matrix4(),matrix=new Matrix4();
  const people={setCyclist(person,mounted){this.active=mounted?person:null}};
  const vehicle=mechanism(false,false);
  vehicle.headlight={position:[0,.733,-.236],beam:[0,-.16,-.987],bone:joints.fork};
  const c=createCharacter({crowd:{people}},root,0,vehicle,road);
  function frame(change={},dt=1/60){
    const s={riding:true,speed:7,steer:0,crank:0,grounded:true,third:true,lean:0,...change};
    road.makeRotationX(s.pitch||0);
    root.matrixWorld.copy(road).multiply(new Matrix4().makeRotationZ(s.lean));
    c.update(s,dt);
    vehicle.drive(s);
    if(s.riding){
      c.sample(pose,model,matrix,1);
      if(c.first)c.cockpit(pose,model);
      assert.ok(pose.every(Number.isFinite));
    }
    return s;
  }
  return {c,frame,matrix,road,people,vehicle};
}

test('The close rider reuses one fitted mesh and leaves the street wardrobe intact',()=>{
  assert.equal(costume,tailor(model));
  assert.notEqual(position,model.attributes.position);
  assert.ok(!model.attributes.finish.array.some((v,i)=>i%2===0&&v===13));
  assert.ok(active.length>model.count&&active.length<65536);
  const {c,frame,people}=scene();
  const clipped=new Set(c.cockpitIndex(costume).array);
  for(const i of clipped)assert.notEqual(ids.getX(i),5);
  for(const i of [...hands.flat(),...shoes.flat()])assert.ok(clipped.has(i));
  frame({mountBlend:0,third:false});
  assert.equal(c.coverage,0);
  frame({mountBlend:1,third:false});
  assert.ok(c.coverage===1&&c.first&&people.active===c);
  frame({viewBlend:.16,hideRider:true});
  assert.equal(c.coverage,0);
  assert.ok(c.keepHands);
  frame({viewBlend:1,hideRider:false});
  assert.ok(c.coverage===1&&!c.first);
  frame({riding:false});
  assert.equal(people.active,null);
});

test('Real trouser, ankle and shoe geometry stays aligned to each pedal, at rest and in motion',()=>{
  const {frame,matrix,road}=scene();
  let lowest=1,highest=-1,touch=1,lift=-1;
  const centre=new Vector3(),inverse=new Matrix4();
  for(let i=0;i<64;i++)for(const rest of [0,.4,1]){
    const phase=tau*(i+.46)/64;
    const state=frame({crank:-phase,pitch:.29*Math.sin(phase),rest,lean:.133*rest,
      steer:.65*Math.cos(phase),speed:rest?0:8,pedalling:!rest});
    inverse.copy(road).invert().multiply(matrix);
    for(let side=0;side<2;side++){
      const angle=phase+(side===0?Math.PI:0);
      centre.set(side===0?.145:-.145,BB[1]+.17*Math.cos(angle),.86-BB[2]+.17*Math.sin(angle));
      const pitch=side===0?state.leftPitch:state.rightPitch;
      let gap=1,ground=1;
      for(const i of shoes[side]){
        const p=vertex(i);
        if(rest&&side===0){
          ground=Math.min(ground,p.applyMatrix4(inverse).y);
        }else{
          p.sub(centre).applyAxisAngle(xAxis,pitch);
          if(Math.abs(p.x)<.048&&Math.abs(p.z)<.044)gap=Math.min(gap,p.y-.01255);
        }
      }
      if(rest&&side===0){
        if(rest===1){touch=Math.min(touch,ground);lift=Math.max(lift,ground)}
        else assert.ok(ground>0);
      }else{lowest=Math.min(lowest,gap);highest=Math.max(highest,gap)}
    }
  }
  range(lowest,-.00092,.00065,'tread compression');
  range(highest,-.00092,.00065,'tread gap');
  range(touch,-.00061,.00061,'ground support');
  range(lift,-.00061,.00061,'foot lift');
});

test('Both palms wrap the moving grips in cockpit and chase views at full steering lock',()=>{
  const {frame,vehicle,c}=scene(),start=new Vector3(),axis=new Vector3();
  const bar=vehicle.skeleton.bones[joints.steer].matrixWorld;
  let nearest=1,farthest=-1,coverage=8;
  for(let i=0;i<=18;i++)for(const third of [true,false]){
    frame({third,crank:-i*.5,steer:.66*(i-9)/9,braking:i%3===1});
    for(let side=0;side<2;side++){
      const sign=side?1:-1;
      start.set(sign*.218,1.083,.223).applyMatrix4(bar);
      axis.set(sign*.307,1.103,.322).applyMatrix4(bar).sub(start);
      const length=axis.length();
      axis.normalize();
      const across=axis.clone().cross(yAxis).normalize(),up=across.clone().cross(axis);
      let gap=1,bands=0;
      for(const id of hands[side]){
        const p=vertex(id,c.brake);
        p.set(-p.x,p.y,.86-p.z).sub(start);
        const t=p.dot(axis)/length;
        if(t<0||t>1)continue;
        const v=p.dot(up),u=p.dot(across),d=Math.hypot(u,v)-(.0155+.002*t);
        gap=Math.min(gap,d);
        if(d<.0032)bands|=1<<(Math.floor(8*(.5+Math.atan2(v,u)/tau))%8);
      }
      nearest=Math.min(nearest,gap);farthest=Math.max(farthest,gap);
      coverage=Math.min(coverage,bands.toString(2).replaceAll('0','').length);
    }
  }
  range(nearest,-.001,.001,'leather compression');
  range(farthest,-.001,.001,'grip gap');
  range(coverage,5,8,'angular coverage');
});

test('The left thumb bears against the inner collar, the right curls under the grip',()=>{
  const {frame,vehicle,c}=scene();
  const bar=vehicle.skeleton.bones[joints.steer].matrixWorld;
  const {lids}=costume.attributes;
  for(const side of [0,1]){
    const sign=side?1:-1;
    // Identify the distal pads in pre-fit glove coordinates (millimetres)
    // so moving the thumbs away from their target actually fails the test.
    const pad=hands[side].filter(i=>{
      const y=lids.getZ(i)+sign*256,z=lids.getY(i)+4*sign;
      const x=lids.getX(i)+74-.44*z;
      return y< -27&&x>=38&&x<=56&&z>=-45&&z<=-18;
    });
    assert.ok(pad.length>100);
    for(const steer of [-.62,0,.62])for(const third of [false,true]){
      frame({steer,third,braking:true,lean:steer*.61,crank:-3.13,pedalling:true},.7);
      const start=new Vector3(sign*.218,1.083,.223).applyMatrix4(bar);
      const axis=new Vector3(sign*.089,.020,.099);
      const length=axis.length();
      const up=axis.clone().cross(yAxis).cross(axis).transformDirection(bar);
      axis.transformDirection(bar);
      let lowest=1,height=0,area=0;
      for(const id of pad){
        const p=vertex(id,c.brake);
        p.set(-p.x,p.y,.86-p.z).sub(start);
        const t=p.dot(axis)/length;
        const radius=t<.08?.018-.001*(t+.14)/.22:.0155+.002*t;
        const distance=p.addScaledVector(axis,-t*length).length()-radius;
        lowest=Math.min(lowest,distance);
        height+=p.dot(up);
        if(distance<.0015)area++;
      }
      range(lowest,-.001,.001,'thumb pad contact');
      range(height/pad.length,side?-.031:-.007,side?-.018:.007,'thumb height');
      assert.ok(area>=5,'contact should extend beyond a single vertex');
    }
  }
});

test('Elbows, knees and collar stay attached through coasting, takeoff and landing',()=>{
  const {frame,c}=scene();
  let gap=0;
  for(let i=0;i<=240;i++){
    const t=i/240,steer=.66*Math.sin(4*tau*t),rest=Math.max(0,1-t*4);
    frame({crank:-Math.min(3,6*t),rest,speed:12*(1-rest),pedalling:t<.5,steer,
      lean:.133*rest,lamps:1,grounded:t<.51||t>=.75,impact:i===180?3.2:0});
    for(const a of [6,14]){
      for(const [i,b] of [[a,3],[a+1,a],[a+2,a+1],[a+3,a+2],[a+4,0],[a+5,a+4],[a+6,a+5]]){
        gap=Math.max(gap,joint(i).distanceTo(joint(i,b)));
      }
    }
    if(t>.5)assert.equal(c.ride.phase,3);
    if(t>.51&&t<.75)assert.equal(c.ride.lamps,0);
    if(t>=.75)assert.ok(c.ride.lampAxis.y<0);
  }
  range(gap,0,.00067,'joint attachment error');
});

test('Finger pads follow the actual lever arc from release to full braking',()=>{
  const {frame,c}=scene();
  const p=new Vector3();
  for(let side=0;side<=1;side++){
    const sign=side?1:-1;
    const pin=new Vector3(sign*(.218-.089*.055+.014),1.083-.020*.055-.014,.223-.099*.055-.041);
    const path=new CatmullRomCurve3([[0,0,0],[.016,0,-.004],[.081,.006,.045],[.094,.007,.061]]
      .map(([x,y,z])=>new Vector3(x*sign,y,z))).getSpacedPoints(52);
    for(const dt of [0,.01,.012,.02,.03,.5]){
      frame({braking:!!dt},dt||1);
      let min=1;
      for(const id of hands[side]){
        p.copy(vertex(id,c.brake));
        p.set(-p.x,p.y,.86-p.z).sub(pin).applyAxisAngle(yAxis,sign*.246*c.brake);
        for(const a of path){
          const gap=p.distanceTo(a)-.0045;
          min=Math.min(min,gap);
        }
      }
      range(min,-.0006,.0006,'index finger to lever gap');
    }
  }
});

test('Compact SNORM8 rider normals retain the glove and clothing highlights',()=>{
  const source=model.attributes.normal;
  const normal=new BufferAttribute(Int8Array.from(source.array,v=>Math.round(127*v)),3,true);
  const compact=tailor({...model,attributes:{...model.attributes,normal}});
  const low=compact.attributes.normal,high=costume.attributes.normal;
  const a=new Vector3(),b=new Vector3();
  let error=0,min=1;
  for(const i of active){
    if(![13,211].includes(finish.getX(i)))continue;
    a.fromBufferAttribute(low,i);b.fromBufferAttribute(high,i);
    min=Math.min(min,a.length());
    error=Math.max(error,a.angleTo(b));
  }
  range(min,.99,1.01,'normal length');
  range(error,0,.031,'angular deviation in radians');
});
