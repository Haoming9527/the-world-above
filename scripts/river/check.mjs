// Verify the runtime unpacker, current interpolation and broad-phase culling.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import {Frustum,Matrix4,PerspectiveCamera,Vector3} from 'three';
import {L,R,WATER,rng,toXYZ,upAt} from '../../src/base/space.js';
import {current,unpackWaves} from '../../src/river/fields.js';
import {relativeSpeed,visibleWater} from '../../src/river/index.js';

const path=name=>new URL('../../public/'+name,import.meta.url);
const packed=gunzipSync(await readFile(path('river/waves.bin')));
const pixels=unpackWaves(packed);
assert.equal(pixels.length,128*128*48*4);
let energy=0;
for(let i=0;i<pixels.length;i+=4){
  energy+=((pixels[i]-128)**2+(pixels[i+1]-128)**2)*(.24/256)**2;
}
const slope=Math.sqrt(4*energy/pixels.length);
assert(Math.abs(slope-.04)<.0001);

const route=JSON.parse(await readFile(path('geography/river.json'),'utf8'));
const flow=current(route);
let jump=0;
for(const [s,z] of route){
  const calm=relativeSpeed(flow,s,z,0,0);
  assert(calm>.36&&calm<.61);
  // A query exactly at a texel centre crosses the derivative boundary.
  const crossing=Math.round((s-4)/8)*8+4;
  const a=relativeSpeed(flow,crossing-.0001,z,4.7,.25);
  const b=relativeSpeed(flow,crossing+.0001,z,4.7,.25);
  jump=Math.max(jump,Math.abs(a-b));
}
assert(jump<.0001);
flow.dispose();

const covered=visibleWater(route);
const camera=new PerspectiveCamera(58,16/9,.038,26000);
const frustum=new Frustum(),vp=new Matrix4(),point=new Vector3();
const random=rng(462991);
let accepted=0,rejected=0;
for(let j=0;j<800;j++){
  const s=random(-Math.PI*R,Math.PI*R);
  toXYZ(s,random(2,2540),random(-L/2,L/2),camera.position);
  camera.up.copy(upAt(s));
  toXYZ(random(-Math.PI*R,Math.PI*R),0,random(-L/2,L/2),point);
  camera.lookAt(point);
  camera.updateMatrixWorld();
  vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
  frustum.setFromProjectionMatrix(vp);
  if(covered(camera)){accepted++;continue}
  rejected++;
  for(const [arc,z,width] of route){
    for(const k of [-1,0,1]){
      toXYZ(arc+width*k,WATER,z,point);
      assert(!frustum.containsPoint(point),'Culled a visible reach');
    }
  }
}
assert(accepted>0&&rejected>0);
console.log({slope,velocityContinuity:jump,accepted,rejected});
