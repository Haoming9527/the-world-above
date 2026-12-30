import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Group,MeshStandardMaterial,Box3,Vector3,PerspectiveCamera} from 'three';
import {castJamb,pierDepth} from '../src/home/jamb.js';
import {depthLayer} from '../src/light/rigid.js';
import {staticTree} from '../src/base/form.js';

test('Both interior depth sections stay wholly inside the rounded window piers',()=>{
  const shape=new Group(),m=new MeshStandardMaterial();
  const pieces=[-1,1].map(side=>castJamb(shape,m,side));
  const core=pierDepth(shape);
  shape.updateMatrixWorld(true);
  const piers=pieces.map(o=>new Box3().setFromObject(o).expandByScalar(-.005));
  const v=new Vector3(),positions=core.geometry.attributes.position;
  const used=[0,0];
  for(let i=0;i<positions.count;i++){
    v.fromBufferAttribute(positions,i);
    const j=Number(v.x>0);
    assert.ok(piers[j].containsPoint(v));
    assert.ok(Math.abs(v.x)>3.9979);
    assert.ok(v.z< -3.6519&&v.z> -4.1321);
    used[j]++;
  }
  assert.deepEqual(used,[24,24]);
  assert.equal(core.geometry.index.count,72);
  const camera=new PerspectiveCamera();
  assert.equal(camera.layers.test(core.layers),false);
  camera.layers.enable(depthLayer);
  assert.ok(camera.layers.test(core.layers)&&core.castShadow);
  const casters=[];
  staticTree(shape,o=>casters.push(o));
  assert.deepEqual(casters,pieces);
});
