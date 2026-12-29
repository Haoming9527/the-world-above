// Deterministic hemisphere visibility and an approximate one-bounce colour
// weight on the static frame. Run from project root to regenerate the buffer.
import {mkdir,writeFile} from 'node:fs/promises';
import {gzipSync} from 'node:zlib';
import {MeshBVH} from 'three-mesh-bvh';
import * as T from 'three';
import {outlet} from '../../src/soundings/flight.js';
import {airframe} from '../../src/soundings/airframe.js';

const count=Number(process.env.SAMPLES||96),v=()=>new T.Vector3(),Y=v().set(0,1,0),X=v().set(1,0,0);
const root=new URL('../../public/soundings/',import.meta.url);
await mkdir(root,{recursive:true});
for(const level of [1,2]){
  const geometry=airframe(level);
  const {panel:tag,position:p,normal:n,finish}=geometry.attributes;
  const indices=geometry.index.array;
  const list=[];
  // No shadows from the fast blades. The vane and plates below the
  // winch travel as one unit. Use a nominal 6 m of deployed line.
  for(let i=0;i<p.count;i++){
    if(tag.getW(i)===3)p.setXYZ(i,p.getX(i)+outlet.x,p.getY(i)+outlet.y-6,p.getZ(i));
  }
  for(let i=0;i<indices.length;i+=3){
    if([0,3].includes(tag.getW(indices[i])))list.push(indices[i],indices[i+1],indices[i+2]);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',p);g.setIndex(list);
  const tree=new MeshBVH(g,{maxLeafSize:10});
  const values=new Uint8Array(p.count);
  const ray=new T.Ray(),N=v(),U=v(),W=v(),seen=new Map();
  const directions=[];
  for(let i=0;i<count;i++){
    const h=(i+.5)/count,a=2.39996323*i;
    directions.push([Math.cos(a)*Math.sqrt(h),Math.sin(a)*Math.sqrt(h),Math.sqrt(1-h)]);
  }
  let rays=0;
  for(let i=0;i<p.count;i++){
    const drive=tag.getW(i);
    if(drive===2||Math.abs(drive)===1){values[i]=187;continue}
    N.fromBufferAttribute(n,i);
    if(N.lengthSq()<.5){values[i]=200;continue}
    U.crossVectors(N,Math.abs(N.y)>.94?X:Y).normalize();
    W.crossVectors(N,U);
    ray.origin.fromBufferAttribute(p,i).addScaledVector(N,.00075);
    const key=ray.origin.toArray().concat(N.toArray()).map(x=>Math.round(x*25000)).join(',');
    if(seen.has(key)){values[i]=seen.get(key);continue}
    let blocked=0,total=0;
    for(const [x,y,z] of directions){
      ray.direction.copy(N).multiplyScalar(z).addScaledVector(U,x).addScaledVector(W,y);
      const hit=tree.raycastFirst(ray,T.DoubleSide,.00015,8);
      rays++;
      const weight=1+ray.direction.y*.62;
      total+=weight;
      if(!hit)continue;
      const k=hit.face.a;
      const grey=(finish.getX(k)+finish.getY(k)*2+finish.getZ(k))*.25;
      const returnLight=.15+.51*grey;
      const taper=Math.max(0,1-hit.distance/8);
      blocked+=weight*(1-returnLight)*taper*taper;
    }
    const value=Math.round((1-blocked/total)*63)*4;
    values[i]=value;seen.set(key,value);
  }
  const bytes=gzipSync(values,{level:9});
  const report={level,vertices:values.length,unique:seen.size,rays,bytes:bytes.length};
  console.log(report);
  await writeFile(new URL('irradiance'+level+'.bin',root),bytes);
}
