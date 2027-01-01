import {test} from 'node:test';
import assert from 'node:assert/strict';
import {MeshStandardMaterial,ShaderLib} from 'three';
import {BELT_TEETH} from '../src/cycles/drive.js';
import {serviceAge} from '../src/cycles/service.js';
import {chainGeometry} from '../src/riding/chain.js';
import {roadFinish} from '../src/riding/patina.js';
import {treadCap} from '../src/riding/rubber.js';

function finish(probe){
  const material=new MeshStandardMaterial();
  material.onBeforeCompile=treadCap;
  const update=roadFinish(material,probe);
  const shader={...ShaderLib.standard,uniforms:{}};
  material.onBeforeCompile(shader);
  return {update,...shader};
}

test('A claimed cycle keeps its wear through dismount, remount and steering',()=>{
  for(const [index,probe] of [[0,true],[3,false]]){
    const {update,uniforms:{uWear,uServiceAge}}=finish(probe);
    const at=(mountBlend,riding=true)=>{
      update({index,riding,mountBlend,steer:mountBlend*.45,crank:mountBlend*3});
      assert.equal(uServiceAge.value,serviceAge[index]);
      return uWear.value;
    };
    assert.equal(at(0),0);
    const early=at(.2),late=at(.4);
    assert.ok(early>0&&early<late&&late<1);
    assert.equal(at(1),1);
    assert.equal(at(0,false),1);
    assert.equal(at(0),1);
    assert.equal(at(.35),1);
  }
});

test('Leather relief and chain occlusion coexist with tyre shading on both lighting paths',()=>{
  for(const probe of [true,false]){
    const {fragmentShader:code}=finish(probe);
    const index=s=>{
      const i=code.indexOf(s);
      assert.ok(i>=0,`Missing ${s}`);
      return i;
    };
    // Flatten the sampled pores before evaluating lighting. Both
    // occluders must act on indirect light before it enters the sum.
    const hide=index('mix(normal,nonPerturbedNormal,burnish)');
    assert.ok(index('#include <normal_fragment_maps>')<hide);
    assert.ok(hide<index('#include <lights_fragment_begin>'));
    const ao=index('#include <aomap_fragment>'),sum=index('vec3 totalSpecular');
    for(const factor of ['1.-linkShelter','tyreSky']){
      const effect=index('reflectedLight.indirectSpecular*='+factor);
      assert.ok(ao<effect&&effect<sum);
    }
    assert.equal(code.includes('uWear>0.&&!chainLink'),probe);
  }
});

test('Distant tyres can shade their tread without a close-up service chart',()=>{
  const distant={...ShaderLib.standard,uniforms:{}};
  treadCap(distant);
  const far=distant.fragmentShader;
  assert.doesNotMatch(far,/vWorkshop|uServiceAge/);
  assert.match(far,/float silt=/);
  for(const probe of [false,true]){
    const {fragmentShader:near}=finish(probe);
    assert.equal((near.match(/float silt=land/g)||[]).length,1);
    assert.match(near,/vec2 wheel=vWorkshop/);
  }
});

test('Only the moving plates and rollers bypass the lacquer on both utility frames',()=>{
  const {fragmentShader}=finish(true);
  for(const courier of [false,true]){
    const {index,drawRange,attributes}=chainGeometry(courier);
    const {position,skinIndex}=attributes;
    const parts=new Set();
    for(let i=drawRange.start;i<drawRange.start+drawRange.count;i++){
      const vertex=index.getX(i);
      // Every link has two protruding pin centres in its own local
      // coordinates. No frame hardware occupies the drive origin.
      if(Math.abs(position.getX(vertex))>.00456||position.getY(vertex)||position.getZ(vertex))continue;
      parts.add(skinIndex.getX(vertex));
    }
    assert.equal(parts.size,BELT_TEETH);
    const first=Math.min(...parts);
    assert.equal(Math.max(...parts)-first+1,parts.size);
    assert.ok(fragmentShader.includes(`bool chainLink=vWorkshop.w>${first-.5};`));
  }
});
