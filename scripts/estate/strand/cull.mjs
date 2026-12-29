import {strict as assert} from 'node:assert';
import * as T from 'three';
import {details} from '../../../src/land/estate/yards/strand/detail.js';

const camera=new T.PerspectiveCamera(61,16/9,.071,6600),count=79;
const mesh=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial(),count);
const panel=new T.InstancedBufferAttribute(new Float32Array(4*count),4);
const shelf=new T.InstancedBufferAttribute(new Float32Array(4*count),4);
mesh.geometry.setAttribute('panelFinish',panel);
mesh.geometry.setAttribute('shelfLight',shelf);
const pristine=[];
for(let i=0;i<count;i++){
 const a=i*.143,frame=new T.Matrix4().makeRotationY(a).setPosition(Math.sin(a)*112,.031*i,Math.cos(a)*49);
 pristine.push(frame);
 mesh.setMatrixAt(i,frame);
 mesh.setColorAt(i,new T.Color((i+1)*73));
 panel.setXYZW(i,i,1,2,3);
 shelf.setXYZW(i,52,46,i+4,3);
}
const original=mesh.instanceColor.array.slice();
const limit=115,parts=[{mesh,limit,level:3}],visit=details(parts);
const bounds=new T.Box3(),frustum=new T.Frustum();
let checked=0,possible=0,submitted=0;
for(const tier of [0,2,1,3])for(let j=0;j<100;j++){
 const a=j*.226;
 camera.position.set(Math.sin(a)*165,7,Math.cos(a*.841)*35);
 camera.lookAt(Math.cos(a)*45,0,Math.sin(a)*44);
 camera.updateMatrixWorld();
 frustum.setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
 mesh.visible=true;
 visit(camera,tier);
 assert.equal(mesh.visible,mesh.count>0);
 const ids=new Set();
 for(let i=0;i<mesh.count;i++){
   const id=panel.getX(i);
   assert.ok(!ids.has(id));ids.add(id);
   assert.equal(shelf.getZ(i),id+4);
   assert.equal(mesh.instanceColor.getY(i),original[3*id+1]);
   assert.equal(mesh.instanceMatrix.getX(i),Math.fround(pristine[id].elements[0]));
   assert.equal(mesh.instanceMatrix.array[i*16+14],Math.fround(pristine[id].elements[14]));
 }
 possible+=count;submitted+=ids.size;
 pristine.forEach((m,id)=>{
   bounds.copy(mesh.geometry.boundingBox).applyMatrix4(m);
   if(bounds.distanceToPoint(camera.position)>limit*[.51,.72,1,1.43][tier])return;
   if(frustum.intersectsBox(bounds)){checked++;assert.ok(ids.has(id),'Missing visible piece '+id)}
 });
}
assert.ok(submitted<possible*.64);
console.log({checked,submitted,possible});

