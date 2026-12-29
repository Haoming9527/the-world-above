import * as T from 'three';
import { gunzipSync } from 'three/addons/libs/fflate.module.js';
import { L, clamp, rng } from '../base/space.js';

const N=128, frames=48;
export const span=3072;

export function unpackWaves(source){
  const slice=N*N*frames;
  if(source.length!==slice*3) throw Error('Unexpected spectral field size');
  const pixels=new Uint8Array(slice*4);
  for(let c=0;c<3;c++) {
    for(let row=0;row<slice;row+=N) {
      let x=0;
      for(let j=0;j<N;j++) {
        x+=source[c*slice+row+j];
        pixels[(row+j)*4+c]=x;
      }
    }
  }
  // Negative divergence of the wave slopes estimates local convergence
  // of transmitted rays. Wrap the central differences at each tile edge.
  for(let i=0;i<slice;i++){
    const x=i&(N-1),z=(i/N)&(N-1);
    const ax=(i+(x===0?N-1:-1))*4;
    const bx=(i+(x===N-1?1-N:1))*4;
    const az=(i+(z===0?N*(N-1):-N))*4+1;
    const bz=(i+(z===N-1?N*(1-N):N))*4+1;
    pixels[4*i+3]=clamp(128+pixels[ax]-pixels[bx]+pixels[az]-pixels[bz],0,255);
  }
  return pixels;
}

async function fieldBytes(name){
  const response=await fetch('/river/'+name+'.bin');
  if(!response.ok) throw Error('Missing canal spectrum');
  let field;
  if(response.body && typeof DecompressionStream!=='undefined'){
    const stream=response.body.pipeThrough(new DecompressionStream('gzip'));
    field=new Uint8Array(await new Response(stream).arrayBuffer());
  }else field=gunzipSync(new Uint8Array(await response.arrayBuffer()));
  return field;
}
export async function wakeField(){
  const data=await fieldBytes('wakes');
  if(data.byteLength!==224*193*8)throw Error('Unexpected wake table size');
  const map=new T.DataTexture(new Uint16Array(data.buffer,data.byteOffset,data.byteLength/2),193,224,T.RGBAFormat,T.HalfFloatType);
  map.name='Canal · finite-depth dispersion branches';
  map.minFilter=map.magFilter=T.LinearFilter;
  map.needsUpdate=true;
  return map;
}
export async function waves(){
  const field=await fieldBytes('waves');
  const map=new T.Data3DTexture(unpackWaves(field),N,N,frames);
  map.name='Canal · directional gravity waves';
  map.format=T.RGBAFormat;map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;
  map.wrapS=map.wrapT=map.wrapR=T.RepeatWrapping;
  map.generateMipmaps=true;map.needsUpdate=true;
  return map;
}

// Nearest point in unwrapped metres. The cells hold direction, signed
// distance inside the channel and half-width at this cross section.
export function current(route){
  const cell=8,w=span/cell,h=L/cell;
  const dist=new Float32Array(w*h).fill(Infinity);
  const pixels=new Uint8Array(4*w*h);
  const tangent=route.map((_,i)=>{
    const a=route[Math.max(0,i-3)],b=route[Math.min(route.length-1,i+3)];
    const x=b[0]-a[0],z=b[1]-a[1];
    const d=Math.hypot(x,z)||1;
    return [x/d,z/d];
  });
  for(let i=1;i<route.length;i++){
    const [x0,z0,r0]=route[i-1], [x1,z1,r1]=route[i];
    const dx=x1-x0,dz=z1-z0;
    const k=1/Math.max(.001,dx*dx+dz*dz);
    const reach=Math.max(r0,r1)+36;
    const xMin=Math.max(0,Math.floor((Math.min(x0,x1)-reach)/cell+w*.5));
    const zMin=Math.max(0,Math.floor((Math.min(z0,z1)-reach)/cell+h*.5));
    const xMax=Math.min(w,Math.ceil((Math.max(x0,x1)+reach)/cell+w*.5));
    const zMax=Math.min(h,Math.ceil((Math.max(z0,z1)+reach)/cell+h*.5));
    const [tx,tz]=tangent[i-1], [ux,uz]=tangent[i];
    for(let j=zMin;j<zMax;j++)for(let l=xMin;l<xMax;l++){
      const x=(l+.5-w*.5)*cell-x0,z=(j+.5-h*.5)*cell-z0;
      const a=Math.min(1,Math.max(0,(x*dx+z*dz)*k));
      const rx=x-a*dx,rz=z-a*dz,d2=rx*rx+rz*rz;
      const id=j*w+l;
      if(dist[id]<=d2)continue;
      dist[id]=d2;
      const radius=r0+a*(r1-r0);
      pixels[4*id]=Math.round(127.5+127.5*(tx+a*(ux-tx)));
      pixels[4*id+1]=Math.round(127.5+127.5*(tz+a*(uz-tz)));
      pixels[4*id+2]=clamp(Math.round(64+1.5*(radius-Math.sqrt(d2))),0,255);
      pixels[4*id+3]=Math.round(2*radius);
    }
  }
  const map=new T.DataTexture(pixels,w,h);
  map.name='Canal · current and bank distances';
  map.minFilter=map.magFilter=T.LinearFilter;map.needsUpdate=true;
  return map;
}

export function turbulence(){
  const n=256, pixels=new Uint8Array(n*n*4);
  const uniform=rng(432216);
  for(let i=0;i<pixels.length;i++)pixels[i]=uniform(0,256);
  const map=new T.DataTexture(pixels,n,n);
  map.name='Canal · mixed air and water';
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;
  map.generateMipmaps=true;map.needsUpdate=true;
  return map;
}
