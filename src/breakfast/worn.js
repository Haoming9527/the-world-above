import {carded} from '../surfaces/carded.js';
import * as T from 'three';
import {assetGzip} from '../base/unpack.js';

export function knitGeometry(buffer){
 const v=new DataView(buffer);
 const count=v.getUint32(0,true),indices=v.getUint32(4,true);
 let a=8;
 const geometry=new T.BufferGeometry();
 function channel(dim,n,scale,bytes,read){
  const out=new Float32Array(n*dim);
  for(let j=0;j<dim;j++)for(let i=0;i<n;i++,a+=bytes)out[i*dim+j]=v[read](a,true)/scale;
  return out;
 }
 const p=channel(3,count,50000,2,'getInt16');
 for(let i=1;i<p.length;i+=3)p[i]+=.5;
 const n=channel(3,count,127,1,'getInt8');
 const uv=channel(2,count,32000,2,'getInt16');
 const color=channel(3,count,255,1,'getUint8');
 const c=new T.Color();
 for(let i=0;i<color.length;i+=3)c.fromArray(color,i).convertSRGBToLinear().toArray(color,i);
 const tri=channel(3,indices/3,1,2,'getUint16');
 geometry.setAttribute('position',new T.BufferAttribute(p,3));
 geometry.setAttribute('normal',new T.BufferAttribute(n,3));
 geometry.setAttribute('uv',new T.BufferAttribute(uv,2));
 geometry.setAttribute('color',new T.BufferAttribute(color,3));
 geometry.setIndex(new T.Uint16BufferAttribute(tri,1));
 geometry.normalizeNormals();
 return geometry;
}
export async function pullover(loader,compact=false){
 const root='/chaircast/';
 const get=(file,srgb=false)=>{
   const t=loader.load(root+file+'.webp');
   if(srgb)t.colorSpace=T.SRGBColorSpace;
   t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.setScalar(1/.096);t.anisotropy=compact?3:6;
   return t;
 };
 const m=new T.MeshStandardMaterial({name:'Lian’s boatneck',map:get('marled',true),normalMap:get('stitch'),
    normalScale:new T.Vector2(.76,.76),roughness:.91,vertexColors:true,side:T.DoubleSide,userData:{albedo:[.665963,.654602,.628943]}});
 carded(m,loader,compact,'knit',[.342,.464,.518],.71);
 const bytes=await assetGzip(root+'boatneck.bin');
 const cloth=new T.Mesh(knitGeometry(bytes.buffer),m);
 cloth.name='Tamarind · boatneck';cloth.castShadow=cloth.receiveShadow=true;
 // Densely folded wool and fine darning stitches need more offline paths.
 cloth.userData.lightSamples=8192;
 return cloth;
}
