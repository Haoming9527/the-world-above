import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BoxGeometry,DynamicDrawUsage,Frustum,Group,InstancedMesh,Matrix4,Mesh,
  MeshStandardMaterial,OrthographicCamera,PerspectiveCamera} from 'three';
import {platformBounds} from '../src/stations/cull.js';

function volume(camera,x,y,z){
  camera.position.set(x,y,z);
  camera.updateMatrixWorld(true);
  return new Frustum().setFromProjectionMatrix(
    new Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
}

test('Long station roofs below the balcony stay available to the light and other viewpoints',()=>{
  const root=new Group(),deck=new InstancedMesh(new BoxGeometry(1,1,1),new MeshStandardMaterial(),2);
  for(let i=0;i<2;i++){
    deck.setMatrixAt(i,new Matrix4().makeScale(57.5,1,12).setPosition((i-.5)*57.5,10,-48));
  }
  root.add(deck);
  const balcony=volume(new PerspectiveCamera(58,16/9,.038,26000),0,55,-4);
  const platform=volume(new PerspectiveCamera(58,16/9,.038,26000),0,12,-22);
  const light=volume(new OrthographicCamera(-14,14,14,-14,1,277),0,10,90);
  const matrices=deck.instanceMatrix.array.slice();
  deck.computeBoundingBox();
  const original=deck.boundingBox.clone();
  assert.ok(deck.intersectsFrustum(balcony));
  platformBounds(root);
  assert.equal(deck.intersectsFrustum(balcony),false);
  assert.equal(deck.intersectsFrustum(platform),true);
  assert.equal(deck.intersectsFrustum(light),true);
  assert.ok(deck.visible);
  assert.deepEqual(deck.instanceMatrix.array,matrices);
  assert.deepEqual(deck.boundingBox,original,'do not change the bounds used for detail and shadow range');
});

test('A gate remains in the frustum during its 866 mm stroke, including angular approaches',()=>{
  const root=new Group(),gate=new InstancedMesh(new BoxGeometry(.08,1.3,.05),new MeshStandardMaterial(),1);
  const label=new Mesh(new BoxGeometry(.24,.08,.01));
  label.position.set(2,2,3);
  root.add(gate,label);
  root.position.set(-17,1,38);
  root.rotation.y=Math.PI/3;
  gate.instanceMatrix.setUsage(DynamicDrawUsage);
  gate.computeBoundingSphere();
  gate.boundingSphere.radius+=1;
  platformBounds(root);
  const camera=new OrthographicCamera(-.02,.02,.02,-.02,1,100);
  for(let i=0;i<=30;i++){
    const travel=.866*i/30;
    gate.setMatrixAt(0,new Matrix4().makeTranslation(travel,0,0));
    const p=root.position.clone().set(travel,0,0).applyMatrix4(root.matrixWorld);
    const frustum=volume(camera,p.x,p.y,p.z+2);
    assert.ok(gate.intersectsFrustum(frustum));
  }
  const t=label.position.clone().applyMatrix4(root.matrixWorld);
  assert.ok(label.intersectsFrustum(volume(camera,t.x,t.y,t.z+2)));
});
