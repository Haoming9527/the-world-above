import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {cycleReceivers,cycleShadow} from '../src/light/cycle-shadow.js';
import {civicLight} from '../src/light/civic.js';
import {brassReflection} from '../src/riding/brass.js';
import {joints,mechanism} from '../src/civic/articulation.js';
import {stroke} from '../src/riding/bell.js';

function district(){
  const old={},passes=[],eye=new T.Vector3(0,1.5,1);
  const renderer={
    capabilities:{reversedDepthBuffer:false},
    shadowMap:{autoUpdate:true},target:old,autoClear:true,
    getRenderTarget(){return this.target},
    setRenderTarget(t){this.target=t},
    render(scene,camera){
      camera.updateMatrixWorld();
      assert.equal(this.shadowMap.autoUpdate,false);
      passes.push(scene.children.map(m=>[m,m.geometry,m.material]));
    }
  };
  const root=new T.Group(),shadowLayer=new T.Group();
  const frame=new T.Mesh(),caster=new T.BoxGeometry(),cyclistShadow=new T.Mesh();
  frame.customDepthMaterial=new T.MeshDepthMaterial();
  frame.castShadow=cyclistShadow.castShadow=true;
  const invisible=new T.Mesh();invisible.visible=false;invisible.castShadow=true;
  root.add(shadowLayer);shadowLayer.add(frame,new T.Mesh(),invisible);
  const bike={riding:false,speed:0,model:{root,shadowLayer,caster}};
  const sun={key:new T.DirectionalLight()};
  sun.key.position.set(6,9,-1);
  const shadow=cycleShadow(renderer,sun);
  const draw=q=>shadow.render({moved:[bike],active:bike.riding?bike:null},{cyclistShadow},eye,q);
  return {old,passes,eye,renderer,frame,bike,cyclistShadow,shadow,draw,sun};
}

test('One nearby depth target resolves parked spokes and the fitted rider, and skips Lite and night',()=>{
  const {old,passes,renderer,eye,frame,cyclistShadow,bike,shadow,draw,sun}=district();
  const {uCycleDepth:depth,uCycleClip:clip,uCycleLight:light}=shadow.u;
  const normal=frame.material,filtered=frame.geometry;
  draw(0);
  eye.set(0,1.5,7);draw(3);
  assert.equal(depth.value,null);
  eye.set(0,1.5,1);
  draw(3);
  assert.deepEqual(passes[0],[[frame,bike.model.caster,frame.customDepthMaterial]]);
  assert.equal(frame.geometry,filtered);
  assert.equal(frame.material,normal);
  assert.equal(renderer.target,old);
  assert.ok(renderer.shadowMap.autoUpdate);
  assert.equal(depth.value.image.width,1536);
  assert.equal(depth.value.compareFunction,T.LessEqualCompare);
  assert.equal(light.value.y,2.64/1536);
  const centre=new T.Vector3(0,.58,0).applyMatrix4(clip.value);
  assert.ok(centre.distanceTo(new T.Vector3(.5,.5,.5))<1e-6);
  const texture=depth.value;
  bike.riding=true;bike.speed=6;
  draw(3);
  assert.equal(depth.value,texture);
  assert.equal(passes[1][1][0],cyclistShadow);
  assert.equal(passes[1][0][1],filtered);
  assert.ok(passes[1][1][2].isMeshDepthMaterial);
  draw(1);
  assert.equal(depth.value.image.width,768);
  sun.key.color.set(0);draw(2);
  assert.equal(passes.length,3);
  assert.equal(light.value.x,0);
  shadow.dispose();
  assert.equal(depth.value,null);
});

test('A failed depth pass always restores the previous renderer and live bike',()=>{
  const {renderer,draw,old,frame,shadow}=district();
  const {geometry,material,parent}=frame;
  const render=renderer.render;
  renderer.render=()=>{throw Error('interrupted')};
  assert.throws(()=>draw(2),/interrupted/);
  assert.equal(renderer.target,old);
  assert.equal(frame.geometry,geometry);
  assert.equal(frame.material,material);
  assert.equal(frame.parent,parent);
  assert.ok(renderer.shadowMap.autoUpdate);
  assert.equal(shadow.u.uCycleLight.value.x,0);
  renderer.render=render;
  draw(2);
  assert.equal(shadow.u.uCycleLight.value.x,1);
  shadow.dispose();
});

test('The extra PCF term affects only the directional sun, with different road and rider normals',()=>{
  for(const paving of [true,false]){
    const code=cycleReceivers(paving);
    assert.equal(code.match(/cycleVisibility\(/g)?.length,1);
    assert.match(code,/min\(getShadow\( directionalShadowMap/);
    assert.equal(code.includes('groundUp('),paving);
    assert.equal(code.replace(/min\((getShadow\( directionalShadowMap[^;]+?\] \)),cycleVisibility\([^;]+\)\)/,'$1'),
      T.ShaderChunk.lights_fragment_begin);
  }
  assert.match(cycleReceivers(false,true),/vec4\(nonPerturbedNormal,0\.\)/);
  assert.doesNotMatch(cycleReceivers(false),/vec4\(nonPerturbedNormal,0\.\)/);
});

test('Mirror rays return to the same bell frame across steer, lean, world rotation and dismount',()=>{
  const material=new T.MeshStandardMaterial(),mirror=brassReflection(material);
  const {uWorldToBars:inverse,uRingMotion:hand,uFrameToBars:mounted}=mirror.uniforms;
  const {skeleton,drive}=mechanism(false,false);
  const ray=new T.Vector3(-.5,.25,.41).normalize();
  for(const steer of [-.61,.02,.61]){
    drive({steer});
    const matrixWorld=new T.Matrix4().makeRotationFromEuler(new T.Euler(.14,-1.9,steer*.5));
    matrixWorld.setPosition(980,1112,-58);
    material.onBeforeRender(null,null,null,null,{skeleton,matrixWorld});
    const world=matrixWorld.clone().multiply(skeleton.bones[joints.steer].matrixWorld);
    const result=ray.clone().transformDirection(world).applyMatrix3(inverse.value);
    assert.ok(ray.distanceTo(result)<1e-7);
    const tube=new T.Vector3(.035,.596,.364);
    const steered=tube.clone().applyMatrix4(mounted.value).applyMatrix4(world);
    assert.ok(steered.distanceTo(tube.applyMatrix4(matrixWorld))<1e-7);
  }
  mirror.update({riding:true},{reach:1,turn:-stroke});
  assert.deepEqual(hand.value.toArray(),[1,1,1]);
  mirror.update({riding:false});
  assert.equal(hand.value.length(),0);
  material.dispose();
});

test('The street probe omits first-person parts on all six faces and restores them even on failure',()=>{
  const own=new T.Group(),arms=new T.Mesh(),other=new T.Group(),room=new T.Group();
  const scene=new T.Scene(),camera=new T.PerspectiveCamera();
  scene.add(own,arms,other,room);
  const rig={uniforms:{uTime:{value:10},uHour:{value:8}}};
  const original={};
  let faces=0,fail=false;
  const renderer={
    coordinateSystem:T.WebGLCoordinateSystem,capabilities:{maxTextures:16},extensions:{has:()=>false},
    shadowMap:{autoUpdate:true},target:original,getRenderTarget(){return this.target},
    getActiveCubeFace(){return 0},getActiveMipmapLevel(){return 0},
    setRenderTarget(t){this.target=t},
    render(){
      assert.ok(!own.visible&&!arms.visible&&!room.visible&&other.visible);
      assert.equal(light.u.uMewsWeight.value,0);
      if(fail)throw Error('probe interrupted');
      faces++;
    }
  };
  const light=civicLight(scene,rig,{uniforms:{}},renderer,{},1);
  light.hidden.push(room);
  for(let i=0;i<6;i++){
    light.next(camera,false,own,arms);
    assert.ok(own.visible&&arms.visible&&room.visible&&other.visible);
    assert.equal(renderer.target,original);
    assert.equal(faces,i+1);
  }
  fail=true;
  assert.throws(()=>light.next(camera,true,own,arms),/probe interrupted/);
  assert.ok(own.visible&&arms.visible&&other.visible&&room.visible);
  assert.equal(light.u.uMewsWeight.value,1);
  assert.ok(renderer.shadowMap.autoUpdate);
  assert.equal(renderer.target,original);
  light.dispose();
});
