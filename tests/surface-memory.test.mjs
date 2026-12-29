import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {solar} from '../src/light/solar.js';
import {lightRig} from '../src/base/day.js';
import {createSurfaces} from '../src/surfaces/index.js';
import {createFieldSurfaces} from '../src/fieldmats/index.js';
import {finishes} from '../src/library/finishes.js';
import {palette as cafe} from '../src/cafe/common.js';
import {palette as grafts} from '../src/grafts/common.js';

test('Five shared tableware maps retain their physical repeats and independent materials',()=>{
  const names=[];
  const loader={load(name){names.push(name);return new T.Texture()}};
  for(const compact of [false,true]){
    const depot={loader,compact,surface:createSurfaces(loader,{compact}),field:createFieldSurfaces(loader,{compact})};
    const {pottery}=finishes(depot,{}),{glaze,copper}=cafe(depot,{}),{enamelware,bronze}=grafts(depot,{});
    assert.deepEqual([pottery.roughness,glaze.roughness,enamelware.roughness],[.239,.262,.329]);
    assert.equal(copper.roughnessMap,copper.metalnessMap);
    for(const [maps,pitch,users] of [[pottery,.2816,[glaze,enamelware]],[copper,.541,[bronze]]]){
      for(const role of ['map','normalMap','roughnessMap','metalnessMap']){
        const t=maps[role];
        if(!t)continue;
        for(const user of users)assert.equal(user[role],t);
        assert.equal(t.anisotropy,compact?4:8);
        assert.equal(t.colorSpace,role==='map'?T.SRGBColorSpace:T.NoColorSpace);
        assert.equal(t.wrapS,T.RepeatWrapping);
        assert.equal(t.wrapT,T.RepeatWrapping);
        assert.deepEqual(t.repeat.toArray(),[1/pitch,1/pitch]);
        assert.equal(t.matrix.elements[0],1/pitch);
        assert.equal(t.matrix.elements[4],1/pitch);
      }
    }
  }
  for(const id of ['library/ash','library/relief','cafe/copper','cafe/copper-n','cafe/copper-rm'])
    assert.equal(names.filter(n=>n==='/'+id+'.webp').length,2);
});

test('PCF target selection keeps the depth texture and comparison on each quality change',()=>{
  const stage=new T.Scene(),renderer={shadowMap:{},capabilities:{maxTextureSize:4096}};
  const sun=solar(stage,renderer,lightRig(),0),{shadow}=sun.key;
  stage.updateMatrixWorld(true);
  assert.equal(renderer.shadowMap.type,T.PCFShadowMap);
  for(const tier of [0,3,1,2,0]){
    sun.setQuality(tier);
    assert.equal(shadow.map,null);
    const size=[1024,1536,2048,3072][tier];
    assert.equal(shadow.mapSize.x,size);
    const depth=new T.DepthTexture(size,size,T.UnsignedIntType);
    const map=shadow.map=new T.WebGLRenderTarget(size,size,{depthTexture:depth});
    for(const comparison of [null,T.GreaterEqualCompare,T.LessEqualCompare]){
      depth.compareFunction=comparison;
      shadow.updateMatrices(sun.key);
      assert.equal(map.texture.format,comparison===null?T.RGBAFormat:T.RedFormat);
      assert.equal(map.depthTexture,depth);
      assert.equal(depth.compareFunction,comparison);
      assert.equal(depth.type,T.UnsignedIntType);
      assert.equal(depth.format,T.DepthFormat);
    }
  }
});
