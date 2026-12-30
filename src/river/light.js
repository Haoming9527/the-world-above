import { glintGLSL } from './sun.js';
import { WATER } from '../base/space.js';
import { airGLSL } from '../land/haze.js';
import { relief } from '../land/survey.js';
import { reliefShadow } from '../land/relief.js';
import { cloudGLSL, cloudShadowGLSL } from '../clouds/index.js';
import { rays } from '../view/rays.js';
import { span } from './fields.js';
import { surfaceGLSL } from './surface.js';
import { reflectionGLSL, localShadow } from './reflection.js';
import { shoreGLSL } from './shore.js';

export const waterVertex=/*glsl*/`
varying vec2 filmUV;
void main(){
  filmUV=uv;
  gl_Position=vec4(position.xy,0.,1.);
}
`;

export const radianceFragment=/*glsl*/`
varying vec2 filmUV;
uniform sampler2D canalFrame;
uniform vec3 uAperture,uFlux,uAir;
${rays}
${cloudGLSL}
void main() {
  vec3 c=textureLod(canalFrame,filmUV,0.).rgb;
  vec3 rd=uWorld*viewRay(filmUV);
  float range=length(rd);
  rd/=range;
  if(dot(rd,normalize(uAperture-uCloudEye))>.99995)c=min(c,uFlux*1.3+uAir);
  gl_FragColor=vec4(compositeClouds(c,filmUV,range*depth(filmUV),rd),1.);
}
`;

export const waterFragment=(shadowGLSL)=>/*glsl*/`
precision highp sampler3D;
uniform bool retainSamples;
varying vec2 filmUV;
${rays}
${cloudGLSL}
${airGLSL.replaceAll('cameraPosition','uCloudEye')}
${cloudShadowGLSL}
${relief}
${reliefShadow}
${surfaceGLSL}
${reflectionGLSL}
${shadowGLSL||localShadow}

const float waterLevel=${WATER.toFixed(3)};
const float waterRadius=worldR-waterLevel;
${shoreGLSL}

${glintGLSL}

vec3 throughWater(vec3 source, float projectedDepth, float range, vec3 p, vec3 up, vec3 n, vec3 incoming,
                  float depthM, float footprint, float sunLevel, float access, WaterState w) {
  vec3 transmitted=refract(incoming,n,etaWater);
  float cosine=max(.5,-dot(transmitted,up));
  float lengthM=depthM/cosine;
  vec3 hit=p+transmitted*lengthM;
  vec2 bed=vec2(atan(hit.x,worldR-hit.y)*worldR,hit.z);
  float bottomDepth=max(.04,waterLevel-highPoint(bed));
  vec3 attenuation=vec3(1.36,.66,.59);
  // Fine suspended particles mix on different length scales. The slowest
  // component represents patches stirred from the bed by local currents.
  float sediment=.5+.39*(textureLod(canalGrain,bed*.00024,0.).b-.5);
  sediment+=.23*(textureLod(canalGrain,bed*.00073,0.).g-.5);
  sediment+=.12*(textureLod(canalGrain,bed*.00234,0.).r-.5);
  vec3 scatter=mix(vec3(.008,.034,.044),vec3(.026,.053,.047),sediment);
  vec3 direct=uFlux*(access*sunLevel/hPi)*(1.-fresnelWater(dot(n,dirLight(p))));
  vec3 ambient=uSkylight*(.83*overhead(p,range));
  vec3 foam=vec3(.67,.72,.72)*(ambient+direct);
  float weight=(1.-smoothstep(16.,36.,range))*(1.-smoothstep(1.3,2.28,min(depthM,projectedDepth)));
  vec3 body=vec3(0.);
  vec3 nearBed=vec3(0.);
  if(weight>0.)nearBed=shallows(source,p,up,transmitted,cosine,projectedDepth,depthM,bottomDepth,
                                footprint,sunLevel,direct,ambient,attenuation,scatter,w,weight);
  if(weight<1.){
    lengthM=min(lengthM,(bottomDepth+.13)/cosine);
    vec3 trans=exp(-lengthM*attenuation);
    float granular=textureLod(canalGrain,bed*.047,max(0.,log2(footprint*12.))).r;
    vec3 substrate=vec3(.187,.161,.114)*(.69+.45*granular+.18*sediment);
    float sunlightPath=depthM*inversesqrt(1.-etaWater*etaWater*(1.-sunLevel*sunLevel));
    float focus=clamp(1.+w.focus*min(1.,depthM),.56,1.8);
    vec3 light=ambient+direct*focus;
    vec3 floorColor=substrate*trans*light*exp(-sunlightPath*attenuation);
    vec3 waterColor=scatter*(1.-trans)*(ambient+direct*.84);
    body=floorColor+waterColor;
  }
  body=mix(body,nearBed,weight);
  return mix(body,foam,w.foam)*w.occlusion;
}

// Integrate a second point along the projected pixel at grazing incidence.
// A low-angle pixel can span several metres of water in this direction.
// Both directions see the current frame. No prior view is accumulated.
vec3 facet(vec3 p,vec3 up,vec3 n,vec3 rd,vec3 sun,float t,
           vec3 body,vec3 beam,float aperture,WaterState w) {
  float spec=glitter(n,-rd,sun,w.micro,aperture)*w.occlusion;
  vec3 mirror=reflected(p,reflect(rd,n),up,t,sqrt(w.micro));
  float f=fresnelWater(max(.012,dot(-rd,n)))*(1.-.82*w.foam);
  return mix(body,mirror,f)+min(spec*beam,uFlux*emission)*(1.-w.foam);
}

void main(){
  vec3 source=textureLod(canalFrame,filmUV,0.).rgb;
  gl_FragColor=vec4(source,1.);
  // Early returns leave every stored sample intact under a strict depth
  // comparison. The single-sample fallback copies the opaque scene.
  #if defined(USE_REVERSED_DEPTH_BUFFER)
    gl_FragDepth=0.;
  #else
    gl_FragDepth=1.;
  #endif
  vec3 eye=uCloudEye;
  vec3 rd=uWorld*viewRay(filmUV);
  float size=length(rd);
  rd/=size;
  float stop=depth(filmUV)*size;
  vec2 o=eye.xy-vec2(0.,worldR);
  float A=dot(rd.xy,rd.xy);
  float B=dot(o,rd.xy);
  float C=waterRadius*waterRadius-dot(o,o);
  if(C<0. || A<1.e-10)return;
  float root=sqrt(max(0.,B*B+A*C));
  float t=B>=0.?C/max(.00001,B+root):(-B+root)/A;
  if(t>stop+.12&&retainSamples){
    // Depth resolve selects one sample. If it hit the foreground, a
    // neighbouring return from the bed can still bound this water ray.
    // The original depth samples determine visibility.
    vec2 d=1./uSize;
    vec4 z=vec4(depth(filmUV+vec2(d.x,0.)),depth(filmUV-vec2(d.x,0.)),
                depth(filmUV+vec2(0.,d.y)),depth(filmUV-vec2(0.,d.y)));
    float bed=max(max(z.x,z.y),max(z.z,z.w));
    stop=bed*size;
    if(t<36.&&t<=stop+.12){
      vec2 stepUV=bed==z.x?vec2(d.x,0.):bed==z.y?vec2(-d.x,0.):
                  bed==z.z?vec2(0.,d.y):vec2(0.,-d.y);
      source=textureLod(canalFrame,filmUV+stepUV,0.).rgb;
    }
  }
  vec3 p=eye+rd*t;
  // A steep crest can hide a few decimetres of painted hull. At grazing
  // angles this is metres along the ray. Retain that narrow contact band
  // until the displaced depth comparison below.
  if(t>stop+.12&&!crestContact(p,t,t-stop,root/waterRadius))return;
  vec2 sz=vec2(worldR*atan(p.x,worldR-p.y),p.z);
  if(abs(sz.x)>${(span/2).toFixed(1)} || abs(sz.y)>worldL*.5)return;
  float depthM=waterLevel-highPoint(sz);
  if(depthM<-.09)return;
  vec3 up=groundUp(p),across=vec3(up.y,-up.x,0.);
  float incidence=clamp(dot(-rd,up),0.,1.);
  float footprint=max(.0001,2.*uLens.y*t/uSize.y);
  float anisotropy=min(9.,1./max(.01,incidence));
  float major=footprint*anisotropy/size;
  float split=canalQuality>=2?smoothstep(.018,.09,major):0.;
  vec2 halfSpan=vec2(dot(rd,across),rd.z)*(.244*major*split);
  anisotropy=mix(anisotropy,max(1.,anisotropy*.66),split);
  vec3 pixel=vec3(vec2(dot(rd,across),rd.z)*major,footprint);
  HullWave hull=trailingWaves(sz,pixel,t);
  WaterState w=riverWaves(sz-halfSpan,footprint,anisotropy,hull);
  WaterState farWave=w;
  if(split>0.){
    farWave=riverWaves(sz+halfSpan,footprint,anisotropy,hull);
    w.height=.5*(w.height+farWave.height);
    w.focus=.5*(w.focus+farWave.focus);
  }
  float shift=w.height/max(.10,incidence);
  p-=rd*shift;
  float exposed=stop-(t-shift);
  // The rasterized ground and the height survey can disagree by
  // millimetres at the waterline. Prefer actual exposure at the toe.
  float projectedDepth=exposed*incidence;
  float wet=mix(depthM+w.height,max(depthM+w.height,min(.12,projectedDepth)),1.-smoothstep(16.,36.,t));
  if(exposed<=0.||wet<=0.)return;
  if(canalQuality>=1&&footprint<.0057&&wet<.48){
    vec2 capillary=wettingSlope(p,across,footprint);
    w.slope+=capillary;
    w.micro+=.019*dot(capillary,capillary);
  }
  // Redistribute a little unresolved variance into short crests when
  // the eye is close enough to resolve them.
  if(canalQuality>=2&&footprint<.007&&wet<1.2){
    float gain=(1.-smoothstep(.004,.007,footprint))*(1.-smoothstep(.72,1.2,wet));
    vec2 fine=spectrum((sz-vec2(.12,.22)*uTime)/.342,uTime*(6.7/6.25)+.48,
                       max(.0,log2(footprint*128./.342))).rg;
    w.slope+=fine*(.21*gain);
    w.micro=max(.00005,w.micro-.000069*gain*gain);
  }
  vec3 n=normalize(up-w.slope.x*across-vec3(0.,0.,w.slope.y));
  vec3 sun=dirLight(p);
  float light=solarAccess(projectSurvey(sz),up,sun)*cloudVisibility(p,uAperture,uTime);
  if(light>.001)light*=shadowVisibility(p,up);
  float nl=max(0.,dot(up,sun));
  // The beam crosses a long, warm column on its way to the river, then
  // travels over the cool, humid surface to the lens.
  float angular=min(1.,headRadius(uAperture)/max(1.,distance(uAperture,p)));
  float aperture=slopeBlur*angular*angular;
  // Projected solid angle of a sphere is pi*R²/d². Normalise with
  // respect to the design eye, then bound radiance at the emitter.
  float area=angular/referenceAngle;
  vec3 beam=(area*area*chiefFraction*light)*uFlux*airTransmission(p,uAperture)*airTransmission(p,uCloudEye);
  vec3 base=throughWater(source,projectedDepth,t,p,up,n,rd,wet,footprint,nl,light,w);
  vec3 body=lightThroughAir(base,p);
  vec3 c=facet(p,up,n,rd,sun,t,body,beam,aperture,w);
  if(split>0.){
    vec3 m=normalize(up-farWave.slope.x*across-vec3(0.,0.,farWave.slope.y));
    c=.5*(c+facet(p,up,m,rd,sun,t,body,beam,aperture,farWave));
  }
  float blend=mix(max(.00052,footprint*.34),min(.16,.003+footprint*.26),smoothstep(.004,.008,footprint));
  float fade=smoothstep(0.,blend,min(wet,exposed));
  gl_FragColor=vec4(mix(source,c,fade),1.);
  if(retainSamples){
    float z=(t-shift)/size;
    float nearZ=uRange.x,farZ=uRange.y;
    #if defined(USE_REVERSED_DEPTH_BUFFER)
      gl_FragDepth=nearZ*(farZ-z)/(z*(farZ-nearZ));
    #elif defined(USE_LOGARITHMIC_DEPTH_BUFFER)
      gl_FragDepth=log2(1.+z)/log2(1.+farZ);
    #else
      gl_FragDepth=farZ*(z-nearZ)/(z*(farZ-nearZ));
    #endif
  }
}
`;
