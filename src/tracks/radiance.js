import { Data3DTexture, LinearFilter, RepeatWrapping } from 'three';
import { size,volume } from './probes.js';

export function probeField(){
  const probes=new Data3DTexture(Uint8Array.from(atob(volume),c=>c.charCodeAt(0)),...size);
  probes.name='Bore • reflected LED light';
  probes.magFilter=probes.minFilter=LinearFilter;
  probes.wrapR=RepeatWrapping;
  probes.needsUpdate=true;
  return probes;
}

export const boreLightGLSL=/*glsl*/`
// A periodic transport volume retains the constant and linear terms of
// cosine-integrated incoming light after all diffuse bounces. Filtering
// wraps along the train's path and clamps at the wall and the crown.
uniform highp sampler3D tBounce;
const vec3 led=vec3(.902,.961,1.);
vec3 wallBounce(vec3 p,vec3 n){
  vec3 uv=vec3((p.x/11.48+.5)*.9375+.03125,(p.y+.44)*(9./71.1)+.05,p.z/12.+1./48.);
  vec4 q=texture(tBounce,uv);
  float level=q.x*q.x*max(.16,1.+dot(q.yzw*4.-2.,n));
  return level*vec3(.962,.967,.938);
}
float diffuser(vec3 ray,vec3 n,float side){
  float rr=dot(ray,ray)+.004;
  vec3 direction=ray*inversesqrt(rr);
  float axis=.18+.82*sqrt(max(0.,1.-direction.y*direction.y));
  float housing=1.-.73*max(0.,-side*direction.x);
  return 1.86*max(.0,dot(n,direction))*axis*housing/rr;
}
// The overhead tray, fire main and handrail extend parallel to the track.
// Project the diffuser's actual half-widths onto those transverse planes.
float hardware(vec3 p,vec3 ray,float side,int kind){
  float clear=1.;
  #if TIER>0
    if(kind==6&&p.y>4.59){
      float t=(4.52-p.y)/ray.y;
      float slope=abs(ray.x/ray.y);
      float shade=abs(abs(p.x+t*ray.x)-4.55);
      float span=.192+.098*slope,edge=.024+t*(.063+.31*slope);
      clear*=smoothstep(span-edge,span+edge,shade);
    }
    if((kind==5||kind==6)&&p.x*side>5.54){
      float shadow=max(abs(ray.y)-.584,abs(ray.z)-.174);
      clear*=smoothstep(-.055,.165,shadow);
    }
    if(p.y<.409&&abs(p.x)<3.88){
      float t=(side*3.88-p.x)/ray.x;
      float y=p.y+t*ray.y,width=.012+.39*t;
      clear*=smoothstep(.42-width,.42+width,y);
    }
    if(p.x*side>3.81&&p.y<1.376&&(kind==5||kind==18)){
      float slope=abs(ray.x/ray.y);
      float t=(1.381-p.y)/ray.y;
      float shade=abs(abs(p.x+t*ray.x)-5.469);
      float span=.037*sqrt(1.+slope*slope),edge=.005+t*(.062+.31*slope);
      clear*=smoothstep(span-edge,span+edge,shade);
      if(p.y<.737){
        t=(.738-p.y)/ray.y;
        shade=abs(abs(p.x+t*ray.x)-5.562);
        span=.09*sqrt(1.+slope*slope);
        edge=.005+t*(.062+.31*slope);
        clear*=smoothstep(span-edge,span+edge,shade);
      }
    }
  #endif
  return clear;
}
vec3 boreLighting(vec3 p,vec3 n,int kind){
  vec3 light=wallBounce(p,n);
  for(int i=0;i<2;i++){
    float signX=i==0?-1.:1.;
    float along=mod((i==0?6.:0.)-p.z+6.,12.)-6.;
    vec3 ray=vec3(5.475*signX-p.x,2.275-p.y,along);
    vec3 end=vec3(0.,.26356,0.);
    float primary=diffuser(ray-end,n,signX)+diffuser(ray+end,n,signX);
    // Neighbouring bays are sufficiently distant for a single sample.
    float neighbours=diffuser(ray+vec3(0.,0.,12.),n,signX)+diffuser(ray-vec3(0.,0.,12.),n,signX);
    light+=led*(primary*hardware(p,ray,signX,kind)+2.*neighbours);
    vec3 foot=vec3(5.499*signX-p.x,1.287-p.y,along);
    float apron=dot(foot,foot)+.007;
    light+=led*.153*max(0.,dot(n,foot))*max(0.,foot.y)/(apron*apron);
  }
  #if TIER>0
    // Recessed, green emergency lights wash the pressure-door lintels.
    if(abs(p.x)>3.4){
      float side=sign(p.x);
      float d=mod((side>0.?66.:180.)-p.z+120.,240.)-120.;
      vec3 lamp=vec3(side*5.009-p.x,2.811-p.y,d);
      float r2=dot(lamp,lamp)+.087;
      float spill=max(0.,dot(lamp,n))*max(0.,lamp.y)/(r2*r2);
      light+=vec3(.063,.126,.108)*spill;
      float corner=max(abs(d)-.948,abs(p.y-1.598)-1.199);
      if(kind==5||kind==6)light*=mix(.48,1.,smoothstep(.0,.193,corner));
    }
  #endif
  return light;
}

vec3 tunnelMirror(vec3 p,vec3 n,float rough){
  vec3 result=vec3(.064,.071,.078);
  #if TIER>0
    vec3 eye=tObserver.xyz-p;
    // The track curves beneath both the observer and the reflected point.
    eye.x+=.5*tObserver.w*eye.z*eye.z;
    vec3 ray=reflect(-normalize(eye),n);
    float sideSq=dot(ray.xy,ray.xy)+.0001;
    float softness=rough*rough;
    for(int i=0;i<2;i++){
      vec2 delta=vec2(i==0?-5.47:5.47,2.275)-p.xy;
      float distanceRay=dot(ray.xy,delta)/sideSq;
      if(distanceRay<0.)continue;
      // The image of a tall diffuser is anisotropic. Widen the horizontal
      // and vertical footprints with roughness, preserving integrated flux.
      float dz=ray.z*distanceRay;
      dz+=mod((i==0?6.:0.)-p.z-dz+6.,12.)-6.;
      vec3 source=vec3(delta,dz);
      float along=dot(ray,source);
      if(along<=.05)continue;
      vec3 horizontal=vec3(ray.z,0.,-ray.x);
      horizontal*=inversesqrt(max(.0001,dot(horizontal,horizontal)));
      vec2 miss=vec2(dot(source,horizontal),dot(source,cross(horizontal,ray)));
      float radius=along*softness*1.66;
      vec2 area=vec2(.004,.20)+radius*radius;
      float lobe=exp(-dot(miss,miss/area));
      float falloff=.18+.82*sqrt(max(0.,1.-ray.y*ray.y));
      result+=led*lobe*falloff*3.72/sqrt(area.x*area.y);
    }
  #endif
  return result;
}
`;
