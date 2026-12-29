import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Scene,Vector3} from 'three';
import {HOME} from '../src/base/space.js';
import {lightRig} from '../src/base/day.js';
import {solar} from '../src/light/solar.js';

test('Overhead mirror crossing keeps every deck corner within the shadow map',()=>{
  const rig=lightRig(),stage=new Scene();
  const sun=solar(stage,{shadowMap:{}},rig,2);
  let worst=0,roll=1;
  const preceding=new Vector3(),axis=new Vector3(),corner=new Vector3();
  for(let i=0;i<=24*60;i++){
    rig.set(i/60,i*60);
    sun.update(new Vector3(0,HOME+1,0));
    stage.updateMatrixWorld(true);
    sun.key.shadow.updateMatrices(sun.key);
    const camera=sun.key.shadow.camera;
    axis.setFromMatrixColumn(camera.matrixWorld,0);
    // At midnight the inactive optical switch resets with direct energy zero.
    if(sun.key.color.r>0)roll=Math.min(roll,axis.dot(preceding));
    preceding.copy(axis);
    for(const x of [-4.41,4.41])for(const y of [-.41,3.24])for(const z of [-6.664,4.48]){
      corner.set(x,HOME+y,z).project(camera);
      worst=Math.max(worst,Math.abs(corner.x),Math.abs(corner.y));
    }
  }
  assert.ok(worst<.974,'maximum NDC '+worst);
  assert.ok(roll>.9999,'minimum adjacent basis agreement '+roll);
});
