import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {PerspectiveCamera,Matrix4,Vector3} from 'three';
import {phases,offsetFrustum,integration} from '../src/optics/integration.js';

test('Balanced subpixel sampling stays inside one photosite',()=>{
  for(let axis=0;axis<2;axis++){
    const rows=phases.map(a=>a[axis]);
    assert.equal(rows.reduce((a,b)=>a+b),0);
    assert.ok(rows.every(x=>Math.abs(x)<.5));
    assert.equal(new Set(rows).size,phases.length);
  }
});

test('A point on any plane moves by the requested fraction of one pixel',()=>{
  for(const reverse of [false,true])for(const [w,h] of [[1920,1080],[482,1044],[3839,2161]]){
    const camera=new PerspectiveCamera(58,w/h,.038,26000);
    camera._reversedDepth=reverse;
    camera.setViewOffset(w+160,h+160,23,94,w,h);
    camera.position.set(2.617,56.012,3.779);camera.rotateY(.395);camera.updateMatrixWorld();
    const transform=camera.projectionMatrix.clone();
    for(const [x,y] of phases)for(const z of [.039,2,51,670,25700]){
      const p=new Vector3(.019*z,.23*z,-z).applyMatrix4(camera.matrixWorld);
      camera.projectionMatrix.copy(transform);
      const before=p.clone().project(camera);
      offsetFrustum(camera,x,y,w,h);
      const after=p.clone().project(camera);
      assert.ok(Math.abs((before.x-after.x)*w/2-x)<1e-7);
      assert.ok(Math.abs((before.y-after.y)*h/2-y)<1e-7);
      assert.equal(before.z,after.z);
      assert.ok(after.unproject(camera).distanceTo(p)<1e-7*z);
    }
  }
});

test('First draw preserves a depth convention change and later returns only the offset',()=>{
  const camera=new PerspectiveCamera(57,1.69,.038,26000);
  const renderer={extensions:{has:()=>true}};
  let uniforms={},v;
  const integrationPass=integration({renderer,camera,uniforms,
    screenPass:u=>(v=u,{draw(){},mat:{dispose(){}}}),
    hdrTarget:()=>({setSize(w,h){this.width=w;this.height=h},texture:{},dispose(){}})
  });
  const target={width:1920,height:1080};
  camera.position.set(.042,55.62,-4.221);camera.updateMatrixWorld();
  integrationPass.expose(target,3,0,true,false);
  camera._reversedDepth=true;camera.updateProjectionMatrix();
  const reversed=camera.projectionMatrix.clone();
  const oldVP=new Matrix4().multiplyMatrices(reversed,camera.matrixWorldInverse);
  integrationPass.develop({});
  assert.deepEqual(camera.projectionMatrix.elements,reversed.elements);
  camera.position.x+=.01752;
  camera.rotateX(-.00212);camera.updateMatrixWorld();
  integrationPass.expose(target,3,1/60,false,false);
  assert.notEqual(camera.projectionMatrix.elements[8],reversed.elements[8]);
  integrationPass.develop({});
  assert.deepEqual(camera.projectionMatrix.elements,reversed.elements);
  assert.deepEqual(camera.projectionMatrixInverse.elements,reversed.invert().elements);
  assert.ok(v.uMemory.value>0);
  assert.deepEqual(v.uPreviousClip.value.elements,oldVP.multiply(camera.matrixWorld).elements);
  integrationPass.expose(target,3,1/60,true,false);
  assert.deepEqual(integrationPass.phase.toArray(),[0,0]);
  integrationPass.develop({});
  assert.equal(v.uMemory.value,0);
  for(const tier of [1,0]){
    assert.equal(integrationPass.expose(target,tier,.016,false,null),true);
    integrationPass.develop({});
    assert.equal(uniforms.uUseFilm.value,true);
  }
  for(const [tier,focus] of [[0,{}],[3,{}]]){
    assert.equal(integrationPass.expose(target,tier,.016,false,focus),false);
    assert.equal(uniforms.uUseFilm.value,false);
  }
  integrationPass.dispose();
});

test('separation of two occluding edges follows relative camera translation, including a pure pan',()=>{
  for(const [w,h] of [[1920,1080],[414,896]])for(const shift of [0,.000341,.058,1.3]){
    const cam=new PerspectiveCamera(58,w/h,.038,26000);
    cam.position.set(-1.775,55.621,.618);
    cam.rotation.set(.14,-.294,.017,'YXZ');cam.updateMatrixWorld();
    const prior=new Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
    cam.position.add(new Vector3(shift*.55,shift*.14,-shift));
    cam.rotateY(.26);cam.rotateX(.038);cam.updateMatrixWorld();
    const M=prior.multiply(cam.matrixWorld);
    const e=M.elements;
    for(const span of [[2.6,124],[.7,3.89],[12,12877],[90,96]]){
      const [a,b]=span;
      const ray=new Vector3(.32,-.189,-1);
      const toScreen=t=>ray.clone().multiplyScalar(t).applyMatrix4(M);
      const pa=toScreen(a),pb=toScreen(b);
      const difference=Math.hypot((pa.x-pb.x)*w,(pa.y-pb.y)*h)*.5;
      for(const z of [a,b]){
        const previous=toScreen(z);
        const wScale=e[3]*ray.x+e[7]*ray.y-e[11];
        const limits=span.map(v=>v*wScale+e[15]);
        const across=Math.hypot((e[12]-previous.x*e[15])*w,(e[13]-previous.y*e[15])*h);
        const split=.5*across*(b-a)*(wScale*z+e[15])/(z*limits[0]*limits[1]);
        assert.ok(Math.abs(difference-split)<.00000001);
        if(!shift)assert.ok(split<.00000001);
      }
    }
  }
});
