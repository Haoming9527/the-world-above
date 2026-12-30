import {reach} from './boundary.js';

// 24-bit integers remain exact in float texels on every WebGL 2 target.
// Attach the bank to the parcel allocation once, before its GPU upload.
const {width,height,step,u,v}=reach;
const count=width*height;
export function attachBasin(atlas,source){
  const head=new DataView(source.buffer,source.byteOffset,source.byteLength);
  atlas.pump=source.slice(8+6*count);
  if(source.byteLength<8+6*count||head.getUint32(0)!==0x42524931||
     head.getUint16(4,true)!==width||head.getUint16(6,true)!==height)
    throw Error('Incompatible north bank light field');
  return {memory:atlas.memory+3+count*2,pack(data,base){
    atlas.pack(data,base);
    const start=(base+atlas.memory+3)&~3;
    for(let y=0;y<height;++y){
      let r=0,g=0,b=0,a=0,d=0,t=0;
      for(let i=y*width;i<(y+1)*width;++i){
        r=(r+source[8+i])&255;g=(g+source[8+i+count])&255;
        b=(b+source[8+i+2*count])&255;a=(a+source[8+i+3*count])&255;
        d=(d+source[8+i+4*count])&255;t=(t+source[8+i+5*count])&255;
        data[start+2*i]=r+(g<<8)+(b<<16);
        data[start+2*i+1]=a+(d<<8)+(t<<16);
      }
    }
    atlas.basin.value=start/4;
  }};
}

// The chart spans the Express on the diagonal. Decode *radiance*
// before interpolating. Primary collector visibility, cloud cover,
// evening lamps and street highlights stay in their original passes.
export const basin=/*glsl*/`
uniform highp int uBasin;
void strandRecord(int id,float weight,inout vec3 moments,inout vec4 solar){
  vec4 pair=parcelAt(uBasin+(id>>1));
  ivec2 q=ivec2((id&1)==0?pair.xy:pair.zw);
  vec3 energy=vec3(q.x&255,(q.x>>8)&255,q.x>>16)*(1./255.);
  vec2 high=vec2(q.y&255,(q.y>>8)&255)*(1./255.);
  vec2 tint=vec2(q.y>>20,(q.y>>16)&15);
  moments+=weight*vec3(energy.r*energy.r,tint);
  solar+=weight*vec4(energy.gb*energy.gb,high*high);
}
void strandLookup(vec2 p,float weight,inout vec3 moments,inout vec4 solar){
  vec2 sub=fract(p);
  ivec2 k=ivec2(p);
  int i=k.x+k.y*${width};
  strandRecord(i,weight*(1.-sub.x)*(1.-sub.y),moments,solar);
  strandRecord(i+1,weight*sub.x*(1.-sub.y),moments,solar);
  strandRecord(i+${width},weight*(1.-sub.x)*sub.y,moments,solar);
  strandRecord(i+${width+1},weight*sub.x*sub.y,moments,solar);
}
float bankRadiance(vec2 p,vec2 dx,vec2 dy,float dist,float day,inout vec3 ambient){
  if(uBasin==0||dist>1150.)return 0.;
  const mat2 cut=mat2(1.,-1.,1.,1.)*${Math.SQRT1_2/step};
  vec2 uv=cut*(p-vec2(289.,-417.))-vec2(${u}.,${v}.)*${1/step};
  vec2 bounds=min(uv,vec2(${width-1}.,${height-1}.)-uv);
  float margin=min(bounds.x,bounds.y);
  if(margin<=7.)return 0.;
  float amount=smoothstep(7.,39.,margin)*(1.-smoothstep(810.,1150.,dist));
  vec3 moments=vec3(.0);
  vec4 sun=vec4(.0);
  vec2 axis=cut*(dot(dx,dx)>dot(dy,dy)?dx:dy);
  float extent=length(axis);
  if(extent<1.54)strandLookup(uv,1.,moments,sun);
  else {
    vec2 halfStep=axis*min(.268,5./extent)*smoothstep(1.54,2.78,extent);
    strandLookup(uv-halfStep,.5,moments,sun);
    strandLookup(uv+halfStep,.5,moments,sun);
  }
  vec3 dye=1.+(vec3(moments.y,8.,moments.z)-8.)/24.;
  dye/=dot(dye,vec3(.28,.592,.128));
  float a=smoothstep(6.3,7.93,uHour),b=smoothstep(7.93,11.8,uHour),c=smoothstep(12.4,17.7,uHour);
  float reflection=dot(sun,vec4(.125,.168,.134,.159)*vec4(1.-a,a-b,b-c,c));
  vec3 fill=1.07*moments.x*uSkylight*mix(vec3(1.),dye,.432)+day*reflection*uFlux*dye;
  ambient=mix(ambient,fill,amount);
  return amount;
}
`;
