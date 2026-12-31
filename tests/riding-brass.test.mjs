import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {joints} from '../src/civic/articulation.js';
import {onDome,spindle} from '../src/riding/bell.js';
import {chainGeometry} from '../src/riding/chain.js';
import {instrument} from '../src/riding/computer.js';
import {roadFinish} from '../src/riding/patina.js';

test('The polished shell, screw recess and rolled lip are on the steering joint on both frames',()=>{
  for(const courier of [false,true]){
    const {index,drawRange,attributes}=chainGeometry(courier);
    const {position,uv,skinIndex}=attributes;
    const {start,count}=drawRange;
    let crown=0,lip=0,seat=0,other=0;
    const point=new T.Vector3();
    for(const i of new Set(index.array.subarray(start,start+count))){
      if(Math.floor(4*uv.getX(i))!==2||Math.floor(4*uv.getY(i))!==2)continue;
      if(!onDome(position,uv,i)){other++;continue}
      assert.equal(skinIndex.getX(i),joints.steer);
      point.fromBufferAttribute(position,i).sub(spindle);
      const radius=Math.hypot(point.x,point.z);
      if(point.y<.008)lip++;
      if(radius<.0035)seat++;
      if(point.y>.015&&radius>.0074)crown++;
    }
    assert.ok(crown&&lip&&seat&&other);
  }
});

test('The polished alloy enters both light calculations with the measured brass reflectance',()=>{
  const material=new T.MeshStandardMaterial({vertexColors:true});
  instrument(material,true);
  roadFinish(material,true);
  const shader={...T.ShaderLib.standard,uniforms:{}};
  material.onBeforeCompile(shader);
  const src=shader.fragmentShader;
  const alloy=src.match(/vec3 alloy=vec3\(([^)]+)\)/)[1].split(',').map(Number);
  // Querry's Cu70Zn30 data at 620, 550 and 450 nm. The shader constants
  // should reproduce normal-incidence Fresnel reflection to three decimals.
  const optical=[[.449,3.434],[.527,2.765],[1.094,1.829]];
  for(const [i,[n,k]] of optical.entries()){
    const reflected=((n-1)**2+k*k)/((n+1)**2+k*k);
    assert.ok(Math.abs(alloy[i]-reflected)<.0005);
  }
  const polish=src.indexOf('metalnessFactor=mix(metalnessFactor,1.,polish)');
  assert.ok(polish>src.indexOf('#include <metalnessmap_fragment>'));
  assert.ok(polish<src.indexOf('#include <lights_physical_fragment>'));
  material.dispose();
});
