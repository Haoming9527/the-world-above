import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as T from 'three';
import {createCycles} from '../src/cycles/index.js';
import {createRide} from '../src/civic/ride.js';
import {joints} from '../src/civic/articulation.js';
import {createBikeModel} from '../src/riding/model.js';
import {paddle,touch,trip,returnAt,release,rearm,end} from '../src/riding/bell.js';
import {instrument,meterGlass} from '../src/riding/computer.js';
import {roadFinish} from '../src/riding/patina.js';
import {skinMaterial} from '../src/residents/material.js';
import {decodeResidents} from '../src/residents/load.js';

const cycles=await createCycles({loader:{load:()=>new T.Texture()}});
function compile(material){
  const shader={...T.ShaderLib.standard,uniforms:{}};
  material.onBeforeCompile(shader);
  return shader;
}

test('The gloves borrow both saddle swatches without allocating or releasing a duplicate atlas',async()=>{
  const frame=cycles.bicycle(0).children[0].levels[0].object.material;
  const data={
    albedo:new T.Texture(),weave:new T.Texture(),
    header:await decodeResidents(await readFile(new URL('../public/residents/quay.bin',import.meta.url)))
  };
  const released=()=>assert.fail('The bicycle owns its maps');
  for(const map of [frame.map,frame.roughnessMap])map.addEventListener('dispose',released);
  try{
    for(const hide of [cycles.hide,undefined]){
      const {material,depth,fibre,gripMap}=skinMaterial(data,null,null,true,hide);
      const {uniforms}=compile(material);
      assert.equal('RIDING_HIDE' in material.defines,!!hide);
      assert.equal(uniforms.uHideColour?.value,hide&&frame.map);
      assert.equal(uniforms.uHideFinish?.value,hide&&frame.roughnessMap);
      assert.equal(uniforms.uFibre.value,fibre);
      assert.ok(material.userData.cycleCloth);
      // The glove's metric chart crosses transparent areas in the hair
      // atlas. Never discard a triangle in either the lit or shadow pass.
      for(const pass of [material,depth]){
        const {vertexShader,fragmentShader}=compile(pass);
        assert.match(vertexShader,/vSurface\.x==13\.&&lids\.z>0\.&&uv\.x<\.8/);
        const guard=fragmentShader.indexOf('if(kind==13.)texel.a=1.;');
        assert.ok(guard>fragmentShader.indexOf('texel=textureGrad(map,atlasUv'));
        assert.ok(guard<fragmentShader.indexOf('diffuseColor*=texel;'));
      }
      for(const item of [material,depth,fibre,gripMap])item.dispose();
    }
  }finally{
    for(const map of [frame.map,frame.roughnessMap])map.removeEventListener('dispose',released);
    data.albedo.dispose();data.weave.dispose();
  }
});

test('The LCD rounds to tenths of km/h, keeps zero distinct from parked and dims at night',()=>{
  const material=new T.MeshStandardMaterial({vertexColors:true});
  const update=instrument(material,false);
  const {value:meter}=compile(material).uniforms.uCycleLCD;
  assert.equal(meter.x,-1);
  for(const [speed,expected] of [[0,0],[9.94,99],[9.96,100],[16.8,168],[-7.5,75],[99.99,999]]){
    update({riding:true,speed:speed/3.6},0);
    assert.deepEqual(meter.toArray(),[expected,1]);
  }
  update({riding:true,speed:0},1);
  assert.ok(Math.abs(meter.y-.22)<1e-8);
  update({riding:false,speed:5},0);
  assert.deepEqual(meter.toArray(),[-1,1]);
  material.dispose();
});

test('Probe and fallback shaders share the moving frame atlas and keep separate bicycle readings',async()=>{
  const readings=[],keys=[];
  for(const probe of [false,true]){
    const ride=await createRide(cycles,{index:0});
    const {material}=ride.body.children[0].levels[0].object.children[0];
    const base=compile(material);
    const update=instrument(material,probe);
    roadFinish(material,probe);
    const {uniforms,fragmentShader}=compile(material);
    assert.equal(uniforms.uRide,base.uniforms.uRide);
    assert.equal(compile(material).uniforms.uCycleLCD,uniforms.uCycleLCD);
    assert.equal(material.map,cycles.bicycle(0).children[0].levels[0].object.material.map);
    assert.equal(fragmentShader.includes('sampleLane('),probe);
    assert.match(fragmentShader,/readMeter\(p,aa\)/);
    const standby=fragmentShader.split('if(parked){')[1].split('}else{')[0];
    assert.match(standby,/chargeGauge/);
    assert.doesNotMatch(standby,/speedDigits|unitMark/);
    assert.doesNotMatch(fragmentShader,/uniform sampler\w+ uCycle/);
    assert.equal(fragmentShader.includes('lightAtMask'),probe);
    assert.match(fragmentShader,/mask-=intoGlass\(sight\)/);
    keys.push(material.customProgramCacheKey());
    readings.push(uniforms.uCycleLCD.value);
    update({riding:probe,speed:4.5},0);
    ride.dispose();
  }
  assert.notEqual(keys[0],keys[1]);
  assert.deepEqual(readings.map(m=>m.x),[-1,162]);
});

test('The 63 mm cover and UV axes follow steering on both market LODs without overriding courier lights',async()=>{
  for(const index of [0,1]){
    const ride=await createRide(cycles,{index});
    for(const [level,{object}] of ride.body.children[0].levels.entries()){
      const {position,uv,normal,skinIndex}=object.children[0].geometry.attributes;
      const plate=[];
      for(let i=0;i<position.count;i++){
        if(Math.floor(4*uv.getX(i))!==2||Math.floor(4*uv.getY(i))!==0)continue;
        assert.equal(skinIndex.getX(i),joints.steer);
        const u=(uv.getX(i)*1024-524)/232,v=(uv.getY(i)*1024-12)/232;
        assert.ok(Math.abs(u-Math.round(u))<.0001&&Math.abs(v-Math.round(v))<.0001);
        plate[Math.round(u)+2*Math.round(v)]=new T.Vector3().fromBufferAttribute(position,i);
        assert.ok(normal.getY(i)>.8&&normal.getZ(i)>.58);
      }
      if(index===1||level===2){assert.equal(plate.length,0);continue}
      assert.equal(plate.length,4);
      const right=plate[1].clone().sub(plate[0]),up=plate[2].clone().sub(plate[0]);
      assert.ok(Math.abs(right.x-meterGlass.width/1000)<.00005&&Math.abs(up.length()-.0615)<.00005);
      assert.ok(up.y>0&&up.z<0&&Math.abs(right.dot(up))<1e-8);
      assert.ok(plate[3].distanceTo(plate[2].add(right))<1e-6);
    }
    ride.dispose();
  }
});

test('The rolled rim can catch the low quay sun from either side while the LCD stays clear',()=>{
  // Rider eye and sun at 16:31 expressed in the steering frame.
  const eye=new T.Vector3(.00072,1.5027,.6894);
  const centre=new T.Vector3(0,1.09455,.2034);
  const across=new T.Vector3(1,0,0),up=new T.Vector3(0,.0362,-.0497).normalize();
  const normal=across.clone().cross(up);
  const {width,crown,drop,run,thickness,index,gap}=meterGlass;
  const flatSlope=4*crown/width;
  assert.ok(drop<thickness&&run<.03*width);
  for(const side of [-1,1]){
    const sun=new T.Vector3(side*.93569,.3481,.0578).normalize();
    const view=eye.clone().sub(centre).normalize();
    // Snell refraction through the lid followed by the air gap.
    const cosine=view.dot(normal),sine=Math.sqrt(1-cosine*cosine);
    const shift=thickness*sine/Math.sqrt(index*index-sine*sine)+gap*sine/cosine;
    assert.ok(shift>.30&&shift<.40); // mm, about 3/4 pixel in the riding view
    const rim=centre.clone().addScaledVector(across,side*(width-run)/2000);
    const half=eye.clone().sub(rim).normalize().add(sun);
    const lateral=half.dot(across)/half.dot(normal);
    const slope=side*lateral;
    assert.ok(slope>flatSlope);
    assert.ok(slope<2*drop/run);
  }
});

test('The mirror tracks the fitted paddle, and only the market fork carries a basket',async()=>{
  const app={depot:{},ward:{garden:{cycles}},settings:{tier:3},rig:{uniforms:{uNight:{value:0}}},
    quay:{light:{decorate(){},u:{uMews:{value:null}}}}};
  for(const index of [0,1]){
    const model=await createBikeModel(app,index);
    const mesh=model.shadowLayer.children[0],{material,skeleton}=mesh;
    const {uBasket,uStrikerTip,uRingMotion,uLeftKnee,uRightKnee,uThumbBase,uThumbPad}=compile(material).uniforms;
    assert.equal(uBasket.value.x,index===0?1:0);
    const state={riding:true,lean:0,steer:0,crank:0,spin:0,speed:2,grounded:true,bell:0};
    let elapsed=0;
    for(const [steer,time,reach,pressure] of [[0,0,0,0],[-.21,touch/2,.5,0],
      [-.56,(touch+trip)/2,1,.5],[.54,trip,1,1],[.15,(returnAt+release)/2,1,.5],
      [.37,rearm,.5,0],[0,end,0,0]]){
      state.steer=steer;
      model.update(state,time-elapsed);
      elapsed=time;
      model.root.updateMatrixWorld(true);
      material.onBeforeRender(null,null,null,null,mesh);
      const bars=skeleton.bones[joints.steer].matrixWorld,fold=skeleton.bones[joints.fork].matrixWorld;
      const trigger=skeleton.getBoneByName('bell thumb').matrixWorld;
      const tip=new T.Vector3(...paddle).applyMatrix4(trigger);
      assert.ok(tip.distanceTo(uStrikerTip.value.clone().applyMatrix4(bars))<1e-7);
      const rail=new T.Vector3(.154,.974,-.233);
      const proxy=rail.clone().add(new T.Vector3(0,uBasket.value.y,uBasket.value.z));
      assert.ok(proxy.applyMatrix4(bars).distanceTo(rail.applyMatrix4(fold))<1e-7);
      assert.ok(Math.abs(uRingMotion.value.y-reach)<1e-12);
      assert.ok(Math.abs(uRingMotion.value.z-pressure)<1e-12);
      // Millimetres in the steering frame, independent of lean and
      // steering. The reflected pad passes the lever before pressing.
      const pad=uThumbPad.value.clone().multiplyScalar(1000);
      const base=uThumbBase.value.clone().multiplyScalar(1000);
      // Centres of the 11.2 and 43.8 mm mesh sections lie closer
      // together in a curled grip than when reaching over the bar.
      assert.ok(Math.abs(pad.distanceTo(base)-(reach===0?29.4:reach===.5?32.8:31.7))<.9);
      if(!reach)assert.ok(pad.y<1062&&pad.x< -219);
      else if(reach===.5)assert.ok(pad.x> -153&&pad.z>205);
      else{
        assert.ok(Math.abs(pad.y-1094)<1);
        assert.ok(Math.abs(pad.x+157.2+5.6*pressure)<1);
        assert.ok(Math.abs(pad.z-202.5+2.2*pressure)<1);
      }
      state.bell=1;
    }
    // The same resting knee positions should trade sides after half
    // a turn, even when a freewheeling front wheel keeps spinning.
    const right=uRightKnee.value.clone();
    state.spin=-4;
    model.update(state,.016);
    assert.ok(right.equals(uRightKnee.value));
    state.crank=Math.PI;
    model.update(state,.016);
    right.x*=-1;
    assert.ok(right.distanceTo(uLeftKnee.value)<1e-6);
    state.rest=1;
    model.update(state,.016);
    const planted=uLeftKnee.value.clone();
    state.crank=.41;
    model.update(state,.016);
    assert.ok(planted.distanceTo(uLeftKnee.value)<1e-6);
    assert.ok(planted.y<right.y);
    state.riding=false;
    model.update(state,.016);
    assert.equal(uRingMotion.value.length(),0);
    model.dispose();
  }
});
