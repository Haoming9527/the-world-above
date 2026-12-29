/** Regenerate contact attenuation for the stationary bicycle assemblies. */
import * as T from 'three';
import { MeshBVH, SAH } from 'three-mesh-bvh';
import { fileURLToPath } from 'node:url';
import { writeFile } from 'node:fs/promises';
import { assemble,DESIGNS } from '../../src/cycles/assembly.js';

const out=process.argv[2]||fileURLToPath(new URL('../../public/cycles/indirect.bin',import.meta.url));
const maxDistance=.238;
const phase=Math.PI*(3-Math.sqrt(5));

function occlusion(geometry,count) {
  const tree=new MeshBVH(geometry,{indirect:true,strategy:SAH,maxLeafSize:8,verbose:false});
  const {position,normal}=geometry.attributes;
  const result=new Uint8Array(position.count);
  const ray=new T.Ray(), n=new T.Vector3(), t=new T.Vector3(), b=new T.Vector3();
  // Equal-count discs projected onto the hemisphere give cosine-weighted rays.
  const hemi=[];
  for(let j=0;j<count;j++){
    const s=(j+.5)/count, angle=phase*j;
    hemi.push([Math.sqrt(s)*Math.cos(angle),Math.sqrt(s)*Math.sin(angle),Math.sqrt(1-s)]);
  }
  for(let i=0;i<position.count;i++){
    n.fromBufferAttribute(normal,i).normalize();
    t.set(0,0,1);
    if(Math.abs(n.z)>.86)t.set(0,1,0);
    t.addScaledVector(n,-n.dot(t)).normalize();
    b.crossVectors(n,t);
    ray.origin.fromBufferAttribute(position,i).addScaledVector(n,.00043);
    let sum=0;
    for(const [x,y,z] of hemi) {
      ray.direction.copy(t).multiplyScalar(x).addScaledVector(b,y).addScaledVector(n,z);
      const ground = ray.direction.y<-.001 ? Math.max(0,-ray.origin.y/ray.direction.y):maxDistance;
      const latest = Math.min(ground,maxDistance);
      const hit=tree.raycastFirst(ray,T.DoubleSide,.00026,latest);
      const d=hit ? hit.distance:latest;
      sum+=Math.pow(1.-d/maxDistance,2)/(1.+d*11.);
    }
    // Leave room for ambient bounce and the view-dependent contact pass.
    result[i]=Math.round(255*(1-.69*sum/count));
  }
  return result;
}

const header = Buffer.alloc(4+DESIGNS.length*12);
header.write('CAO1');
const blocks=[header];
for(const design of DESIGNS) for(const level of [0,1,2]) {
  const t=performance.now();
  const {geometry}=assemble(design,level);
  const shade=occlusion(geometry,[32,20,12][level]);
  header.writeUInt32LE(shade.length,blocks.length*4);
  let sum=0;
  for(const v of shade)sum+=v;
  console.log(design,level,shade.length,'values', (sum/(shade.length*255)).toFixed(3),'average',
              Math.round(performance.now()-t),'ms');
  blocks.push(Buffer.from(shade));
}
await writeFile(out,Buffer.concat(blocks));
