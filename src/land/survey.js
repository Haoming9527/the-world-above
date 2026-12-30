import {assetBlob,assetBytes,assetJSON} from '../base/transfer.js';
import {serviceCut} from '../ways/grading.js';
import {assetGzip} from '../base/unpack.js';
import * as T from 'three';
import {restoreSoil} from '../quarter/earth.js';
import {applyBanks} from '../riparian/grade.js';
import {C,L,clamp,mix,smooth} from '../base/space.js';

// Keep the numerical elevation data out of all colour transforms.
export async function raster(url){
  const bitmap=await createImageBitmap(await assetBlob(url),{colorSpaceConversion:'none'});
  const canvas=document.createElement('canvas'),w=canvas.width=bitmap.width,h=canvas.height=bitmap.height;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(bitmap,0,0);bitmap.close();
  const data=ctx.getImageData(0,0,w,h).data;
  canvas.width=canvas.height=0;
  return {data,w,h};
}
export function sample(data,width,x,z){
  const x0=Math.min(x|0,width-2),z0=Math.min(z|0,width-2);
  const i=x0+z0*width,j=i+width;
  const a=data[i]+(data[i+1]-data[i])*(x-x0);
  const b=data[j]+(data[j+1]-data[j])*(x-x0);
  return a+(b-a)*(z-z0);
}
const coastSize=2049,portSize=1537;
function reliefMap(side,channels=1){
  const raw=new Uint16Array(side*side*channels);
  const map=new T.DataTexture(raw,side,side,channels===2?T.RGFormat:T.RedFormat);
  map.type=T.HalfFloatType;
  map.name='Valley and harbour · elevation above datum';
  map.magFilter=map.minFilter=T.LinearFilter;
  map.needsUpdate=true;
  return map;
}
export async function elevation(url,shared,channel=0){
  const bytes=await assetGzip('/geography/'+url+'.bin');
  if(bytes.length<8)throw Error('Incomplete survey '+url);
  const head=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const w=head.getUint32(4,true),h=w,n=w*w;
  if(head.getUint32(0)!==0x44454d31||w<2||8+n*2!==bytes.length)throw Error('Invalid survey '+url);
  const low=bytes.subarray(8,8+n),high=bytes.subarray(8+n);
  const prev=new Int32Array(w).fill(128);
  const map=shared??reliefMap(w);
  const pixelStride=map.format===T.RGFormat?2:1;
  const stride=map.image.width*pixelStride,values=new Float32Array(w*h);
  if(w>map.image.width||h>map.image.height||channel>=pixelStride)throw Error('Incompatible survey '+url);
  // This view starts at this survey's own channel. All offsets are in half floats.
  const half=map.image.data.subarray(channel);
  const convert=new Uint16Array(65536);
  for(let i=0;i<convert.length;i++)convert[i]=T.DataUtils.toHalfFloat((i-128)*.1);
  // Restore the stored integer decimetres from mixed differences before
  // either floating-point conversion. Keep a single active row.
  for(let z=0,i=0;z<h;z++){
    let row=0;
    const offset=z*stride;
    for(let x=0;x<w;x++,i++){
      const code=low[i]|(high[i]<<8);
      row+=(code>>>1)^-(code&1);
      const a=prev[x]+=row;
      values[i]=(a-128)*.1;
      half[offset+x*pixelStride]=convert[a];
    }
    if(w<map.image.width)half[offset+w*pixelStride]=half[offset+(w-1)*pixelStride];
  }
  if(h<map.image.height)for(let x=0;x<=w;x++)
    half[h*stride+x*pixelStride]=half[(h-1)*stride+x*pixelStride];
  return {map,values,n:w-1,w,half,stride,pixelStride};
}
export async function surveys(depot){
  const numbers=async id=>{
    const m=await depot.loader.loadAsync('/geography/'+id+'.webp');
    m.flipY=false;
    // Solar occlusion explicitly samples level zero at native angular precision.
    if(depot.compact&&id==='horizon'){m.generateMipmaps=false;m.minFilter=T.LinearFilter;}
    m.name='Survey · '+id;
    return m;
  };
  // A single RG16F surface keeps both surveys at their native texel spacing.
  // R is the valley, G the quay. No vertex texture-array layer selection:
  // reading valley heights at quay coordinates lifted the streets into the air.
  const map=reliefMap(coastSize,2);
  const [land,quay,cover,horizon,river,homes]=await Promise.all([
    elevation('ground',map),elevation('quay',map,1),numbers('cover'),numbers('horizon'),
    assetJSON('/geography/river.json'),
    assetBytes('/geography/homes.bin').then(b=>new DataView(b))
  ]);
  if(land.w!==coastSize||quay.w!==portSize)throw Error('Wrong elevation raster size');
  applyBanks({quay});
  serviceCut(land);
  restoreSoil(quay);

  function height(x,z){
    const u=Math.max(Math.abs(x),Math.abs(z));
    let fine=0;
    if(u<768){
      fine=sample(quay.values,quay.w,x+768,z+768);
      if(u<=672)return fine;
    }
    let a=x/C+.5;a-=Math.floor(a);
    const h=sample(land.values,land.w,a*land.n,clamp(z/L+.5,0,1)*land.n);
    return u<768?mix(fine,h,smooth(672,768,u)):h;
  }
  function home(i){
    const j=8*i;
    return {
      id:i,x:homes.getInt16(j,true)*.5,z:homes.getInt16(j+2,true)*.5,
      w:homes.getUint8(j+4),d:homes.getUint8(j+5),
      yaw:-homes.getUint8(j+6)*Math.PI/256,kind:homes.getUint8(j+7)
    };
  }
  return {land,quay,cover,horizon,river,homes,home,homeCount:homes.byteLength/8,height};
}

export const relief=/*glsl*/`
uniform highp sampler2D uDEM;

const vec2 scaleSurvey=vec2(16084.95438638,20480.);
vec2 projectSurvey(vec2 sz){return vec2(fract(sz.x/scaleSurvey.x+.5),clamp(sz.y/scaleSurvey.y+.5,0.,1.));}
float highPoint(vec2 sz){
  float a=max(abs(sz.x),abs(sz.y));
  float fine=0.;
  if(a<768.){
    fine=textureLod(uDEM,(sz+768.5)/2049.,0.).g;
    if(a<=672.)return fine;
  }
  float coarse=textureLod(uDEM,(projectSurvey(sz)*2048.+.5)/2049.,0.).r;
  return mix(fine,coarse,smoothstep(672.,768.,a));
}
vec3 conform(vec2 sz,float h){
  float a=sz.x/2560.;
  vec2 p=vec2(sin(a),-cos(a));
  return vec3(vec2(0.,2560.)+p*(2560.-h),sz.y);
}
`;


