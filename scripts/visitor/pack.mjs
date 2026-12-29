// Build the rest geometry once. Motion, lights, eye and foot contact are
// still evaluated live, independently of the baked vertex and index data.
import * as T from 'three';
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {gzipSync} from 'node:zlib';
import {MeshoptEncoder as codec} from 'meshoptimizer';
import {buildVisitorRig} from '../../src/visitor/rig.js';
import {lightRig} from '../../src/base/day.js';
import {decodeSkin,RIG_VERSION} from '../../src/visitor/cache.js';

await codec.ready;
const model=buildVisitorRig({loader:{load:()=>new T.Texture()}},lightRig(),true);
const g=model.mesh.geometry;
const a=g.attributes,n=a.position.count;
assert(n<65535);
const stream=new Uint16Array(n*14),signed=new Int16Array(stream.buffer);
for(let i=0;i<n;i++){
  const k=i*14;
  for(let j=0;j<3;j++){
    const v=a.position.array[3*i+j],c=a.color.array[3*i+j];
    assert(Math.abs(v)<63.99&&c>=0&&c<3.99);
    signed[k+j]=Math.round(v*512);
    signed[k+3+j]=Math.round(a.normal.array[3*i+j]*32767);
    stream[k+6+j]=Math.round(c*16384);
  }
  stream[k+9]=Math.round(a.uv.getX(i)*65535);
  stream[k+10]=Math.round(a.uv.getY(i)*65535);
  stream[k+11]=a.skinIndex.getX(i);
  stream[k+12]=a.skinIndex.getY(i);
  stream[k+13]=Math.round(a.skinWeight.getY(i)*65535);
}
const vertices=codec.encodeVertexBufferLevel(new Uint8Array(stream.buffer),n,28,2);
const indices=codec.encodeIndexBuffer(new Uint8Array(g.index.array.buffer),g.index.count,2);
const header=new Uint32Array([RIG_VERSION,n,g.index.count,vertices.length,
  model.mesh.skeleton.bones.length,...g.groups.map(x=>x.count)]);
const compressed=gzipSync(Buffer.concat([new Uint8Array(header.buffer),vertices,indices]),{level:9});
const restored=await decodeSkin(compressed);
// Recover and compare the grid-derived attributes too.
buildVisitorRig({loader:{load:()=>new T.Texture()}},lightRig(),true,restored);
for(const [name,attr] of Object.entries(g.attributes)){
  const b=restored.attributes[name];
  assert.equal(attr.count,b.count);
  let err=0;
  for(let i=0;i<attr.count;i++)for(let j=0;j<attr.itemSize;j++){
    err=Math.max(err,Math.abs(attr.getComponent(i,j)-b.getComponent(i,j)));
  }
  console.log(name,'maximum error',err);
  assert(err<(name==='position'?.001:.000032));
}
// The codec may rotate triangle indices cyclically. Verify winding as well
// as membership and material group boundaries.
const src=g.index.array,dst=restored.index.array;
for(let i=0;i<src.length;i+=3){
  const rotation=src[i]===dst[i]?0:src[i]===dst[i+1]?1:2;
  for(let j=0;j<3;j++)assert.equal(src[i+j],dst[i+(j+rotation)%3]);
}
assert.deepEqual(g.groups,restored.groups);
await writeFile(new URL('../../public/visitor/flight.bin',import.meta.url),compressed);
console.log('Packed rest geometry',compressed.length,'bytes');
