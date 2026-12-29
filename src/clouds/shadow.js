import {DataTexture, LinearFilter, RGBAFormat, RepeatWrapping} from 'three';
import {R,L,TAU,smooth} from '../base/space.js';

export const driftRate = 0.00255;
export const axialSpeed = 4.65;
const levels = [850,920,990,1060];

// Accumulate vertical optical depths in four bands. Share a voxel between
// the two neighbouring bands to keep projected shadows continuous at dawn.
export function columnOpacity(field) {
  const {data,width,height,depth}=field.image;
  const n=width*height;
  const transfer=new Float32Array(256);
  const values=new Float32Array(4*n);
  for (let i=0;i<256;i++) {
    const sdf=2*i-336;
    // Approximate the expected droplet concentration over unresolved eddies.
    const f=Math.max(0,Math.min(1,(sdf+25)/86));
    transfer[i]=f*f*(3-2*f)*.048*(704/depth);
  }
  for (let k=0,i=0;k<depth;k++) {
    const heightMetres=640+(k+.5)*704/depth;
    const index=Math.max(0,Math.min(3,(heightMetres-levels[0])/(levels[1]-levels[0])));
    const lower=Math.min(2,Math.floor(index));
    const f=index-lower;
    for (let j=lower,end=4*n;j<end;j+=4) {
      const d=transfer[data[i++]];
      values[j]+=(1-f)*d;
      values[j+1]+=f*d;
    }
  }
  const optical=new Uint8Array(values.length);
  for (let j=0;j<values.length;j++) optical[j]=Math.round(255*(1-Math.exp(-values[j])));
  const map=new DataTexture(optical,width,height,RGBAFormat);
  map.name='Integrated cloud columns';
  map.minFilter=map.magFilter=LinearFilter;
  map.wrapS=map.wrapT=RepeatWrapping;
  map.needsUpdate=true;
  return map;
}

// Same wrapped, texel-centred bilinear reads as the GLSL sampler. A direct
// light used for a small room needs only one visibility query per frame.
function columnTap(image,band,ox,oy,oz,dx,dy,dz,t,seconds,slant) {
  if (t<=0 || t>=1) return 0;
  const {data,width,height}=image;
  const u=(.5+(Math.atan2(ox+dx*t,-oy-dy*t)-seconds*driftRate)/TAU)*width-.5;
  const v=(.5+(oz+dz*t-seconds*axialSpeed)/L)*height-.5;
  const x=Math.floor(u),y=Math.floor(v);
  const fx=u-x,fy=v-y;
  const i0=((x%width)+width)%width,i1=(i0+1)%width;
  const j0=((y%height)+height)%height,j1=(j0+1)%height;
  const a=data[(j0*width+i0)*4+band]*(1-fx)+data[(j0*width+i1)*4+band]*fx;
  const b=data[(j1*width+i0)*4+band]*(1-fx)+data[(j1*width+i1)*4+band]*fx;
  const opacity=(a*(1-fy)+b*fy)/255;
  return opacity*(1+(slant-1)*(1-opacity))*smooth(0,.04,Math.min(t,1-t));
}

export function directVisibility(map,position,aperture,seconds) {
  const ox=position.x,oy=position.y-R,oz=position.z;
  const dx=aperture.x-ox,dy=aperture.y-position.y,dz=aperture.z-oz;
  const k=1/Math.max(.0001,dx*dx+dy*dy);
  const centre=-(ox*dx+oy*dy)*k;
  const closest=Math.hypot(ox+dx*centre,oy+dy*centre);
  if (closest>=R-levels[0]+100) return 1;
  const pathScale=k*Math.max(.001,Math.hypot(dx,dy,dz));
  let visibility=1;
  for (let band=0;band<levels.length;band++) {
    const radius=R-levels[band];
    if (closest>=radius+100) break;
    const offset=Math.sqrt(Math.max(0,radius*radius-closest*closest)*k);
    const slant=1/Math.sqrt(Math.min(1,Math.max(.25,offset/(radius*pathScale))));
    const front=columnTap(map.image,band,ox,oy,oz,dx,dy,dz,centre-offset,seconds,slant);
    const back=columnTap(map.image,band,ox,oy,oz,dx,dy,dz,centre+offset,seconds,slant);
    const opacity=front+(1-front)*back*smooth(0,.05,offset);
    visibility*=1-opacity*(1-smooth(0,100,closest-radius));
  }
  return .16+.84*visibility;
}

export const cloudShadowGLSL=/*glsl*/`
  uniform sampler2D cloudColumns;
  vec2 cloudUV(vec3 p) {
    return vec2(atan(p.x,-p.y)*.159154943,p.z/${L.toFixed(1)})+.5;
  }
  vec4 cloudOcclusion(vec3 p, vec3 d, vec4 t, vec2 shift, vec4 slant) {
    vec4 alpha=vec4(
      textureLod(cloudColumns,cloudUV(p+d*t.x)-shift,0.).r,
      textureLod(cloudColumns,cloudUV(p+d*t.y)-shift,0.).g,
      textureLod(cloudColumns,cloudUV(p+d*t.z)-shift,0.).b,
      textureLod(cloudColumns,cloudUV(p+d*t.w)-shift,0.).a
    );
    // Blend between one and two column depths for oblique paths.
    alpha*=1.+(slant-1.)*(1.-alpha);
    return alpha*smoothstep(vec4(0.),vec4(.04),min(t,1.-t));
  }
  float cloudVisibility(vec3 worldPosition, vec3 aperture, float elapsedSeconds) {
    vec3 p=worldPosition-vec3(0.,${R.toFixed(1)},0.);
    vec3 d=aperture-worldPosition;
    const vec4 radii=vec4(${levels.map(h=>(R-h).toFixed(1)).join(',')});
    float k=1./max(.0001,dot(d.xy,d.xy));
    float centre=-dot(p.xy,d.xy)*k;
    float closest=length(p.xy+d.xy*centre);
    if (closest>=radii.x+100.) return 1.;
    vec4 offset=sqrt(max(vec4(0.),radii*radii-closest*closest)*k);
    if (centre+offset.x<=0. || centre-offset.x>=1.) return 1.;
    vec2 shift=elapsedSeconds*vec2(${driftRate}*.159154943,${axialSpeed}/${L.toFixed(1)});
    vec4 slant=inversesqrt(clamp(offset/(radii*k*max(.001,length(d))),.25,1.));
    vec4 op=cloudOcclusion(p,d,centre-offset,shift,slant);
    if (centre+offset.w<1.) {
      vec4 back=cloudOcclusion(p,d,centre+offset,shift,slant);
      op+=(1.-op)*back*smoothstep(vec4(0.),vec4(.05),offset);
    }
    vec4 trans=1.-op*(1.-smoothstep(vec4(0.),vec4(100.),closest-radii));
    return .16+.84*trans.x*trans.y*trans.z*trans.w;
  }
`;
