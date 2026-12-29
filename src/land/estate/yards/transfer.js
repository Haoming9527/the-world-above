import * as T from 'three';
import {assemblies,addresses} from './irradiance.js';

// A negative finish parameter identifies one baked panel. The original
// foot offset survives in the fractional part. This keeps vertex and CPU
// stride identical across all the clips in the city.
export function numberPanels(item,lod,pages){
  if(lod!==2||item.kind!==8&&item.kind!==9)return pages;
  const [start,count]=assemblies[item.kind===8?0:item.code===0?1:2];
  const boxes=pages[1];
  if(boxes.length!==16*count)throw Error('Regenerate the pavilion irradiance atlas after a kit change');
  for(let k=0;k<count;k++)boxes[16*k+11]-=128+start+k;
  return pages;
}

export function loadTransfer(loader,uniforms){
  const key=new T.DataTexture(addresses,addresses.length/4,1,T.RGBAFormat,T.FloatType);
  key.name='Pavilion · face directory';key.needsUpdate=true;
  uniforms.aCourtKey.value=key;
  const tex=loader.load('/estate/pavilion.webp');
  tex.name='Pavilion · sky, reflected light and diffuser';
  tex.minFilter=tex.magFilter=T.LinearFilter;
  tex.generateMipmaps=false;tex.flipY=false;
  uniforms.aCourt.value=tex;
}

export const transfer=/*glsl*/`
uniform highp sampler2D aCourtKey;
uniform sampler2D aCourt;
vec3 placeAxes(vec3 q,int k){
  if(k==1)return q.xzy;
  if(k==2)return q.yxz;
  if(k==3)return q.yzx;
  if(k==4)return q.zxy;
  if(k==5)return q.zyx;
  return q;
}
vec3 skyFactors(int row,vec3 frame,vec3 dir){
  vec4 address=texelFetch(aCourtKey,ivec2(row,0),0);
  int packedDim=int(address.z),k=int(address.w);
  vec3 bins=vec3(packedDim&255,(packedDim>>8)&255,packedDim>>16);
  vec3 p=placeAxes(frame,k),n=placeAxes(dir,k);
  vec3 uv=clamp(p+.5,.0,1.)*bins;
  vec2 start=address.xy+1.;
  if(n.x+n.y+n.z<0.)start.x+=bins.x+bins.z+4.;
  vec2 at=uv.xy;
  if(abs(n.x)>.5){start.x+=bins.x+2.;at=uv.zy;}
  if(abs(n.y)>.5){start.y+=bins.y+2.;at=uv.xz;}
  vec3 terms=textureLod(aCourt,(start+at)/vec2(textureSize(aCourt,0)),.0).rgb;
  terms*=terms;
  terms.g*=.3125;
  terms.b=.228*terms.b/max(.047,1.-terms.b);
  return terms;
}
`;

