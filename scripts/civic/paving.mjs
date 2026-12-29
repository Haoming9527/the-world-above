/**
 * Directional visibility at the floor. Project the exact indexed surfaces
 * along a cosine-weighted hemisphere, keeping the closest blocker per
 * pixel. Independent BVH rays check the parallel rasterizer at sample sites.
 */
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {MeshBVH} from 'three-mesh-bvh';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {existsSync} from 'node:fs';
import assert from 'node:assert/strict';
import {construct} from '../../src/civic/models.js';
import {assemble} from '../../src/cycles/assembly.js';
import {columns,rows,footprints} from '../../src/civic/contact.js';

const N=192,count=144,reach=.803;
const image=new Uint8Array(N*N*columns*rows);
const nearest=new Float64Array(N*N);

function geometryFor(name){
  if(name==='charger')return assemble('dock',1).geometry;
  if(name==='bicycle'||name==='cycle'){
    const bike=assemble('courier',1).geometry;
    return name==='cycle'?bike:mergeGeometries([bike,construct('stand',1).geometry]);
  }
  return construct(name,1).geometry;
}
function raster(projected,ix){
  for(let i=0;i<ix.length;i+=3){
    const a=ix[i]*3,b=ix[i+1]*3,c=ix[i+2]*3;
    const az=projected[a+2],bz=projected[b+2],cz=projected[c+2];
    if(Math.min(az,bz,cz)>reach)continue;
    const ax=projected[a],ay=projected[a+1];
    const bx=projected[b],by=projected[b+1],cx=projected[c],cy=projected[c+1];
    const x0=Math.max(0,Math.ceil(Math.min(ax,bx,cx)));
    const x1=Math.min(N-1,Math.floor(Math.max(ax,bx,cx)));
    const y0=Math.max(0,Math.ceil(Math.min(ay,by,cy)));
    const y1=Math.min(N-1,Math.floor(Math.max(ay,by,cy)));
    if(x0>x1||y0>y1)continue;
    const ux=bx-ax,uy=by-ay,vx=cx-ax,vy=cy-ay,det=ux*vy-uy*vx;
    if(Math.abs(det)<1e-10)continue;
    const inv=1/det;
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
      const u=((x-ax)*vy-(y-ay)*vx)*inv;
      const v=((y-ay)*ux-(x-ax)*uy)*inv;
      if(u<0||v<0||u+v>1)continue;
      const d=az+u*(bz-az)+v*(cz-az),j=y*N+x;
      if(d>.00012&&d<nearest[j])nearest[j]=d;
    }
  }
}
function shade(name,index){
  const [w,d,z]=footprints[name],g=geometryFor(name);
  const values=new Float64Array(N*N),p=g.attributes.position.array;
  const proj=new Float64Array(p.length);
  const bvh=new MeshBVH(g,{indirect:true,verbose:false});
  const ray=new T.Ray();
  let longest=0;
  for(let i=0;i<count;i++){
    const r=(i+.5)/count,phi=Math.PI*(3-Math.sqrt(5))*i;
    const x=Math.sqrt(r)*Math.cos(phi),y=Math.sqrt(1-r),a=Math.sqrt(r)*Math.sin(phi);
    nearest.fill(reach);
    for(let k=0;k<p.length;k+=3){
      const t=p[k+1]/y;
      proj[k]=(p[k]-t*x)*N/w+(N-1)*.5;
      proj[k+1]=(p[k+2]-t*a-z)*N/d+(N-1)*.5;
      proj[k+2]=t;
    }
    raster(proj,g.index.array);
    ray.direction.set(x,y,a);
    for(let k=0;k<12;k++){
      const px=(83*i+41*k+13)%N,py=(131*i+211*k+57)%N;
      ray.origin.set(((px+.5)/N-.5)*w,0,((py+.5)/N-.5)*d+z);
      const hit=bvh.raycastFirst(ray,T.DoubleSide,.00012,reach);
      longest=Math.max(longest,Math.abs((hit?.distance??reach)-nearest[py*N+px]));
    }
    for(let k=0;k<N*N;k++){
      const v=nearest[k];
      values[k]+=(1-v/reach)**1.38/(1+(v/.26)**1.48);
    }
  }
  assert.ok(longest<.0002,name+' floor visibility diverged from reference rays by '+longest+' m');
  const x0=index%columns*N,y0=Math.floor(index/columns)*N;
  let max=0;
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    const f=T.MathUtils.smoothstep(Math.min(y,x,N-1-y,N-1-x),3,17);
    const v=Math.round(values[y*N+x]*255*f/count);
    image[(y+y0)*columns*N+x+x0]=v;max=Math.max(max,v);
  }
  console.log(name,max,(longest*1000).toFixed(5),'mm max discrepancy');
}
Object.keys(footprints).forEach(shade);
const venv=fileURLToPath(new URL('../../../.venv/bin/python',import.meta.url));
const python=process.env.PYTHON||(existsSync(venv)?venv:'python3');
const out=fileURLToPath(new URL('../../public/civic/paving.webp',import.meta.url));
execFileSync(python,['-c',`
import sys
from PIL import Image
Image.frombytes('L',(${columns*N},${rows*N}),sys.stdin.buffer.read()).save(sys.argv[1],quality=92,method=6)
`,out],{input:image});

