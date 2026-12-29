// Independent mesh, support and projected-area checks. Decode botany.bin
// again in Node. The optical reference never reads the tracer's BVH.
import * as T from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {decodePlants} from '../../../src/botany/index.js';

const where=resolve(process.argv[2]),read=file=>readFileSync(where+'/'+file);
const floats=file=>{
  const data=read(file);
  return new Float32Array(data.buffer,data.byteOffset,data.byteLength/4);
};
const scene=floats('tri.bin'),meta=JSON.parse(read('meta.json'));
const start=meta.fixtures[0].start;
const {fixtures}=meta;
assert.equal(scene.length,15*meta.total);
assert.equal(fixtures.at(-1).start+fixtures.at(-1).count,meta.total);
await MeshoptDecoder.ready;
const data=readFileSync('public/botany/botany.bin');
const plants=decodePlants(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength));
assert.deepEqual([...plants.keys()].sort(),fixtures.map(f=>f.id).sort());
const point=new T.Vector3(),N=new T.Vector3(),up=new T.Vector3(0,1,0);
const ray=new T.Ray(),foot=new T.Vector3(),axis=new T.Vector3();
const report={},all=new Float32Array((meta.total-start)*9);
let maxError=0,allCount=0;
for(const f of fixtures){
  const {geometry}=plants.get(f.id);
  const {position,garden}=geometry.attributes;
  const local=new T.Matrix4().fromArray(f.matrix);
  assert.ok(local.determinant()>0);
  const box=new T.Box3(),base=[];
  const anchor=new T.Vector3().setFromMatrixPosition(local);
  let faces=0,bearing=0;
  for(let i=0;i<geometry.index.count;i+=3){
    const ids=[0,1,2].map(k=>geometry.index.getX(i+k));
    if(ids.some(id=>[0,1,2].some(j=>garden.getComponent(id,j)!==0)))continue;
    for(let j=0;j<3;j++){
      const id=ids[j];
      point.fromBufferAttribute(position,id).applyMatrix4(local);
      maxError=Math.max(maxError,point.distanceTo(foot.fromArray(scene,15*(f.start+faces)+3*j)));
      point.toArray(all,9*allCount+j*3);box.expandByPoint(point);
      if(point.y-anchor.y<=.002){
        bearing++;
        base.push([point.x-anchor.x,point.z-anchor.z]);
      }
    }
    faces++;allCount++;
  }
  assert.equal(faces,f.count);assert.ok(bearing>0);
  assert.ok(Math.abs(box.min.y-anchor.y)<.00015,f.id+' bottom');
  const supports=[];
  const h=anchor.y;
  const U=new T.Vector3(),V=new T.Vector3(),W=new T.Vector3();
  // Recover the actual underlying horizontal plane by looking down through
  // the bearing-ring sample points, independent of chart boundaries.
  const sample=base.filter((_,i)=>i%Math.max(1,Math.floor(base.length/24))===0);
  const gaps=sample.map(()=>Infinity);
  for(let i=0;i<start;i++){
    const off=15*i,y=scene[off+1];
    if(Math.abs(h-y)>.002||Math.abs(scene[off+4]-y)>.00001||Math.abs(scene[off+7]-y)>.00001)continue;
    U.fromArray(scene,off);V.fromArray(scene,off+3);W.fromArray(scene,off+6);
    if(T.Triangle.getNormal(U,V,W,N).y<.9999)continue;
    for(let j=0;j<sample.length;j++){
      const [x,z]=sample[j];point.set(anchor.x+x,y,anchor.z+z);
      if(T.Triangle.containsPoint(point,U,V,W))
        gaps[j]=Math.min(gaps[j],Math.abs(h-y));
    }
  }
  const contact=gaps.filter(g=>g<.0006);
  assert.ok(contact.length>=gaps.length*.70,f.id+' misses supporting plane');
  const supportY=anchor.y-Math.min(...contact);
  report[f.id]={
    anchor:anchor.toArray(),min:box.min.toArray(),max:box.max.toArray(),
    faces,bearing,baseEdge:Math.max(...base.map(([x,z])=>Math.hypot(x,z))),
    width:Math.max(...base.map(([x])=>Math.abs(x))),
    depth:Math.max(...base.map(([,z])=>Math.abs(z))),
    overlap:contact.length/gaps.length,supportY,gap:anchor.y-supportY
  };
}
assert.equal(allCount,meta.total-start);assert.ok(maxError<5e-7);
console.log(allCount,'fixed faces, maximum position error',maxError);
console.table(Object.entries(report).map(([id,r])=>({id,faces:r.faces,
  width:r.width.toFixed(5),depth:r.depth.toFixed(5),overlap:r.overlap.toFixed(3),gap_mm:(r.gap*1000).toFixed(3)})));

// Only space within the baked local botanical visibility radius can
// count that same vessel twice. Keep the field unchanged elsewhere.
const geom=new T.BufferGeometry();
geom.setAttribute('position',new T.BufferAttribute(all,3));
const tree=new MeshBVH(geom);
const points=floats('samples.bin'),air=[];
const airStart=meta.vertexCount+meta.totalPixels;
const directions=[new T.Vector3(1,0,0),up,new T.Vector3(0,0,1)];
directions.push(...directions.map(d=>d.clone().negate()));
for(let i=airStart;i<points.length/6;i+=6){
  point.fromArray(points,6*i);
  const close=tree.closestPointToPoint(point,{},0,.3551);
  if(!close||close.distance>.355)continue;
  const enclosed=directions.every(d=>tree.raycastFirst(ray.set(point,d),T.DoubleSide,1e-6,.75));
  const fade=T.MathUtils.smoothstep(close.distance,.15,.355);
  air.push({i,p:point.toArray(),enclosed,d:close.distance,weight:enclosed?1:1-fade});
}
console.log(air.length,'local ambient knots,',air.filter(k=>k.enclosed).length,'enclosed');

// Sample orthographic projection onto the tangent disk. Equal projected
// areas correspond exactly to cosine-weighted solid angle on a surface.
const count=Number(process.env.RAYS||65536),witnesses=[];
const disk=new Float64Array(3*count);
for(let i=0;i<count;i++){
  const r=Math.sqrt((i+.5)/count),phi=i*Math.PI*(3-Math.sqrt(5));
  disk[3*i]=r*Math.cos(phi);disk[3*i+1]=Math.sqrt(1-r*r);disk[3*i+2]=r*Math.sin(phi);
}
const P=new T.Vector3(),D=new T.Vector3(),rot=new T.Quaternion();
for(const [id,r] of Object.entries(report)){
  const [x,,z]=r.anchor;
  const tray=id==='herbs'||id==='flower',inward=tray||id==='succulent'? -Math.sign(x):0;
  axis.set(inward,0,inward===0?1:0);
  const edge=inward?r.width:r.depth;
  for(const [near,dt] of [['near',.013],['out',tray?.036:id==='succulent'?.064:.148]]){
    P.set(x,r.supportY,z).addScaledVector(axis,edge+dt);
    for(const [direction,tilt] of [['up',0],['towards',-.9],['away',.9]]){
      N.copy(up).addScaledVector(axis,tilt).normalize();
      rot.setFromUnitVectors(up,N);
      point.copy(P).addScaledVector(N,.00005);
      let blocked=0;
      for(let i=0;i<count;i++){
        D.fromArray(disk,3*i).applyQuaternion(rot);
        if(tree.raycastFirst(ray.set(point,D),T.DoubleSide,1e-6,20))blocked++;
      }
      witnesses.push({id,near,direction,p:P.toArray(),n:N.toArray(),blocked:blocked/count});
    }
  }
}
writeFileSync(where+'/measurement.json',JSON.stringify({maxError,report,air,witnesses,count},null,2));
console.log('Independent projected-area integration',witnesses.length,'sites ×',count,'rays');

// The retired apartment model is retained only as a controlled comparison.
// These four cylinders never enter the replacement production transport.
const old=[];
for(const [x,y,z,r,h] of [[-2.824,0,-2.775,.227,.44],[-3.467,0,-2.544,.178,.31],
                           [3.213,0,-2.905,.219,.39],[-3.25,-.009,-5.806,.208,.354]]){
  const cylinder=new T.CylinderGeometry(r,r*.77,h,22);
  const shift=new T.Vector3(x,y+h*.5,z);
  for(let i=0;i<cylinder.index.count;i+=3){
    for(let j=0;j<3;j++){
      point.fromBufferAttribute(cylinder.attributes.position,cylinder.index.getX(i+j));
      old.push(...point.add(shift).toArray());
    }
    old.push(.28,.147,.064,0,0,0);
  }
}
writeFileSync(where+'/old.bin',new Float32Array(old));
