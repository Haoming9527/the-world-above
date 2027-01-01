import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {joints} from '../src/civic/articulation.js';
import {createCycles} from '../src/cycles/index.js';
import {createBikeModel} from '../src/riding/model.js';
import {spindle} from '../src/riding/bell.js';
import {chainGeometry} from '../src/riding/chain.js';
import {instrument} from '../src/riding/computer.js';
import {roadFinish} from '../src/riding/patina.js';

test('Picking up either frame retains the original bell and moves only the short thumb lever',async()=>{
  const depot={loader:{load:()=>new T.Texture()}},cycles=await createCycles(depot);
  const app={depot,ward:{garden:{cycles}},quay:{light:{decorate(){}}},settings:{tier:3},
    rig:{uniforms:{uNight:{value:0}}}};
  const hammer=Object.keys(joints).length+2,tip=new T.Vector3(-.167,1.092,.190);
  const point=new T.Vector3(),radii=new T.Vector3(.007,.006,.012);
  for(const index of [0,1]){
    const model=await createBikeModel(app,index);
    const parked=cycles.bicycle(index).children[0].levels[0].object.geometry;
    const {position,uv,skinIndex}=model.caster.attributes;
    const source=parked.attributes.position;
    // At the crown the 54 mm brass stamping and its fixing screw stay
    // on the bars. The tip and its rod alone pivot around the spindle.
    const tile=i=>4*(3-Math.floor(4*uv.getY(i)))+Math.floor(4*uv.getX(i));
    const crown=i=>source.getY(i)>1.09&&Math.hypot(source.getX(i)-spindle.x,
      source.getZ(i)-spindle.z)<.028;
    const original=parked.index.array.filter(crown);
    assert.deepEqual(model.caster.index.array.filter(crown),original);
    assert.ok(original.length>900);
    let arm=0,button=0,rim=0;
    for(const i of original){
      assert.equal(skinIndex.getX(i),joints.steer);
      for(let j=0;j<3;j++)assert.equal(position.getComponent(i,j),source.getComponent(i,j));
      point.fromBufferAttribute(position,i).sub(spindle);
      if(tile(i)===6)rim=Math.max(rim,Math.hypot(point.x,point.z));
    }
    assert.ok(Math.abs(rim-.027)<1e-7);
    for(const i of model.caster.index.array){
      if(skinIndex.getX(i)!==hammer)continue;
      point.fromBufferAttribute(position,i);
      if(tile(i)===7){
        assert.ok(Math.abs(point.sub(tip).divide(radii).length()-1)<.00002);
        button++;
      }else{
        assert.ok(Math.min(point.distanceTo(spindle),point.distanceTo(tip))<.00271);
        arm++;
      }
    }
    assert.equal(button/3,100);
    assert.equal(arm/3,14);
    const extra=chainGeometry(index===1);
    let seated=false;
    for(const i of extra.index.array){
      assert.notEqual(extra.attributes.skinIndex.getX(i),hammer,'duplicate trigger');
      point.fromBufferAttribute(extra.attributes.position,i).sub(spindle);
      if(Math.hypot(point.x,point.z)<.0165&&point.y>-.0125){
        assert.ok(point.y<0,'second shell over the original');
        seated=true;
      }
    }
    assert.ok(seated,'handlebar must reach into the 25 mm mounting base');
    model.dispose();
  }
});

test('The bell keeps the satin finish of the fleet, with duller rolled edges',()=>{
  const material=new T.MeshStandardMaterial({vertexColors:true});
  instrument(material,true);
  roadFinish(material,true);
  const shader={...T.ShaderLib.standard,uniforms:{}};
  material.onBeforeCompile(shader);
  const src=shader.fragmentShader;
  const tile=src.indexOf('if(all(equal(finishTile,vec2(2.,2.))))');
  const finish=src.slice(tile,src.indexOf('bool reader=',tile));
  assert.ok(tile>src.indexOf('#include <roughnessmap_fragment>'));
  assert.ok(finish.includes('roughnessFactor*=.72;'));
  assert.ok(finish.includes('diffuseColor.rgb*=1.-rim*vec3(.254,.291,.33);'));
  assert.ok(finish.includes('roughnessFactor+=.129*rim;'));
  assert.doesNotMatch(src,/metalnessFactor=mix\(metalnessFactor,1\.,polish\)/);
  material.dispose();
});
