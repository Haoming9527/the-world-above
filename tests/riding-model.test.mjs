import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createCycles} from '../src/cycles/index.js';
import {BB,DRIVE_LINE,PITCH,BELT_TEETH} from '../src/cycles/drive.js';
import {WHEELBASE,HUB} from '../src/cycles/wheels.js';
import {joints} from '../src/civic/articulation.js';
import {createRide} from '../src/civic/ride.js';
import {catalogue} from '../src/civic/models.js';
import {createBikeModel} from '../src/riding/model.js';
import {touch,trip,release,spindle,paddle} from '../src/riding/bell.js';

const depot={loader:{load:()=>new T.Texture()}},cycles=await createCycles(depot);
const {stand,load}=await catalogue(depot,['stand','load']);
const near=(value,target,error=1e-7)=>assert.ok(Math.abs(value-target)<error,
  `${value} outside ${target} ± ${error}`);
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
function compile(m,kind='standard'){
  const shader={...T.ShaderLib[kind],uniforms:{}};
  m.onBeforeCompile(shader);
  return shader;
}

async function rig(index=0,parcel=false){
  const app={depot,ward:{garden:{cycles}},civic:{cycleStand:stand,cycleLoad:load},
    quay:{light:{decorate(){}}},settings:{tier:3},rig:{uniforms:{uNight:{value:0}}}};
  const model=await createBikeModel(app,index,parcel),{root}=model;
  const lod=root.getObjectByProperty('isLOD',true),bike=lod.levels[0].object.children[0];
  const chain=root.getObjectByName('Quay • roller drive'),legs=root.getObjectByName('Quay • folding stand');
  const patch=root.getObjectByName('Aster • ground contact');
  const state={lean:0,steer:0,crank:0,spin:0,speed:0,grounded:true,riding:true};
  function set(options={},dt=0){
    Object.assign(state,options);
    root.rotation.z=state.lean;
    model.update(state,dt);
    root.updateMatrixWorld(true);
  }
  set();
  return {app,model,root,lod,bike,chain,legs,patch,set,state,
    bone:name=>bike.skeleton.getBoneByName(name).matrixWorld};
}

test('Market and courier keep the rack paint and three LODs, without altering the traffic rigs',async()=>{
  for(let index=0;index<6;index++){
    const traffic=await createRide(cycles,{index});
    const parked=cycles.bicycle(index).children[0].levels[0].object;
    const first=await rig(index,index%2===1),second=await rig(index);
    assert.equal(first.bike.geometry,second.bike.geometry);
    assert.equal(first.chain.geometry,second.chain.geometry);
    assert.notEqual(first.bike.skeleton,second.bike.skeleton);
    assert.equal(first.bike.geometry.attributes.color,parked.geometry.attributes.color);
    assert.equal(first.bike.material.map,parked.material.map);
    assert.notEqual(first.bike.material,parked.material);
    assert.equal(traffic.skeleton.bones.length,Object.keys(joints).length);
    assert.equal(first.lod.levels.length,3);
    for(const [level,{object}] of first.lod.levels.entries()){
      const {geometry:g}=object.children[0],ids=g.attributes.skinIndex;
      const base=traffic.body.children[0].levels[level].object.children[0].geometry;
      assert.equal(g.attributes.position,base.attributes.position);
      assert.equal(!!object.getObjectByName('Quay • orchard delivery'),index%2===1);
      assert.equal(!!object.getObjectByName('Quay • roller drive'),level===0);
      const active=new Set();
      for(let i=0;i<g.index.count;i+=3){
        const a=ids.getX(g.index.getX(i)),b=ids.getX(g.index.getX(i+1)),c=ids.getX(g.index.getX(i+2));
        if(Math.max(a,b,c)<12)continue;
        assert.equal(a,b);assert.equal(b,c);
        active.add(first.bike.skeleton.bones[a].name);
      }
      assert.equal(active.has('left brake'),level<2);
      assert.equal(active.has('right brake'),level<2);
      assert.equal(active.has('bell thumb'),level===0);
    }
    first.app.settings.tier=0;
    first.set();
    assert.ok(first.lod.levels[1].distance<second.lod.levels[1].distance);
    first.model.dispose();second.model.dispose();traffic.dispose();
  }
});

test('Chain meshes have valid normals, indices, and no degenerate stamped faces',async()=>{
  const {chain,model}=await rig();
  const {index,attributes:{normal,position,skinIndex}}=chain.geometry;
  const a=v(),b=v(),c=v();
  assert.ok(position.count<65536&&index.array instanceof Uint16Array);
  for(let i=0;i<position.count;i++){
    near(a.fromBufferAttribute(normal,i).length(),1,.0001);
    assert.ok(skinIndex.getX(i)<chain.skeleton.bones.length);
  }
  for(let i=0;i<index.count;i+=3){
    a.fromBufferAttribute(position,index.getX(i));
    b.fromBufferAttribute(position,index.getX(i+1));
    c.fromBufferAttribute(position,index.getX(i+2));
    assert.ok(b.sub(a).cross(c.sub(a)).length()>1e-13);
  }
  model.dispose();
});

test('Near and rolling wheels resolve only wires at their true phase and steering angle',async()=>{
  for(const index of [0,1]){
    const {app,root,lod,set,bone,model}=await rig(index);
    const shell=root.getObjectByName('Aster • swept spokes');
    set({riding:false});
    assert.ok(!shell.visible&&!shell.castShadow&&!shell.material.depthWrite&&shell.material.forceSinglePass);
    const base=lod.levels.map(level=>level.object.children[0].geometry);
    assert.equal(base[0],model.caster,'A stationary wheel still casts the solid spoke geometry');
    const steer=.29,spin=-344.2,frontSpin=-363.18;
    set({steer,spin,frontSpin,speed:8,riding:true});
    assert.ok(shell.visible);
    const {uFork,uSpin,uSweep}=shell.material.uniforms;
    assert.equal(uFork.value,bone('fork'));
    near(uSpin.value.x,frontSpin%(Math.PI/4));
    near(uSpin.value.y,spin%(Math.PI/4));
    near(uSweep.value.x*Math.cos(steer),uSweep.value.y);
    near(uSweep.value.y,8/HUB/55);
    set({grounded:false});
    near(uSweep.value.x,uSweep.value.y);
    for(const [level,solid] of base.entries()){
      const swept=lod.levels[level].object.children[0].geometry;
      assert.equal(solid.attributes.position,swept.attributes.position);
      const removed=2*[32*34,32*8,12*6][level];
      assert.equal(solid.index.count-swept.index.count,3*removed);
      const retained=new Set(swept.index.array),wires=new Set(solid.index.array.filter(i=>!retained.has(i)));
      assert.equal(wires.size,2*[32*40,32*10,12*8][level]);
      for(const i of wires){
        const {skinIndex:j,position:p}=solid.attributes;
        assert.ok(j.getX(i)===joints.front||j.getX(i)===joints.rear);
        const z=j.getX(i)===joints.front?0:WHEELBASE;
        const r=Math.hypot(p.getY(i)-HUB,p.getZ(i)-z);
        assert.ok(r>.041&&r<.298);
      }
    }
    set({speed:0});
    assert.ok(shell.visible);
    near(uSweep.value.x,0);
    near(uSweep.value.y,0);
    app.camera=new T.PerspectiveCamera();
    app.camera.position.set(0,1.65,2);
    set({riding:false});
    assert.ok(shell.visible,'Nearby parked wires use pixel coverage at zero exposure');
    app.camera.position.set(0,1.65,9);
    set({});
    assert.ok(!shell.visible);
    for(const [i,{object}] of lod.levels.entries())assert.equal(object.children[0].geometry,base[i]);
    set({speed:2,riding:true});
    assert.ok(shell.visible);
    set({riding:false});
    assert.ok(!shell.visible);
    model.dispose();
  }
});

test('Each link closes on the next pin and travels 50 pitches per revolution. Coasting frees both wheels',async()=>{
  const {set,bone,model}=await rig();
  const links=Array.from({length:BELT_TEETH},(_,i)=>bone('link '+i));
  const initial=links.map(m=>m.clone());
  for(const crank of [0,-1.1,-17,-16022.75,-Math.PI*2]){
    set({crank});
    for(const [i,m] of links.entries()){
      const p=v().setFromMatrixPosition(m);
      near(p.x,DRIVE_LINE);
      const end=v(0,0,PITCH).applyMatrix4(m);
      near(end.distanceTo(v().setFromMatrixPosition(links[(i+1)%links.length])),0,1e-8);
      near(p.distanceTo(end),PITCH,.00004);
    }
  }
  for(let i=0;i<links.length;i++){
    near(v().setFromMatrixPosition(links[i]).distanceTo(
      v().setFromMatrixPosition(initial[(i+links.length-50)%links.length])),0);
  }
  const still=[...links,bone('crank'),bone('driven'),bone('left'),bone('right')];
  const before=still.map(m=>m.clone());
  set({spin:-5.7,frontSpin:-6.27});
  for(let i=0;i<still.length;i++)assert.ok(still[i].equals(before[i]));
  near(v(0,HUB+.2,0).applyMatrix4(bone('front')).z,.2*Math.sin(-6.27));
  near(v(0,HUB+.2,WHEELBASE).applyMatrix4(bone('rear')).z,WHEELBASE+.2*Math.sin(-5.7));
  model.dispose();
});

test('Clamps stay fixed while levers squeeze. The bell striker moves independently of steering',async()=>{
  for(const index of [0,1]){
    const {model,bone,set,state}=await rig(index);
    for(const side of [-1,1]){
      set({steer:-.41,braking:false});
      const lever=bone(side===-1?'left brake':'right brake');
      const hinge=v(side*(.218-.089*.055+.014),1.083-.020*.055-.014,.223-.099*.055-.041);
      const tip=hinge.clone().add(v(.095*side,.007,.062));
      const before=tip.clone().applyMatrix4(lever);
      const grip=v(.291*side,1.098,.307).applyMatrix4(bone('steer'));
      set({braking:true},.12);
      near(hinge.clone().applyMatrix4(lever).distanceTo(hinge.applyMatrix4(bone('steer'))),0);
      assert.ok(tip.applyMatrix4(lever).distanceTo(grip)<before.distanceTo(grip)-.012);
    }
    const hammer=bone('bell thumb');
    set({bell:1},touch);
    assert.ok(hammer.equals(bone('steer')),'the thumb must reach the paddle before it can turn');
    assert.equal(state.strikes??0,0);
    set({steer:.31},trip-touch);
    assert.equal(state.strikes,1);
    near(spindle.clone().applyMatrix4(hammer).distanceTo(spindle.clone().applyMatrix4(bone('steer'))),0);
    const throwMm=1000*v(...paddle).applyMatrix4(hammer).distanceTo(v(...paddle).applyMatrix4(bone('steer')));
    assert.ok(throwMm>4&&throwMm<5);
    set({},release-trip);
    assert.ok(hammer.equals(bone('steer')));
    assert.equal(state.strikes,1);
    model.dispose();
  }
});

test('Both contact patches flatten on the road through caster, bank, brake and landing. No floating shadow on jumps',async()=>{
  const {model,bike,set,bone,patch}=await rig(1);
  const surface=compile(bike.material),depth=compile(bike.customDepthMaterial,'depth');
  assert.equal(surface.uniforms.uTyrePlane,depth.uniforms.uTyrePlane);
  for(const shader of [surface,depth])assert.match(shader.vertexShader,/gap=dot\(uTyrePlane/);
  const n=surface.uniforms.uTyrePlane.value;
  const {position,skinIndex}=bike.geometry.attributes;
  const p=v();
  let phase=0;
  for(const [lean,steer] of [[0,0],[.133,.656],[.133,-.656],[.4,.24],[-.5,-.12],[-.12,.36]]){
    for(const braking of [true,false]){
      set({braking,lean,steer,spin:--phase*.723,frontSpin:phase*.786});
      for(const key of ['front','rear']){
        const wheel=bone(key);
        let contact=0,lowest=1;
        for(let i=0;i<position.count;i++)if(skinIndex.getX(i)===joints[key]){
          p.fromBufferAttribute(position,i).applyMatrix4(wheel);
          const h=p.dot(n)+n.w;
          lowest=Math.min(lowest,h);
          if(h>0)continue;
          contact++;
          p.addScaledVector(n,-h).applyMatrix4(bike.matrixWorld);
          near(p.y,0);
        }
        assert.ok(contact>=10);
        const delta=braking?.00091:0;
        near(lowest,key==='front'?-.00445-delta:-.00493+delta,.00045);
      }
    }
  }
  set({riding:false,steer:0,lean:0});
  near(bike.matrixWorld.elements[13],0);
  assert.ok(patch.visible);
  set({riding:true,grounded:false});
  assert.ok(!patch.visible);
  set({grounded:true,impact:2},1/60);
  const landed=bike.matrixWorld.elements[13];
  set({impact:0},.35);
  assert.ok(patch.visible&&bike.matrixWorld.elements[13]>landed+.001);
  model.dispose();
});

test('Stand soles sit on the ground, stow behind the crank and clear the tyre, chain and crank sweep',async()=>{
  const {legs,model,bone,set}=await rig();
  const {position,skinIndex}=legs.geometry.attributes;
  const p=v(),q=v();
  for(const riding of [false,true])for(const side of [-1,1]){
    set({riding},.25);
    const leg=bone('stand '+side);
    let bottom=1;
    for(let i=0;i<position.count;i++){
      if(legs.skeleton.bones[skinIndex.getX(i)].matrixWorld!==leg)continue;
      p.fromBufferAttribute(position,i).applyMatrix4(leg);
      bottom=Math.min(bottom,p.y);
      const x=Math.abs(p.x),r=Math.hypot(p.y-BB[1],p.z-BB[2]);
      assert.ok(Math.hypot(.085-x,Math.max(0,r-.17))>.016);
      assert.ok(Math.hypot(Math.max(.064-x,0,x-.106),r-.17)>.012);
      assert.ok(Math.hypot(x,Math.hypot(p.y-HUB,p.z-WHEELBASE)-.332)>.023);
      if(side<0)continue;
      for(let j=0;j<BELT_TEETH;j++){
        assert.ok(p.distanceToSquared(q.setFromMatrixPosition(bone('link '+j)))>.01**2);
      }
    }
    if(!riding)near(bottom,0);
    else assert.ok(bottom>.18&&bottom<.24);
  }
  model.dispose();
});

test('The market display follows speed to a tenth of a km/h and dims at night. The parked lamp is off',async()=>{
  const {app,set,bike,model}=await rig(),{uCycleLCD,uRide}=compile(bike.material).uniforms;
  set({speed:7.63});
  assert.equal(uCycleLCD.value.x,275);
  const day=uCycleLCD.value.y;
  app.rig.uniforms.uNight.value=1;
  set({speed:0});
  assert.equal(uCycleLCD.value.x,0);
  assert.equal(uRide.value.w,1);
  assert.ok(uCycleLCD.value.y<day);
  set({riding:false});
  assert.equal(uCycleLCD.value.x,-1);
  assert.equal(uRide.value.w,0);
  model.dispose();
});

test('Stand clears the tilted road through handoff. Resetting the bell counter is silent',async()=>{
  const {legs,model,bone,set,state}=await rig();
  const {position,skinIndex}=legs.geometry.attributes;
  const p=v();
  function lift(){
    let lowest=1;
    for(let i=0;i<position.count;i++){
      const id=skinIndex.getX(i);
      if(!legs.skeleton.bones[id].name.startsWith('stand '))continue;
      p.fromBufferAttribute(position,i).applyMatrix4(legs.skeleton.bones[id].matrixWorld);
      lowest=Math.min(lowest,p.applyMatrix4(legs.matrixWorld).y);
    }
    return lowest;
  }
  set({riding:false},.25);
  near(lift(),0);
  let h=0;
  for(let i=0;i<=10;i++){
    set({riding:true,mountBlend:i*.054,lean:.133},.02);
    assert.ok(lift()>=h-.0001);
    h=lift();
  }
  assert.ok(h>.18);
  set({bell:1,mountBlend:1},(touch+trip)/2);
  assert.ok(!bone('bell thumb').equals(bone('steer')));
  const raised=bone('stand -1').clone();
  set({riding:false,lean:0,mountBlend:0,bell:0},0);
  assert.ok(bone('stand -1').equals(raised));
  set({},.12);
  assert.ok(bone('bell thumb').equals(bone('steer')));
  assert.ok(lift()>.05&&lift()<.15);
  set({},.12);
  near(lift(),0);
  assert.equal(state.strikes,0);
  model.dispose();
});

test('Wear uses the existing atlas and eases in only on the first pickup',async()=>{
  const app={depot,ward:{garden:{cycles}},civic:{cycleStand:stand,cycleLoad:load},
    quay:{light:{decorate(){}}},settings:{tier:3},rig:{uniforms:{uNight:{value:0}}}};
  const model=await createBikeModel(app,0);
  const {material}=model.root.getObjectByName('Quay • roller drive');
  const shader=compile(material);
  for(const code of [shader.vertexShader,shader.fragmentShader]){
    assert.ok(!code.includes('\\n'));
    assert.match(code,/uniform float uWear;/);
  }
  assert.equal(material.map,cycles.bicycle(0).children[0].levels[0].object.material.map);
  const state={riding:true,steer:0,speed:0,crank:0,grounded:true};
  function weight(mountBlend){
    model.update({...state,mountBlend},.01);
    return shader.uniforms.uWear.value;
  }
  near(weight(0),0);
  near(weight(.315),.5);
  near(weight(.96),1);
  state.riding=false;
  near(weight(0),1);
  state.riding=true;
  near(weight(0),1);
  model.dispose();
});
