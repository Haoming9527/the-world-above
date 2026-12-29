// Quantitative render of the installed plant shader. One geometry carries
// both a rigid ceramic face and an otherwise identical wind-driven face.
import {launch} from '../../../tests/browser.mjs';
import assert from 'node:assert/strict';

const {browser,page,errors}=await launch({url:null,width:128,height:128});
try{
  const url=new URL('stoneware-test.html',process.env.WORLD_URL||'http://127.0.0.1:5178/').href;
  await page.route(url,r=>r.fulfill({contentType:'text/html',body:'<!doctype html><link rel="icon" href="data:,">'}));
  await page.goto(url);
  const bytes=[127,103,103,57,72,63,133,100,66,117,145,183];
  const result=await page.evaluate(async coefficients=>{
    const T=await import('/tests/engine.js');
    const {botanicalMaterials}=await import('/src/botany/leaf.js');
    const {attachDiffuse,probeGrid}=await import('/src/light/lobes.js');
    const r=new T.WebGLRenderer({alpha:false,antialias:false});
    const target=new T.WebGLRenderTarget(32,32,{type:T.HalfFloatType});
    const scene=new T.Scene(),camera=new T.OrthographicCamera(-.1,.1,.1,-.1,.05,5);
    camera.position.set(0,55,1);camera.lookAt(0,55,0);camera.updateMatrixWorld();
    const texture=rgba=>{
      const t=new T.DataTexture(Uint8Array.from(rgba),1,1);
      t.needsUpdate=true;return t;
    };
    const sun={value:new T.Vector3(0,0,-1)};
    const {surface}=botanicalMaterials([texture([255,255,255,255]),texture([128,128,220,255])],{time:{value:0},sun});
    surface.normalScale.set(0,0);surface.defines.ANCHOR_LIGHTS=1;
    const probes=probeGrid(new Uint8Array(17*6*21*6*12),0);
    const energy={skyEnergy:{value:new T.Color(0,0,0)},directEnergy:{value:new T.Color(0,0,0)},
                 positionWeights:{value:new T.Vector4()},lampGain:{value:0},bounceGain:{value:1}};
    attachDiffuse(surface,{...energy,sunInRoom:sun,curtainFold:{value:0},movingLight:{value:probes.map},
      uStudio:{value:null},uStudioCenter:{value:new T.Vector3()},uStudioWeight:{value:0}},true);
    const plane=new T.PlaneGeometry(.35,.35);
    const mesh=new T.Mesh(plane,surface);
    mesh.position.y=55;
    scene.add(mesh);
    const tag=new T.Float32BufferAttribute(new Float32Array(16),4);
    plane.setAttribute('garden',tag);
    plane.setAttribute('color',new T.Float32BufferAttribute(Array(12).fill(1),3));
    const interleaved=new T.InterleavedBuffer(Uint8Array.from(Array(4).fill(coefficients).flat()),12);
    for(let j=0;j<3;j++)plane.setAttribute('gardenGI'+j,new T.InterleavedBufferAttribute(interleaved,4,4*j,true));
    r.setRenderTarget(target);
    function sample(index,ao=.3,wind=0,tissue=0){
      for(let i=0;i<4;i++)tag.setXYZW(i,wind,0,tissue,ao);
      tag.needsUpdate=true;
      energy.skyEnergy.value.setScalar(+(index===0));
      energy.directEnergy.value.setScalar(+(index===1||index>2));
      energy.lampGain.value=+(index===2);
      energy.positionWeights.value.set(+(index===1),+(index===3),+(index===4),+(index===5));
      r.render(scene,camera);
      const pixel=new Uint16Array(4);
      r.readRenderTargetPixels(target,15,15,1,1,pixel);
      return Array.from(pixel.slice(0,3),v=>T.DataUtils.fromHalfFloat(v));
    }
    const levels=Array.from({length:6},(_,index)=>sample(index));
    const control=sample(0,1),moving=sample(0,.96,.3),tissue=sample(0,.94,0,.8);
    // The installed MeshStandardMaterial reserves part of the energy for
    // specular scattering. Measure its diffuse response to unit irradiance.
    interleaved.array.fill(255);interleaved.needsUpdate=true;
    const white=sample(0,1);
    const glError=r.getContext().getError();
    r.dispose();target.dispose();
    return {levels,control,moving,tissue,white,glError};
  },bytes);
  assert.deepEqual(errors,[]);assert.equal(result.glError,0);
  assert.deepEqual(result.levels[0],result.control);
  assert.deepEqual(result.moving,[0,0,0]);assert.deepEqual(result.tissue,[0,0,0]);
  const coefficients=bytes.map(x=>(x/255)**2),tint=Array.from({length:3},(_,i)=>
    (.2*coefficients[i+3]+.5*coefficients[i]+.001)/(.2*coefficients[3]+.5*coefficients[0]+.001));
  assert.ok(result.white.every(c=>c>.93&&c<.99));
  const deviations=result.levels.map((rgb,i)=>Math.max(...rgb.map((x,c)=>{
    const expected=i<3?coefficients[3*i+c]*[1,.2,.4][i]:coefficients[i+6]*tint[c]/6;
    return Math.abs(x/result.white[c]-expected);
  })));
  console.log('Peak errors in normalized diffuse transfer',deviations);
  assert.ok(Math.max(...deviations)<.0007);
}finally{await browser.close()}
