// Compare the running WebGL contact pass against an evenly lit hemisphere.
// The public 11–28 m mesh is deformed independently in a CPU ray tracer.
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import * as T from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import {sample,wardrobe} from '../src/residents/index.js';
import {attend,expression} from '../src/residents/expression.js';
import {decodeResidents} from '../src/residents/load.js';
import {launch} from './browser.mjs';

const data=await decodeResidents(await readFile(new URL('../public/residents/quay.bin',import.meta.url)));
const clock=.417,width=data.bones*8,pose=new Float32Array(width+8);
const eye=new T.Vector3(0,2.5,0),identity=new T.Matrix4(),sig=new Float32Array(6);
const rotation=new T.Quaternion(),dual=new T.Quaternion(),sum=new Float64Array(8);
const p=new T.Vector3();
function deformed(model){
  const {position,ids,blend,finish}=model.attributes;
  const g=new T.BufferGeometry().setIndex(model.indices[1].clone());
  const xyz=new T.BufferAttribute(new Float32Array(position.count*3),3);
  for(const i of new Set(g.index.array)){
    // Street clothes. The alternative staff outfits are folded away.
    if([5,7,8,9].includes(finish.getX(i)>>4))continue;
    sum.fill(0);
    for(let j=0;j<4;j++){
      const weight=blend.getComponent(i,j);
      if(!weight)break;
      const off=ids.getComponent(i,j)*8;
      for(let k=0;k<8;k++)sum[k]+=weight*pose[off+k];
    }
    rotation.fromArray(sum);
    const scale=2/rotation.lengthSq();
    dual.fromArray(sum,4).multiply(rotation.conjugate());
    p.fromBufferAttribute(position,i).applyQuaternion(rotation.conjugate().normalize());
    xyz.setXYZ(i,p.x+scale*dual.x,p.y+scale*dual.y,p.z+scale*dual.z);
  }
  return new MeshBVH(g.setAttribute('position',xyz));
}

const ray=new T.Ray(),rays=256,size=256;
const directions=Array.from({length:rays},(_,k)=>{
  const angle=k*2.39996323,r=Math.sqrt((k+.5)/rays);
  return new T.Vector3(r*Math.cos(angle),Math.sqrt(1-r*r),r*Math.sin(angle));
});
const cases=[],truth=[];
for(const [id,model] of data.models.entries()){
  const look=wardrobe(id,data.models);
  for(const phase of [.047,.18,.35,.555,.625,.75,.865,.972]){
    const actor={id,s:0,h:0,z:0,walk:1,travel:(phase-look.phase)*look.stride};
    sample(data,look,pose,clock,actor,-1);
    expression(sig,look,clock,actor,true);
    attend(sig,pose,model,identity,eye,clock,look,actor,eye.lengthSq());
    const bvh=deformed(model),pixels=[];
    for(const j of [width,width+4])for(let k=0;k<40;k++){
      const a=2.39996323*k,r=.48*(k+.5)/40;
      const x=pose[j]+r*Math.sin(a),z=pose[j+2]+1.1*r*Math.cos(a);
      const u=Math.floor(.5*size*(1+x)),v=Math.floor(.5*size*(1-z));
      pixels.push(v*size+u);
      ray.origin.set((2*u+1)/size-1,.00025,1-(2*v+1)/size);
      let hits=0;
      for(const d of directions){
        ray.direction.copy(d);
        if(bvh.raycastFirst(ray,T.DoubleSide))hits++;
      }
      truth.push(hits/rays);
    }
    cases.push({actor,pixels});
  }
}

const url=new URL('/scripts/residents/preview.html?manual&quality=3',process.env.WORLD_URL||'http://127.0.0.1:5178/');
const {browser,page,errors}=await launch({url:url.href,wait:false,width:size,height:size});
try{
  await page.waitForFunction(()=>window.study,null,{timeout:60000});
  const {gpu,values}=await page.evaluate(({cases,size,clock})=>{
    const {T,people,rig,renderer,name}=study;
    const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.02,10);
    camera.position.set(0,2.5,0);
    camera.up.set(0,0,-1);
    camera.lookAt(0,0,0);
    camera.updateMatrixWorld(true);
    const target=new T.WebGLRenderTarget(size,size);
    scene.add(people.group.getObjectByName('Quay • soles'));
    rig.set(18.42,clock);
    renderer.setClearColor(0xffffff,1);
    renderer.setRenderTarget(target);
    const bytes=new Uint8Array(size*size*4),values=[];
    for(const {actor,pixels} of cases){
      people.update(camera,clock,[actor]);
      renderer.clear();
      renderer.render(scene,camera);
      renderer.readRenderTargetPixels(target,0,0,size,size,bytes);
      for(const i of pixels)values.push(1-bytes[4*i]/255);
    }
    renderer.setRenderTarget(null);
    target.dispose();
    return {gpu:name,values};
  },{cases,size,clock});
  assert.equal(errors.length,0,errors[0]);
  assert.equal(values.length,truth.length);
  const avg=xs=>xs.reduce((a,b)=>a+b,0)/xs.length;
  const mae=avg(values.map((v,i)=>Math.abs(v-truth[i])));
  console.log({gpu,poses:cases.length,probes:truth.length,rays,reference:avg(truth),measured:avg(values),mae});
  assert.ok(mae<.08,'Contact field departs from the deformed body across the gait');
}finally{await browser.close()}
