// The actual deployed frame and lens share a rigid head matrix. Check
// their fit after position quantization and near-detail simplification.
import * as T from 'three';
import {readFile} from 'node:fs/promises';
import {strict as assert} from 'node:assert';
import {decodeResidents} from '../../src/residents/load.js';
import {lensGeometry,spectacles} from '../../src/residents/lenses.js';

const data=await decodeResidents(await readFile(process.argv[2]||'public/residents/quay.bin'));
const mm=d=>Number((d*1000).toFixed(3));
const v=(p,i)=>new T.Vector3().fromBufferAttribute(p,i);
function triangles(p,ix,keep){
  const out=[];
  for(let i=0;i<ix.length;i+=3){
    if(!keep(ix[i]))continue;
    const f=new T.Triangle(...Array.from(ix.subarray(i,i+3),k=>v(p,k)));
    if(f.getArea()>1.e-12)out.push(f);
  }
  assert(out.length>0);
  return out;
}
const q=new T.Vector3();
function distance(t,point){
  let d=Infinity;
  for(const f of t)d=Math.min(d,f.closestPointToPoint(point,q).distanceToSquared(point));
  return Math.sqrt(d);
}
const group=new T.Group();
const camera=new T.Vector3(2540,2788,9820);
const prop=spectacles(group,data.models,camera,true,1);
const results=[];
for(const [i,m] of data.models.entries()){
  if(!m.lenses)continue;
  const {position,finish,ids,blend}=m.attributes,ix=m.indices[0].array;
  const kind=i=>finish.getX(i)%16;
  const rim=triangles(position,ix,i=>kind(i)===7);
  const eye=triangles(position,ix,i=>kind(i)===1);
  const hinge=triangles(position,ix,i=>kind(i)===12&&ids.getX(i)===5);
  for(const index of ix){
    if(kind(index)!==7)continue;
    assert(ids.getX(index)===5&&blend.getX(index)===1);
  }
  const g=lensGeometry(m);
  const n=g.attributes.normal,p=g.attributes.position;
  const end=p.count/2,rows=end/m.lenses[0].length;
  let clear=1,gap=0,minZ=1;
  for(let k=0;k<p.count;k++){
    const a=v(p,k),b=v(n,k);
    minZ=Math.min(minZ,b.z);
    clear=Math.min(clear,distance(eye,a));
    const y=k%rows,x=k%end;
    if(!y||y===rows-1||x<rows||x>=end-rows)gap=Math.max(gap,distance(rim,a));
  }
  const pivot=Array.from([1,-1],sign=>Math.min(...hinge.flatMap(t=>[t.a,t.b,t.c])
     .filter(p=>sign*p.x>0).map(p=>distance(rim,p))));
  // Exercise the camera-relative high-speed path. A point on the head
  // must not separate from its frame at the opposite end of the habitat.
  const a=new T.Matrix4().makeRotationX(2.42).setPosition(2541,2789,9822);
  let error=0;
  for(let f=0;f<m.motion.length;f+=data.bones*8+8){
    const bind=m.motion.subarray(f);
    prop.reset();prop.put(i,a,bind);prop.flush();
    const lens=group.children.find(x=>x.visible);
    const delta=v(lens.geometry.attributes.delta,0);
    const matrix=new T.Matrix4();
    lens.getMatrixAt(0,matrix);matrix.setPosition(delta);
    const real=new T.Quaternion().fromArray(bind,40);
    const dual=new T.Quaternion().fromArray(bind,44);
    const t=dual.multiply(real.clone().conjugate());
    const origin=new T.Vector3(t.x,t.y,t.z).multiplyScalar(2/real.lengthSq());
    const glass=v(p,0).applyMatrix4(matrix);
    const fixed=v(p,0).applyQuaternion(real.normalize()).add(origin).applyMatrix4(a).sub(camera);
    error=Math.max(error,glass.distanceTo(fixed));
  }
  const row={model:m.style,eyeGap:mm(clear),rimGap:mm(gap),hinge:mm(Math.max(...pivot)),
    normal:minZ.toFixed(3),inMotion:mm(error)};
  console.log(row);
  assert(clear>.009&&clear<.021,'Clearance to cornea');
  assert(gap<.00053,'Curved lens envelope must meet the outer rim');
  assert(Math.max(...pivot)<.00012,'Hinge fit');
  assert(minZ>.66,'Lens orientation');
  assert(error<2.e-6,'Rigid head and lens divergence');
  results.push(row);g.dispose();
}
prop.dispose();
assert.equal(results.length,2);

