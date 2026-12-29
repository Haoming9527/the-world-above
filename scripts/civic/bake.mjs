/**
 * Cosine-weighted self and contact occlusion, one byte per vertex. This
 * static field is supplementary to the scene's dynamic shadow and probe.
 */
import {fileURLToPath} from 'node:url';
import {writeFile} from 'node:fs/promises';
import * as T from 'three';
import {MeshBVH,SAH} from 'three-mesh-bvh';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {construct,forms,levels} from '../../src/civic/models.js';
import {assemble} from '../../src/cycles/assembly.js';

const out=fileURLToPath(new URL('../../public/civic/indirect.bin',import.meta.url));
const rays=level=>[56,26,14][level];
const localRadius=.331;

function bake(name,level,geometry){
  const extra=name==='stand'||name==='load'?assemble('courier',level).geometry:
    name==='valve'?construct('fountain',level).geometry:null;
  const scene=extra?mergeGeometries([geometry,extra]):geometry;
  const tree=new MeshBVH(scene,{indirect:true,strategy:SAH,maxLeafSize:8,verbose:false});
  const {position,normal}=geometry.attributes;
  const bytes=new Uint8Array(position.count);
  const ray=new T.Ray(),v=new T.Vector3(),u=new T.Vector3(),n=new T.Vector3();
  const count=rays(level),hemisphere=[];
  for(let i=0;i<count;i++){
    const sq=(i+.5)/count,r=Math.sqrt(sq),a=i*Math.PI*(3-Math.sqrt(5));
    hemisphere.push([Math.cos(a)*r,Math.sin(a)*r,Math.sqrt(1-sq)]);
  }
  for(let i=0;i<position.count;i++){
    n.fromBufferAttribute(normal,i).normalize();
    u.set(0,0,1);
    if(Math.abs(n.z)>.887)u.set(0,1,0);
    u.addScaledVector(n,-n.dot(u)).normalize();
    v.crossVectors(n,u);
    ray.origin.fromBufferAttribute(position,i).addScaledVector(n,.00053);
    let sum=0;
    for(const [x,y,z] of hemisphere){
      ray.direction.copy(u).multiplyScalar(x).addScaledVector(v,y).addScaledVector(n,z);
      const ground=ray.direction.y<-.0001?Math.max(0,-ray.origin.y/ray.direction.y):localRadius;
      const end=Math.min(ground,localRadius);
      const hit=tree.raycastFirst(ray,T.DoubleSide,.00024,end);
      const d=hit?hit.distance:end;
      sum+=(1-d/localRadius)**2/(1+7*d);
    }
    bytes[i]=Math.round(255*(1-.69*sum/count));
  }
  return bytes;
}
const index=[],buffers=[];
for(const name of Object.keys(forms))for(const level of levels(name)){
  const t=performance.now();
  const {geometry}=construct(name,level);
  const data=bake(name,level,geometry);
  index.push([name+level,data.length]);
  buffers.push(data);
  const mean=data.reduce((a,x)=>a+x,0)/(data.length*255);
  console.log((name+level).padEnd(11),geometry.index.count/3,'tris',data.length,'bytes',
    mean.toFixed(3),'average',Math.round(performance.now()-t),'ms');
}
const header=Buffer.from(JSON.stringify(index));
const size=Buffer.alloc(2);size.writeUInt16LE(header.length);
await writeFile(out,Buffer.concat([size,header,...buffers]));

