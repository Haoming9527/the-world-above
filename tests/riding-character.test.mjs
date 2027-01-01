import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {BufferAttribute,CatmullRomCurve3,Group,Matrix4,Plane,Quaternion,Texture,Triangle,Vector3} from 'three';
import {decodeResidents} from '../src/residents/load.js';
import {mechanism,joints} from '../src/civic/articulation.js';
import {BB} from '../src/cycles/drive.js';
import {createCharacter} from '../src/riding/character.js';
import {tailor} from '../src/riding/tailor.js';
import {createCycles} from '../src/cycles/index.js';
import {createBikeModel} from '../src/riding/model.js';
import {bellGesture,touch,trip,returnAt,release,end} from '../src/riding/bell.js';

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

test('Both thumbs curl beneath the grip, with the left resting on the inner collar',()=>{
  const {frame,vehicle,c}=scene();
  const bar=vehicle.skeleton.bones[joints.steer].matrixWorld;
  const {lids}=costume.attributes;
  for(const side of [0,1]){
    const sign=side?1:-1;
    // Identify the distal pads in pre-fit glove coordinates (millimetres)
    // so moving the thumbs away from their target actually fails the test.
    const pad=hands[side].filter(i=>{
      if(!side){
        const u=costume.attributes.uv.getX(i);
        return u<.05&&1100*u>=29.5;
      }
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
      range(height/pad.length,-.031,-.018,'thumb height');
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

test('The turned edge of the buttoned sleeve fits over the glove at the bar',()=>{
  const {frame}=scene(),{lids}=costume.attributes;
  const lip=active.filter(i=>finish.getX(i)===211&&position.getX(i)>0&&
    lids.getY(i)>330&&Math.abs(lids.getZ(i))<18);
  assert.ok(lip.length>40,'insufficient samples along the bound edge');
  for(const steer of [-.65,0,.65]){
    frame({steer,lean:.32*steer,third:false,bell:0},.7);
    const hand=hands[0].map(i=>vertex(i).clone());
    const gaps=lip.map(i=>{
      const p=vertex(i);
      let d=Infinity;
      for(const q of hand)d=Math.min(d,p.distanceToSquared(q));
      return Math.sqrt(d);
    }).sort((a,b)=>a-b);
    range(gaps[Math.floor(gaps.length/2)],.002,.009,'median cuff-to-glove distance');
    range(gaps[Math.floor(gaps.length*.9)],.003,.013,'outside edge of cuff');
  }
});

test('The rolled sleeve resolves the folds drawn up against the wrist',()=>{
  const {lids}=costume.attributes,tri=costume.indices[0].array;
  const a=new Vector3(),b=new Vector3();
  for(const arm of [8,16]){
    const lengths=[];
    for(let j=0;j<tri.length;j++){
      const u=tri[j],v=tri[j%3===2?j-2:j+1];
      if(u>=v||finish.getX(u)!==211||ids.getX(u)!==arm)continue;
      const t=.5*(lids.getY(u)+lids.getY(v))-320;
      if(t< -100||t> -38)continue;
      a.fromBufferAttribute(position,u);b.fromBufferAttribute(position,v);
      lengths.push(1000*a.distanceTo(b));
    }
    assert.ok(lengths.length>1000);
    lengths.sort((a,b)=>a-b);
    // The narrowest folds turn over in about 10 mm.
    assert.ok(lengths[Math.floor(.9*lengths.length)]<5.5);
  }
});

test('The thumb web stays open and the binding moves with the reaching hand',()=>{
  const {lids}=costume.attributes,faces=costume.indices[0].array;
  const ref=position.array.slice(),a=new Vector3(),b=new Vector3(),c=new Vector3();
  // The thumb swings from underneath to the top of the grip. A normal
  // can turn through more than a right angle over the whole sweep.
  // Check for local inversions from frame to frame and absolute area
  // changes against the same unpressed mesh throughout.
  const previous=ref.slice(),prior=new Vector3(),current=new Vector3();
  function triangle(out,array,i){
    a.fromArray(array,3*faces[i]);
    b.fromArray(array,3*faces[i+1]);
    c.fromArray(array,3*faces[i+2]);
    return out.crossVectors(b.sub(a),c.sub(a));
  }
  try{
    const sweep=Array.from({length:49},(_,i)=>[Math.min(i/32,1),-.115*Math.max(0,(i-32)/16)]);
    for(const [reach,turn] of sweep){
      costume.thumb({reach,turn},0);
      let count=0,min=1,low=1,high=1;
      for(let j=0;j<faces.length;j+=3){
        const i=faces[j];
        if(finish.getX(i)!==13||position.getX(i)<0)continue;
        triangle(prior,ref,j);
        if(prior.length()<.38e-6)continue; // skip triangles below 0.19 mm²
        triangle(current,position.array,j);
        const area=current.length()/prior.length();
        low=Math.min(low,area);high=Math.max(high,area);
        triangle(prior,previous,j);
        min=Math.min(min,current.normalize().dot(prior.normalize()));
        count++;
      }
      assert.ok(count>16000);
      previous.set(position.array);
      assert.ok(min>.82,`triangle turned over, minimum normal dot ${min}`);
      assert.ok(low>.32&&high<1.9,`area ratio range ${low}–${high} at ${reach}, ${turn}`);
    }
    // Measure on the mounted rider, including wrist motion. The thumb
    // binding sweeps around the bar while the back strap barely slides.
    const {frame}=scene(),{uv}=costume.attributes;
    frame({third:false,bell:0},.7);
    const rest=hands[0].map(i=>vertex(i).clone());
    frame({third:false,bell:1},trip);
    const strap=[],edge=[];
    for(const [k,i] of hands[0].entries()){
      const y=lids.getZ(i)-256,z=lids.getY(i)-4,x=lids.getX(i)+74-.44*z;
      const distance=uv.getX(i)*1100,travel=rest[k].distanceTo(vertex(i));
      if(y>=34&&x>=43&&x<=110&&Math.abs(z+.16*y+.12*(x-74)+68)<=3)strap.push(travel);
      if(distance>=9&&distance<11)edge.push(travel);
    }
    assert.ok(strap.length>60&&edge.length>140);
    strap.sort((a,b)=>a-b);
    range(strap[strap.length>>1],.001,.004,'wrist strap displacement');
    range(Math.min(...edge),.034,.046,'inside binding displacement');
    range(Math.max(...edge),.055,.066,'outside binding displacement');
  }finally{
    costume.thumb({reach:0,turn:0},0);
  }
  assert.deepEqual(position.array,ref);
});

test('The exposed thumb tapers through the hinge before the nail bed',()=>{
  const {uv}=costume.attributes,sections=new Map();
  // Measure opposing points across the skin itself. The bent bone
  // changes direction during a stroke, so a world AABB is misleading.
  for(const i of hands[0]){
    const s=1100*uv.getX(i);
    if(s<18||s>37||uv.getY(i)===1)continue;
    if(!sections.has(s))sections.set(s,[]);
    sections.get(s).push(i);
  }
  const rings=[...sections].sort(([a],[b])=>a-b).map(([,ids])=>ids.sort((a,b)=>uv.getY(a)-uv.getY(b)));
  assert.ok(rings.length>=10);
  try{
    for(const [reach,turn] of [[0,0],[.5,0],[1,0],[1,-.115]]){
      costume.thumb({reach,turn},0);
      const a=new Vector3(),b=new Vector3();
      let smallest=Infinity;
      for(const ring of rings){
        const n=ring.length/2;
        assert.ok(Number.isInteger(n)&&n>=12);
        let diameter=0;
        for(let j=0;j<n;j++){
          a.fromBufferAttribute(position,ring[j]);
          b.fromBufferAttribute(position,ring[j+n]);
          diameter=Math.max(diameter,1000*a.distanceTo(b));
        }
        range(diameter,16,21,'thumb diameter (mm)');
        assert.ok(diameter<=smallest+.2,'joint projects beyond the shaft');
        smallest=Math.min(smallest,diameter);
      }
    }
  }finally{costume.thumb({reach:0,turn:0},0)}
});

test('The thumb and adjoining leather have no open or reversed edges',()=>{
  // Weld UV splits in the actual indexed hand. A puncture or an
  // inside-out triangle leaves a directed edge without its opposite.
  const {uv}=costume.attributes,faces=costume.indices[0].array;
  const hand=new Set(hands[0]),point=new Map(),id=new Map();
  for(const i of hand){
    const key=[position.getX(i),position.getY(i),position.getZ(i)].join(',');
    if(!point.has(key))point.set(key,point.size);
    id.set(i,point.get(key));
  }
  const count=new Map(),required=[];
  const edge=(a,b)=>id.get(a)*point.size+id.get(b);
  for(let j=0;j<faces.length;j+=3){
    const a=faces[j],b=faces[j+1],c=faces[j+2];
    if(!hand.has(a)||!hand.has(b)||!hand.has(c))continue;
    const insert=Math.min(uv.getX(a),uv.getX(b),uv.getX(c))<.8;
    for(const [u,v] of [[a,b],[b,c],[c,a]]){
      const key=edge(u,v);
      count.set(key,(count.get(key)??0)+1);
      if(insert){
        assert.notEqual(id.get(u),id.get(v));
        required.push(key,edge(v,u));
      }
    }
  }
  assert.ok(required.length>27000);
  for(const key of required)assert.equal(count.get(key),1,'unpaired thumb edge');
});

test('The glove stays sewn across UV islands during two bell strokes under braking',()=>{
  const {normal}=costume.attributes,rest=position.array.slice(),vertices=new Map(),joins=[];
  for(const i of hands[0]){
    const key=[position.getX(i),position.getY(i),position.getZ(i)].join(',');
    if(vertices.has(key))joins.push([vertices.get(key),i]);
    else vertices.set(key,i);
  }
  // The new inset replaces several donor islands with one seam
  // along its length. Count every welded pair, including the inset.
  assert.ok(joins.length>420);
  assert.equal(joins.filter(([i,j])=>costume.attributes.uv.getX(i)<.05&&
    costume.attributes.uv.getX(j)<.05).length,40);
  const hand=bellGesture(),bike={riding:true,bell:0};
  try{
    for(let step=0;step<=156;step++){
      if(step===1||step===21)bike.bell++;
      hand.update(bike,1/120,step/120);
      costume.thumb(hand,Math.sin(Math.PI*step/156));
      for(const [i,j] of joins)for(let k=0;k<3;k++){
        assert.equal(position.getComponent(i,k),position.getComponent(j,k));
        assert.equal(normal.getComponent(i,k),normal.getComponent(j,k));
      }
    }
    assert.equal(bike.strikes,2);
    assert.deepEqual(position.array,rest);
  }finally{costume.thumb({reach:0,turn:0},0)}
});

test('The rolled vent and thumb binding retain their lengths at full reach',()=>{
  const {lids}=costume.attributes,faces=costume.indices[0].array;
  // Trace actual intersections of each row of stitches through the
  // deformed triangles, independently of the solver's edge directions.
  function trace(pattern){
    const height=new Float64Array(position.count).fill(NaN),segments=[];
    for(const i of hands[0]){
      const y=lids.getZ(i)-256,z=lids.getY(i)-4,x=lids.getX(i)+74-.44*z;
      height[i]=pattern(x,y,z,i);
    }
    for(let j=0;j<faces.length;j+=3){
      const h=[faces[j],faces[j+1],faces[j+2]];
      if(!h.every(i=>Number.isFinite(height[i])))continue;
      const cuts=[];
      for(let k=0;k<3;k++){
        const a=h[k],b=h[(k+1)%3],s=height[a],t=height[b];
        if((s<0)!==(t<0))cuts.push([a,b,s/(s-t)]);
      }
      if(cuts.length===2)segments.push(cuts);
    }
    assert.ok(segments.length>30);
    function point([a,b,t]){
      return new Vector3().fromBufferAttribute(position,a)
        .lerp(new Vector3().fromBufferAttribute(position,b),t);
    }
    return ()=>segments.reduce((sum,[a,b])=>sum+point(a).distanceTo(point(b)),0);
  }
  const thumb=trace((x,y,z,i)=>{
    const {uv}=costume.attributes;
    if(uv.getX(i)>=.05)return NaN;
    const distance=uv.getX(i)*1100,arc=83.2*(uv.getY(i)-.5);
    return distance-10.76-.27*Math.cos(.092*arc)+2.7;
  });
  const vent=trace((x,y,z)=>y>32?Math.hypot(.58*(x-94),z+70+(x-94)*(.135+.011*(x-94)))-7.88:NaN);
  const open=thumb(),rim=vent();
  try{
    for(const [reach,turn] of [[.5,0],[1,0],[1,-.115]]){
      costume.thumb({reach,turn},0);
      range(thumb()/open,.96,1.04,'thumb binding length ratio');
      range(vent()/rim,.93,1.07,'vent perimeter ratio');
    }
  }finally{costume.thumb({reach:0,turn:0},0)}
});

test('Cotton courses follow the metric inset across the thumb seam',()=>{
  const {uv}=costume.attributes,faces=costume.indices[0].array;
  const courses=new Map(),edges=[];
  for(const i of hands[0]){
    const u=uv.getX(i),v=uv.getY(i);
    if(u>=.8)continue;
    const distance=u<.05?1100*u:160*(u-.5);
    const arc=(u<.05?83.2:160)*(v-.5);
    const side=Math.abs(arc+.15*distance);
    if(distance>10.9||Math.min(11.26-side,distance+8.27-.042*side*side)<-1.5)continue;
    courses.set(i,[arc,distance]);
  }
  for(let j=0;j<faces.length;j+=3){
    if(!courses.has(faces[j])||!courses.has(faces[j+1])||!courses.has(faces[j+2]))continue;
    for(let k=0;k<3;k++){
      const i=faces[j+k],l=faces[j+(k+1)%3],a=courses.get(i),b=courses.get(l);
      edges.push([i,l,Math.hypot(a[0]-b[0],a[1]-b[1])]);
    }
  }
  const a=new Vector3(),b=new Vector3();
  try{
    for(const [reach,turn,max] of [[0,0,.105],[.5,0,.105],[1,-.115,.105]]){
      costume.thumb({reach,turn},0);
      let sum=0,n=0;
      for(const [i,k,mm] of edges){
        const length=1000*a.fromBufferAttribute(position,i).distanceTo(b.fromBufferAttribute(position,k));
        if(length<=.4)continue;
        sum+=(mm/length-1)**2;n++;
      }
      assert.ok(n>=700);
      assert.ok(edges.some(([i,k])=>uv.getX(i)<.05&&uv.getX(k)>.05),'courses cross the seam');
      range(Math.sqrt(sum/n),0,max,'RMS relative course length error');
    }
  }finally{costume.thumb({reach:0,turn:0},0)}
});

test('The left thumb meets the actual moving paddle, including under braking and steering lock',async t=>{
  const depot={loader:{load:()=>new Texture()}},cycles=await createCycles(depot);
  const people={setCyclist(person){this.rider=person}};
  const rig=await createBikeModel({depot,ward:{garden:{cycles}},crowd:{people},quay:{light:{decorate(){}}},
    settings:{tier:3},rig:{uniforms:{uNight:{value:0}}}});
  t.after(()=>rig.dispose());

  // Recover the moving button's convex hull in millimetres from the
  // indexed draw. The dark connecting rod belongs to a different tile.
  const mesh=rig.shadowLayer.children[0],{skeleton}=mesh;
  const hammer=skeleton.getBoneByName('bell thumb');
  const {index,attributes:{position:p,skinIndex,uv}}=rig.caster,planes=[];
  const tile=i=>4*(3-Math.floor(4*uv.getY(i)))+Math.floor(4*uv.getX(i));
  for(let j=0;j<index.count;j+=3){
    const i=index.getX(j);
    if(skeleton.bones[skinIndex.getX(i)]!==hammer||tile(i)!==7)continue;
    const corners=[0,1,2].map(k=>new Vector3().fromBufferAttribute(p,index.getX(j+k)).multiplyScalar(1000));
    planes.push(new Triangle(...corners).getPlane(new Plane()));
  }
  assert.equal(planes.length,100);
  const {uv:skin,normal}=costume.attributes,indices=costume.indices[0].array;
  const thumb=hands[0].filter(i=>skin.getX(i)<.05),points=[],faces=[];
  for(const i of thumb)points[i]=new Vector3();
  for(let j=0;j<indices.length;j+=3){
    const a=indices[j],b=indices[j+1],c=indices[j+2];
    if(points[a]&&points[b]&&points[c])faces.push([a,b,c]);
  }
  assert.ok(faces.length>3000);
  // Skin vertices can clear a facet while their triangle cuts a ridge.
  // Clip the entire triangle to the button's supporting half spaces.
  function clip(polygon,margin){
    for(const plane of planes){
      const next=[];
      let a=polygon.at(-1),da=plane.distanceToPoint(a)-margin;
      for(const b of polygon){
        const db=plane.distanceToPoint(b)-margin;
        if((da<=0)!==(db<=0))next.push(a.clone().lerp(b,da/(da-db)));
        if(db<=0)next.push(b);
        a=b;da=db;
      }
      if(!next.length)return next;
      polygon=next;
    }
    return polygon;
  }
  const triangle=new Triangle(),along=new Vector3(-.65,0,.76).normalize();
  function patch(time){
    // Area inside a 0.35 mm shell is independent of vertex density.
    let area=0,lo=Infinity,hi=-Infinity,bottom=Infinity,top=-Infinity;
    for(const ids of faces){
      const poly=clip(ids.map(i=>points[i]),.35);
      if(!poly.length)continue;
      assert.equal(clip(poly,-.01).length,0,`skin through the button at ${time} s`);
      for(const i of ids){
        range(skin.getX(i)*1100,36,53.2,'distal pad (mm)');
        range(skin.getY(i),.75,1,'pad side opposite the nail');
      }
      for(let j=2;j<poly.length;j++)area+=triangle.set(poly[0],poly[j-1],poly[j]).getArea();
      for(const a of poly){
        lo=Math.min(lo,a.dot(along));hi=Math.max(hi,a.dot(along));
        bottom=Math.min(bottom,a.y);top=Math.max(top,a.y);
      }
    }
    return {area,width:hi-lo,height:top-bottom};
  }
  const seat=new Matrix4(),bike=new Matrix4(),bar=new Matrix4(),button=new Matrix4(),local=new Vector3();
  const axis=new Vector3(-89,20,99),origin=new Vector3(-218,1083,223);
  const length=axis.length();axis.normalize();
  const base=position.array.slice(),directions=normal.array.slice();
  function sample(state,dt){
    rig.root.rotation.z=state.lean;
    rig.update(state,dt);
    rig.root.updateMatrixWorld(true);
    const rider=people.rider;
    rider.sample(pose,model,seat,1);
    if(rider.first)rider.cockpit(pose,model);
    bike.copy(mesh.matrixWorld).invert().multiply(seat);
    bar.copy(skeleton.bones[joints.steer].matrixWorld).invert().multiply(bike);
    button.copy(hammer.matrixWorld).invert().multiply(bike);
    let gap=Infinity,collar=Infinity,height=-Infinity;
    for(const i of thumb){
      const v=vertex(i,rider.brake);
      local.copy(v).applyMatrix4(bar).multiplyScalar(1000).sub(origin);
      const t=local.dot(axis)/length;
      local.addScaledVector(axis,-t*length);
      if(t>=-.14&&t<.08){
        const radius=18-(t+.14)/.22;
        collar=Math.min(collar,local.length()-radius);
      }
      if(skin.getX(i)*1100>30)height=Math.max(height,local.y);
      const pt=points[i].copy(v).applyMatrix4(button).multiplyScalar(1000);
      let d=-Infinity;
      for(const plane of planes)d=Math.max(d,plane.distanceToPoint(pt));
      gap=Math.min(gap,d);
    }
    assert.ok(collar>-.2,'thumb rolled through the lock ring');
    return {gap,collar,height};
  }
  for(const third of [false,true])for(const steer of [-.65,0,.65]){
    const state={third,steer,riding:true,speed:7,grounded:true,lean:steer*.43,crank:-3.71,spin:-5,
      braking:steer!==0,bell:0};
    const rest=sample(state,.7);
    assert.ok(rest.height< -10&&rest.gap>35,'thumb starts curled under the bar');
    range(rest.collar,-.2,.8,'resting contact with grip (mm)');
    state.bell=1;
    assert.ok(sample(state,touch/2).gap>3,'thumb clears the lever on the way out');
    let previous=touch/2,initial;
    const down=Array.from({length:8},(_,j)=>touch+(trip-touch)*j/8);
    for(const time of [...down,trip,returnAt,(returnAt+release)/2,release]){
      const {gap}=sample(state,time-previous);
      previous=time;
      range(gap,-.01,.35,'thumb to moving button (mm)');
      const pressed=patch(time);
      assert.ok(pressed.area>4,'a patch of skin bears against the button');
      if(time===touch)initial=pressed;
      if(time===release)range(pressed.area/initial.area,.99,1.01,'contact after the spring returns');
      if(time===trip){
        range(people.rider.signal.turn,-.12,-.109,'downstroke angle');
        assert.ok(pressed.area>initial.area*1.2,'thumb pad spreads under load');
        range(pressed.width,Math.max(4.5,initial.width*.95),12,'loaded width (mm)');
        range(pressed.height,Math.max(3.2,initial.height*1.1),9,'loaded height (mm)');
      }
    }
    assert.ok(sample(state,(end-release)/2).gap>3,'thumb clears the returning lever');
    const returned=sample(state,(end-release)/2);
    assert.ok(returned.height< -10&&returned.gap>35);
    assert.equal(people.rider.signal.reach,0);
    assert.deepEqual(position.array,base);
    assert.deepEqual(normal.array,directions);
    const version=position.version;
    sample(state,1/60);
    assert.equal(position.version,version,'resting hands do not stream vertices');
  }
});
