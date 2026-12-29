// Incident radiance scattered from the west gauze to the two sides of each
// moving blade at rest. Four channels preserve the contribution of the two
// parts of the opening when the visitor gathers the sheers.
import {BufferGeometry,BufferAttribute,Vector3,Ray,DoubleSide} from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';

export function aperture(mesh,cache){
  const {attributes:v,index,size,leafStart:start}=mesh;
  const data=new Uint8Array(size*8);
  const pt=new Float32Array(size*3);
  for(let i=0;i<size;i++)pt.set(v.subarray(i*14,i*14+3),i*3);
  const geom=new BufferGeometry();
  geom.setAttribute('position',new BufferAttribute(pt,3));
  geom.setIndex(new BufferAttribute(index.slice(),1));
  const tree=new MeshBVH(geom);
  const quad=new Vector3(),normal=new Vector3(),ray=new Ray();
  const sun=new Vector3(1700,1940-55.6,-10240).normalize();
  const n=222;
  const width=2.563,height=2.66;
  const weight=width*height/(n*Math.PI);
  const pattern=Array.from({length:n},(_,i)=>{
    const a=-3.933+width*((i*.61803398875+.5)%1);
    const b=.056+height*(i+.5)/n;
    return [new Vector3(a+2.824,b,-3.408+2.775),a< -2.94?0:2];
  });
  const bytes=Uint8Array.from(readFileSync(join(cache,'fronds.veins'))).buffer;
  const uv=new Float32Array(bytes);
  const terms=new Float32Array(4);
  const byte=x=>Math.round(255*Math.min(1,Math.max(0,x)));
  let peak=0;
  for(let i=start;i<size;i++){
    const k=i*14;
    ray.origin.fromArray(pt,i*3);
    normal.fromArray(v,k+3);
    terms.fill(0);
    for(const [point,zone] of pattern){
      quad.subVectors(point,ray.origin);
      const range=quad.length();
      const d=ray.direction.copy(quad).multiplyScalar(1/range);
      const cosine=d.dot(normal),mu=Math.max(0,d.dot(sun));
      // Fit to the angular radiance of the solar component in fabric.js.
      // The rest of the sky and the room already enter through the probes.
      const radiance=.00725+.0332*mu*mu+.0582*mu**8;
      let area=-d.z*Math.abs(cosine)*radiance*weight/(range*range);
      if(area<1e-8)continue;
      const hit=tree.raycastFirst(ray,DoubleSide,.00065,range);
      if(hit){
        if(hit.face.a<start||v[hit.face.a*14+11]<.2)continue;
        if(tree.raycastFirst(ray,DoubleSide,hit.distance+.00075,range))continue;
        area*=.066;
      }
      terms[zone+(cosine>0?0:1)]+=area;
    }
    for(let j=0;j<4;j++){
      data[i*8+j]=byte(terms[j]*20);
      peak=Math.max(peak,terms[j]);
    }
    const p=4*(i-start);
    data[i*8+4]=byte(.5+.5*uv[p]);
    data[i*8+5]=byte(uv[p+1]);
    data[i*8+6]=byte(128/255+5*uv[p+2]);
    data[i*8+7]=byte(2*uv[p+3]);
  }
  geom.dispose();
  if(peak>.0505)throw Error('Drape transport exceeded range '+peak);
  return data;
}
