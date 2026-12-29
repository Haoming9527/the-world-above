import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as T from 'three';
import {acquire} from '../src/light/export.js';

test('tagged light samples address only the receiver stream, even with neighbouring charts',()=>{
  const scene=new T.Group();
  const make=()=>{
    const mesh=new T.Mesh(new T.BoxGeometry(.3,.3,.3),new T.MeshStandardMaterial());
    scene.add(mesh);
    return mesh;
  };
  const first=make(),middle=make(),last=make();
  first.position.x=-1;
  last.position.x=1;
  const baseline=acquire(scene,58);
  assert.equal(baseline.meta.refinements,undefined);
  middle.userData.lightSamples=8192;
  const tagged=acquire(scene,58);
  const count=middle.geometry.attributes.position.count;
  assert.deepEqual(tagged.meta.refinements,[{start:count,count,samples:8192}]);
  assert.equal(tagged.meta.hash,baseline.meta.hash);
  assert.deepEqual(tagged.tri,baseline.tri);
  assert.deepEqual(tagged.pts,baseline.pts);
  first.geometry.userData.lmBox=[.3,.3,.3];
  first.geometry.setAttribute('chartFace',new T.Uint8BufferAttribute(
    Array.from({length:count},(_,i)=>Math.floor(i/4)),1));
  first.userData.lightSamples=2048;
  const mapped=acquire(scene,58);
  assert.ok(mapped.meta.totalPixels>0);
  // The underside at -150 mm is outside the room and remains vertex lit.
  assert.deepEqual(mapped.meta.refinements,[{start:0,count:4,samples:2048},{start:4,count,samples:8192}]);
  first.position.y=1;
  const inside=acquire(scene,58);
  assert.deepEqual(inside.meta.refinements,[{start:0,count,samples:8192}]);
  middle.userData.lightSamples=-3;
  assert.throws(()=>acquire(scene,58),/lightSamples/);
});
