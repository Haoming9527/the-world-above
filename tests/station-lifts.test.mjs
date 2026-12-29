import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BoxGeometry,Frustum,Group,Matrix3,Matrix4,Mesh,MeshStandardMaterial,
  OrthographicCamera,PerspectiveCamera,ShaderLib,Texture,Vector3} from 'three';
import {cabinStreams,prepareCabins} from '../src/stations/lift-batches.js';

const mesh=(parent,material,y)=>{
  const m=new Mesh(new BoxGeometry(1,.5,1),material);
  m.position.y=y;
  m.receiveShadow=true;
  parent.add(m);
  return m;
};
function cabin(material,extra=0){
  const root=new Group();
  const parts=[mesh(root,material,9),mesh(root,material,-1),mesh(root,material,3)];
  if(extra)parts[0].geometry.translate(extra,0,0);
  root.updateMatrixWorld(true);
  const before=parts.map(m=>m.geometry);
  cabinStreams(root,{material});
  return {root,parts,before,batch:root.children.at(-1)};
}
const compile=material=>{
  const shader={uniforms:{},vertexShader:ShaderLib.standard.vertexShader};
  material.onBeforeCompile(shader);
  assert.ok(shader.vertexShader.includes('carModel[3].xyz'));
  return shader.uniforms;
};

test('Each lift survey keeps the original vertex and index order, sharing only identical castings',()=>{
  const m=new MeshStandardMaterial();
  const a=cabin(m),b=cabin(m,.00015);
  const {geometry:g}=a.batch,{geometry:h}=b.batch;
  assert.equal(g.attributes.position.count,72);
  assert.equal(g.attributes.normal,h.attributes.normal);
  assert.equal(g.index,h.index);
  assert.notEqual(g.attributes.position,h.attributes.position);
  for(const {before,parts,batch} of [a,b]){
    assert.ok(batch.userData.peninsulaIgnore);
    assert.ok(batch.receiveShadow&&!batch.castShadow);
    for(const [i,o] of parts.entries()){
      assert.ok(!o.visible);
      assert.equal(o.geometry.index,before[i].index);
      for(const [name,attr] of Object.entries(o.geometry.attributes)){
        assert.deepEqual(attr.array,before[i].attributes[name].array);
        assert.equal(attr.array.buffer,batch.geometry.attributes[name].array.buffer);
      }
    }
  }
});

test('Surveyed translations and normals match individual draws at either rim of the cylinder',()=>{
  const material=new MeshStandardMaterial();
  const {root,batch,parts}=cabin(material);
  const {carOrigin,carEye}=compile(batch.material);
  const c=new PerspectiveCamera(58,1.8,.038,26000);
  for(let i=0;i<56;i++){
    const a=i*Math.PI/28;
    root.rotation.set(0,.71,a,'ZXY');
    root.position.set(Math.sin(a)*2560,(1-Math.cos(a))*2560,-3511);
    parts[1].position.x=.629*Math.sin(a);
    parts[2].position.y=3+5*Math.cos(a);
    root.updateMatrixWorld(true);
    c.position.copy(root.position).add(new Vector3(3*Math.sin(a),7,3*Math.cos(a)));
    c.lookAt(root.position);
    c.updateMatrixWorld(true);
    batch.onBeforeRender(null,null,c);
    const common=new Matrix4().multiplyMatrices(c.matrixWorldInverse,batch.matrixWorld);
    const normal=new Matrix3().getNormalMatrix(common);
    for(const part of parts){
      const eye=new Matrix4().multiplyMatrices(c.matrixWorldInverse,part.matrixWorld);
      assert.deepEqual(new Matrix3().getNormalMatrix(eye),normal);
      const first=part.geometry.attributes.position.array.byteOffset/12;
      const base=3*batch.geometry.attributes.carPiece.getX(first);
      const column=m=>new Float32Array(m.elements.slice(12,15));
      assert.deepEqual(carOrigin.value.slice(base,base+3),column(part.matrixWorld));
      assert.deepEqual(carEye.value.slice(base,base+3),column(eye));
    }
  }
});

test('Each camera crops the correct interval of a shaft without dropping visible pieces',()=>{
  const {batch}=cabin(new MeshStandardMaterial());
  for(const [y,offset] of [[-1,0],[9,72],[3,36],[15,-1]]){
    const camera=new OrthographicCamera(-1,1,1,-1,1,100);
    camera.position.set(0,y,3);camera.updateMatrixWorld(true);
    const f=new Frustum().setFromProjectionMatrix(
      new Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    assert.equal(batch.intersectsFrustum(f),offset>=0);
    if(offset>=0)assert.deepEqual(batch.geometry.drawRange,{start:offset,count:36});
  }
});

test('Preflight covers both programs and excludes moving cables, glass, lamps and shadow geometry',()=>{
  const root=new Group();
  const m={steel:new MeshStandardMaterial({map:new Texture()}),sable:new MeshStandardMaterial()};
  prepareCabins(root,m);
  const sample=root.children.slice();
  for(const mat of Object.values(m))for(const y of [0,3])mesh(root,mat,y);
  const cable=mesh(root,m.sable,-3);cable.scale.y=4;
  const glass=mesh(root,new MeshStandardMaterial({transparent:true}),-1);
  const lamp=mesh(root,new MeshStandardMaterial({emissive:0xffccaa}),1);
  const depth=mesh(root,m.steel,-2);depth.castShadow=true;
  const later=new MeshStandardMaterial(),extra=mesh(root,later,7);
  mesh(root,later,8);
  root.updateMatrixWorld(true);
  cabinStreams(root,m);
  assert.ok(depth.castShadow&&cable.visible&&glass.visible&&lamp.visible&&depth.visible);
  const live=root.children.filter(m=>m.geometry.hasAttribute('carPiece'));
  assert.equal(live.length,2);
  assert.equal(extra.renderOrder,0);
  assert.ok(extra.visible);
  assert.ok(live[0].renderOrder<live[1].renderOrder&&live[1].renderOrder<0);
  for(const [i,m] of sample.entries()){
    assert.ok(!m.visible);
    assert.equal(m.geometry.attributes.position.count,0);
    assert.equal(m.material.customProgramCacheKey(),live[i].material.customProgramCacheKey());
    assert.equal(m.material.map,live[i].material.map);
    compile(m.material);
  }
});
