// Generate a dense static transfer record for every anchored garden vertex.
// Rigid local occlusion is now solved from geometry. Keep only the additional
// visibility loss from nearby leaves measured by the botanical packer.
import * as T from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {decodePlants} from '../../../src/botany/index.js';
import {vesselBinding} from '../../../src/light/vessels.js';

const root=resolve(process.argv[2]);
const meta=JSON.parse(readFileSync(root+'/meta.json'));
await MeshoptDecoder.ready;
const data=readFileSync('public/botany/botany.bin');
const plants=decodePlants(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength));
const p=new T.Vector3(),n=new T.Vector3(),ray=new T.Ray(),rays=94;
const dirs=Array.from({length:rays},(_,i)=>{
  const y=1-(i+.5)*2/rays;
  const r=Math.sqrt(1-y*y),a=i*2.399963229728653;
  return new T.Vector3(Math.cos(a)*r,y,Math.sin(a)*r);
});
function residual(tree,far,ao){
  let total=0,v=0;
  for(const d of dirs){
    const weight=d.dot(n);
    if(weight<=0)continue;
    const hit=tree.raycastFirst(ray.set(p,d),T.DoubleSide,.00055,far);
    let a=d.y<0&&p.y<.19 ? 1-.74*Math.exp(42*p.y/d.y) : 1;
    if(hit)a*=1-Math.exp(-2.3*hit.distance/far);
    v+=weight*a;
    total+=weight;
  }
  const rigid=.12+.88*v/total;
  return Math.min(1,ao/rigid);
}
const table={},all=[],visibility=[];
for(const f of meta.fixtures){
  const {geometry:g}=plants.get(f.id);
  const local=new T.Matrix4().fromArray(f.matrix);
  const {ids,signature}=vesselBinding(g,local);
  const normalMatrix=new T.Matrix3().getNormalMatrix(local);
  const flat=new T.BufferGeometry(),mask=new Uint8Array(g.attributes.position.count),tris=[];
  ids.forEach(i=>mask[i]=1);
  let mixed=0;
  for(let j=0;j<g.index.count;j+=3){
    const t=[g.index.getX(j),g.index.getX(j+1),g.index.getX(j+2)];
    if(t.every(i=>mask[i]))tris.push(...t);
    else if(t.some(i=>mask[i]))mixed++;
  }
  flat.setAttribute('position',g.attributes.position);
  flat.setIndex(tris);
  assert.equal(tris.length,3*f.count);
  const tree=new MeshBVH(flat);
  const offset=visibility.length;
  for(const i of ids){
    p.fromBufferAttribute(g.attributes.position,i);
    n.fromBufferAttribute(g.attributes.normal,i).normalize();
    assert.ok(n.lengthSq()>.99);
    const retained=residual(tree,f.id==='succulent'?.063:.355,g.attributes.garden.getW(i));
    visibility.push(retained);
    p.applyMatrix4(local);
    n.applyNormalMatrix(normalMatrix);
    all.push(...p.toArray(),...n.toArray());
  }
  const key=meta.section==='gallery'?f.id+'-'+signature:f.id;
  assert.ok(!table[key]);
  table[key]={signature,count:ids.length,offset};
  const mean=visibility.slice(offset).reduce((x,y)=>x+y,0)/ids.length;
  console.log(f.id,'vertices',ids.length,'of',mask.length,'mixed triangles',mixed,'retained',mean.toFixed(5));
}
writeFileSync(root+'/anchors.bin',Float32Array.from(all));
writeFileSync(root+'/anchors.json',JSON.stringify(table));
writeFileSync(root+'/foliage.bin',Float32Array.from(visibility));
console.log(visibility.length,'fixed vertices');
