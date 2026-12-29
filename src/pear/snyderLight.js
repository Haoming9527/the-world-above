import * as T from 'three'
import {airGLSL} from '../land/haze.js'
import {streetGLSL,cloudsFor} from '../grove/material.js'
import {localSunGLSL} from '../forest/ground.js'

// The same stem, petal and wing motion runs in the eye, local solar and
// short-range blossom depth passes. Offsets are in the nursery frame.
const move=/* glsl */`
attribute vec4 twig;
uniform vec3 uBreeze;
uniform float uClock;
uniform float uOpening;
uniform float uPart;
uniform float uWing;
uniform float uWingAngle;
const vec3 flower=vec3(.119,1.244,.186);
const vec3 facing=vec3(.034,.674,.738);

vec3 sway(vec3 p,float kind){
  if(uPart>=2.){
    if(uPart>=3.){
      float side=sign(p.y);
      vec3 hinge=vec3(.00016,side*.00112,.00105);
      vec3 r=p-hinge;
      float a=-side*uWingAngle;
      r.xy=mat2(cos(a),sin(a),-sin(a),cos(a))*r.xy;
      float b=.43*side*uWing*sin(174.52*uClock);
      r.yz=mat2(cos(b),sin(b),-sin(b),cos(b))*r.yz;
      return r+hinge;
    }
    return p;
  }
  vec3 point=p+(uPart>.5?flower:vec3(0.,.80,0.));
  float sprung=smoothstep(.31,1.41,point.y);
  float bind=1.-smoothstep(.017,.112,abs(point.y-1.427)+1.31*length(point.xz-vec2(.006,.018)));
  float branch=length(point.xz);
  float flex=sprung*(1.-bind)*(.46+branch*8.6);
  float close=1.-smoothstep(.055,.125,length(point-flower));
  float ripple=sin(3.51*uClock+12.34*point.z+16.65*point.x)*sin(2.47*uClock+10.28*point.y);
  p+=uBreeze*mix(flex,1.,close);
  p+=vec3(.0014,.00087,-.00096)*ripple*twig.y;
  if(kind==6.){
    // A final slight change in the angle of the petal claws at first light.
    p+=facing*(1.-uOpening)*(.001612*uv.y);
  }
  return p;
}
`
const fade=/*glsl*/`
uniform float uHold;
void edges(){
  if(uHold>=.99999)return;
  float a=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  if(uHold>=0.?a>=uHold:a<1.+uHold)discard;
}
`

const casterVertex=/*glsl*/`
#include <common>
#include <logdepthbuf_pars_vertex>
${move}
varying vec2 vMark;
void main(){
  float kind=floor(255.*twig.z+.5);
  vec3 spot=sway(position,kind);
  vec4 mvPosition=modelViewMatrix*vec4(spot,1.);
  gl_Position=projectionMatrix*mvPosition;
  vMark=vec2(-mvPosition.z,kind);
  #include <logdepthbuf_vertex>
}
`
const casterFragment=/*glsl*/`
#include <common>
#include <logdepthbuf_pars_fragment>
${fade}
varying vec2 vMark;
void main(){
  #include <logdepthbuf_fragment>
  edges();
  #ifdef BLOSSOM
    float k=floor(vMark.y+.5);
    float trans=(k==6.?.39:k==7.?.175:k>=4.&&k<6.?.185:k==9.?.136:0.);
    float z=clamp(vMark.x/.32,0.,.99999);
    vec2 pair=fract(z*vec2(1.,255.));
    pair.x-=pair.y/255.;
    gl_FragColor=vec4(pair,trans,1.);
  #else
    gl_FragColor=vec4(1.);
  #endif
}
`

const vertex=/*glsl*/`
#include <common>
#include <logdepthbuf_pars_vertex>
#include <shadowmap_pars_vertex>
${move}
uniform vec3 uAperture;
varying vec3 vWorld;
varying vec3 vSurface;
varying vec3 vGrain;
varying vec4 vType;
varying vec2 vUV;
void main(){
  float kind=floor(255.*twig.z+.5);
  vec3 spot=sway(position,kind);
  vec4 worldPosition=modelMatrix*vec4(spot,1.);
  vec4 mvPosition=viewMatrix*worldPosition;
  vWorld=worldPosition.xyz;
  vSurface=normalize(mat3(modelMatrix)*normal);
  vGrain=position;
  vUV=uv;
  vType=vec4(kind,2.*twig.x,twig.w,cloudVisibility(vWorld,uAperture,uClock));
  vec3 bias=dot(vSurface,uAperture-vWorld)<0.?-vSurface:vSurface;
  vec3 transformedNormal=mat3(viewMatrix)*bias;
  gl_Position=projectionMatrix*mvPosition;
  #include <logdepthbuf_vertex>
  #include <shadowmap_vertex>
}
`

const petalShadow=/*glsl*/`
uniform sampler2D uPetalDepth;
uniform mat4 uPetalView;
uniform float uPetalStep;
uniform float uPetalAmount;

float solarDisc(vec3 world,vec3 N,vec3 L){
  if(uPetalAmount<.001)return 1.;
  vec3 shadow=(uPetalView*vec4(world,1.)).xyz;
  vec2 p=shadow.xy/.098+.5;
  float edge=max(abs(p.x-.5),abs(p.y-.5));
  if(edge>.493||shadow.z>0.||shadow.z<-.32)return 1.;
  float z=-shadow.z;
  float angle=abs(dot(N,L));
  float bias=(.000041+.000263*(1.-angle));
  float sum=0.;
  for(int i=0;i<12;i++){
    float a=float(i)*2.39996323;
    vec2 offset=vec2(cos(a),sin(a))*sqrt((float(i)+.14)/12.);
    vec4 tap=textureLod(uPetalDepth,p+offset*uPetalStep,0.);
    float d=.32*dot(tap.rg,vec2(1.,1./255.));
    sum+=mix(1.,tap.b,tap.a*smoothstep(bias,bias+.000094,z-d));
  }
  float weight=(1.-smoothstep(.389,.49,edge))*uPetalAmount;
  return mix(1.,sum/12.,weight);
}
`

const surface=/*glsl*/`
uniform sampler2D wood;
uniform sampler2D woodFinish;
uniform sampler2D sprigs;
uniform sampler2D sprigFinish;
uniform sampler2D uSilk;
uniform sampler2D uLamina;
uniform bool receiveShadow;
uniform float uPart;
uniform float uWing;
varying vec3 vWorld;
varying vec3 vSurface;
varying vec3 vGrain;
varying vec4 vType;
varying vec2 vUV;
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>

vec3 perturb(vec3 n,vec3 d,vec3 e,vec2 a,vec2 b,vec2 normal){
  vec3 across=d*b.y-e*a.y;
  vec3 along=e*a.x-d*b.x;
  float signT=sign(a.x*b.y-a.y*b.x);
  float den=inversesqrt(max(1.e-29,max(dot(across,across),dot(along,along))));
  return normalize(n+signT*den*(normal.x*across+normal.y*along));
}

vec3 microfacet(vec3 n,vec3 L,vec3 V,float roughness,float f0){
  vec3 h=normalize(L+V);
  float vh=clamp(dot(V,h),0.,1.);
  float nh=max(0.,dot(n,h)),nv=max(.026,dot(n,V)),nl=max(0.,dot(n,L));
  float aa=roughness*roughness;
  aa*=aa;
  float r=nh*nh*(aa-1.)+1.;
  float d=aa/(hPi*r*r);
  float k=.125*(roughness+1.)*(roughness+1.);
  float g=nl/(nl*(1.-k)+k)/(nv*(1.-k)+k);
  float f=f0+(1.-f0)*pow(1.-vh,5.);
  return vec3(d*g*f*.25);
}

void main(){
  #include <logdepthbuf_fragment>
  edges();
  vec3 N=normalize(vSurface);
  vec3 V=normalize(cameraPosition-vWorld),L=dirLight(vWorld),up=groundUp(vWorld);
  if(dot(N,V)<0.)N=-N;
  float key=vType.x,ao=vType.z,stain=vType.y;
  vec2 uv=vUV;
  vec3 dx=dFdx(vWorld),dy=dFdy(vWorld);
  vec2 du=dFdx(uv),dv=dFdy(uv);
  vec3 colour=vec3(.083,.043,.019),backlit=vec3(0.);
  float rough=.62,f0=.03,opacity=1.,wax=0.;
  float edge=abs(uv.x*2.-1.);

  if(key<1.5){
    // Young stock and the longer scion keep their different cork layers.
    // Three projections avoid a seam at the swelling of the graft.
    vec3 east=vec3(up.y,-up.x,0.);
    vec3 w=abs(vec3(dot(N,east),dot(N,up),N.z));
    w*=w;w=w*w;
    w/=dot(w,vec3(1.));
    vec3 uvw=vGrain*vec3(11.41,7.186,11.41);
    vec3 a=dFdx(uvw)*.49,b=dFdy(uvw)*.49;
    vec2 st=vec2(.0046875,.5046875);
    vec2 u0=st+.490625*fract(vec2(uvw.z,-uvw.y));
    vec2 u1=st+.490625*fract(uvw.xz);
    vec2 u2=st+.490625*fract(vec2(uvw.x,-uvw.y));
    colour=w.x*textureGrad(wood,u0,vec2(a.z,-a.y),vec2(b.z,-b.y)).rgb
          +w.y*textureGrad(wood,u1,a.xz,b.xz).rgb
          +w.z*textureGrad(wood,u2,vec2(a.x,-a.y),vec2(b.x,-b.y)).rgb;
    vec3 finish=w.x*textureGrad(woodFinish,u0,vec2(a.z,-a.y),vec2(b.z,-b.y)).rgb
          +w.y*textureGrad(woodFinish,u1,a.xz,b.xz).rgb
          +w.z*textureGrad(woodFinish,u2,vec2(a.x,-a.y),vec2(b.x,-b.y)).rgb;
    float seam=vGrain.y+.552-.015*cos(6.283*uv.x)-.006*sin(6.283*uv.x);
    float young=smoothstep(-.002,.004,seam);
    colour*=mix(vec3(.763,.921,.772),vec3(1.126,.792,.649),young);
    colour*=mix(vec3(1.),vec3(.749,.513,.286),1.-smoothstep(.0002,.0021,abs(seam)));
    rough=mix(finish.z,.557,young*.582);
    vec3 slope=(finish.x-.5)*east+(finish.y-.5)*up;
    N=normalize(N+.884*(slope-N*dot(slope,N)));
  }else if(key<2.5){
    colour=vec3(.203,.243,.063)*(.94+.06*cos(uv.x*31.+.491*uv.y));
    backlit=vec3(.23,.39,.11);rough=.546;
  }else if(key<3.5){
    colour=vec3(.186,.089,.042);rough=.76;
  }else if(key<5.5){
    float section=.967*pow(max(.003,sin(hPi*uv.y)),.617);
    vec2 st=vec2(1011.+58.*section*(uv.x*2.-1.),1233.-204.*uv.y)/1280.;
    vec3 leaf=texture2D(sprigs,st).rgb;
    vec3 finish=texture2D(sprigFinish,st).rgb;
    vec3 structure=textureGrad(uLamina,.031+uv*.938,du,dv).rgb;
    float central=1.-smoothstep(.0,.038,edge);
    float blush=key>4.5?.31:.063;
    float spring=smoothstep(.23,.96,uv.y);
    colour=leaf*vec3(.584,1.021,.774)+vec3(.012,.011,.002);
    colour=mix(colour,vec3(.181,.044,.016),blush*(.21+.38*spring+.41*edge));
    colour+=vec3(.067,.084,.023)*central;
    colour=mix(colour,vec3(.313,.172,.046),.459*smoothstep(.921,.998,edge));
    colour*=.619+.62*structure.b;
    N=perturb(N,dx,dy,du,dv,(finish.xy-.5)*.427+(structure.xy-.5)*.619);
    backlit=vec3(.482,.631,.264);rough=mix(.312,.584,finish.z);wax=.453;
  }else if(key<7.5){
    // The ribs and the pigmentation share the petal's vascular map.
    vec3 silk=textureGrad(uSilk,.018+uv*.964,du,dv).rgb;
    N=perturb(N,dx,dy,du,dv,(silk.xy-.5)*.713);
    float rim=smoothstep(.71,.998,edge);
    float base=1.-smoothstep(0.,.42,uv.y);
    float blush=key<6.5?.053*base:.659*pow(max(0.,1.-uv.y),.832)+.389*rim*(1.-.87*uv.y);
    colour=mix(vec3(.847,.824,.796),vec3(.786,.167,.224),blush);
    colour=mix(colour,vec3(.518,.407,.133),base*.31);
    colour*=.716+.541*silk.z+.047*rim;
    backlit=vec3(.61,.595,.579);
    rough=.536+.216*silk.z;f0=.021;wax=.19;
  }else if(key<8.5){
    float tip=smoothstep(.39,.971,uv.y);
    colour=mix(vec3(.168,.197,.049),vec3(.327,.174,.071),tip);
    backlit=vec3(.47,.51,.213);rough=.788;wax=.47;
  }else if(key<9.5){
    colour=mix(vec3(.635,.617,.227),vec3(.963,.887,.693),smoothstep(.03,.692,uv.y));
    backlit=vec3(.863,.799,.5);rough=.427;wax=.771;
  }else if(key<10.5){
    colour=mix(vec3(.098,.011,.007),vec3(.463,.017,.084),clamp(1.37*stain-.487,0.,1.));
    colour*=.822+.24*sin(hPi*uv.y)+.075*sin(uv.x*76.+uv.y*23.);
    backlit=vec3(.391,.082,.12);rough=.532;f0=.023;
  }else if(key<11.5){
    colour=vec3(.556,.584,.173);backlit=vec3(.65,.61,.111);rough=.371;
  }else if(key<12.5){
    colour=mix(vec3(.161,.203,.032),vec3(.402,.336,.061),uv.y);rough=.231;
  }else if(key<13.5){
    colour=vec3(.447,.457,.242);backlit=vec3(.711);rough=.866;wax=1.;
  }else if(key<14.5){
    colour=mix(vec3(.109,.037,.017),vec3(.292,.157,.041),uv.y);
  }else if(key<16.5){
    colour=vec3(.016,.0131,.0093);rough=.613;f0=.041;
  }else if(key<17.5){
    colour=vec3(.049,.034,.018);rough=.78;wax=.923;
  }else if(key<18.5){
    colour=vec3(.298,.078,.012);rough=.811;wax=.891;
  }else if(key<19.5){
    colour=vec3(.006,.008,.006);rough=.261;f0=.056;
  }else if(key<20.5){
    colour=vec3(.133,.091,.044);backlit=vec3(.718);rough=.342;f0=.073;
    opacity=(.354+.531*pow(1.-clamp(dot(N,V),.003,1.),1.6))*(1.-.524*uWing);
  }else if(key<21.5){
    colour=vec3(.039,.021,.0061);rough=.367;opacity=.826-.417*uWing;
  }else if(key<22.5){
    colour=vec3(.441,.192,.049);rough=.733;wax=.893;
  }else{
    colour=vec3(.701,.438,.069);rough=.732;
  }
  colour*=stain;
  float nl=dot(N,L);
  float nv=clamp(dot(N,V),0.,1.);
  float grazing=pow(1.-nv,4.);
  float front=max(.0,nl),back=max(0.,-nl);
  float trans=max(0.,dot(-L,V));
  vec3 response=vec3(front)+back*backlit*(.858+.456*trans*trans);
  response+=backlit*.083;
  float soft=step(.01,backlit.g);
  vec3 sky=uSkylight*(.561+.314*max(0.,dot(N,up))+.141*soft);
  float street=streetLight(vWorld,dot(N,L)<0.?-N:N);
  float sun=min(street,getShadowMask())*vType.w;
  sun*=solarDisc(vWorld,normalize(vSurface),L)*smoothstep(-.04,.03,dot(L,up));
  float gap=.352+.648*ao;
  vec3 gloss=microfacet(N,L,V,rough,f0);
  vec3 reflection=uSkylight*(.0018+.024*grazing)*(.9-.66*rough);
  vec3 spec=reflection+uFlux*sun*gloss*gap;
  vec3 irradiance=sky*ao+sun*uFlux*(response/hPi)*gap;
  irradiance+=wax*grazing*(.11*sky+.068*uFlux*sun*trans);
  vec3 value=irradiance*colour+spec;
  gl_FragColor=vec4(lightThroughAir(value,vWorld),opacity);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`

export function tissueMaterials(common,part,clouds,shadows){
  const uHold={value:1}
  const uniforms={...common,uPart:{value:part},uHold}
  const street=shadows?.uniforms?streetGLSL(shadows)+localSunGLSL+/*glsl*/`
    float streetLight(vec3 p,vec3 n){
      if(length(cameraPosition-p)<8.)return remoteSun(p);
      return shadowVisibility(p,n);
    }
  `: 'float streetLight(vec3 p,vec3 n){return 1.;}'
  const wing=part===3
  const material=new T.ShaderMaterial({
    name:wing?'Snyder · bee wings':'Snyder · live tissue',
    side:T.DoubleSide,shadowSide:T.DoubleSide,
    transparent:wing,depthWrite:!wing,lights:true,
    uniforms:{...T.UniformsUtils.clone(T.UniformsLib.lights),...uniforms},
    vertexShader:cloudsFor(clouds)+vertex,
    fragmentShader:/*glsl*/`
      #include <common>
      #include <logdepthbuf_pars_fragment>
      ${airGLSL}
      ${street}
      ${fade}
      ${petalShadow}
      ${surface}
    `
  })
  material.forceSinglePass=true
  const params={side:T.DoubleSide,uniforms,vertexShader:casterVertex,fragmentShader:casterFragment}
  const depth=new T.ShaderMaterial({...params,name:'Snyder · solar depth'})
  const imprint=new T.ShaderMaterial({...params,name:'Snyder · petal transmission',defines:{BLOSSOM:1}})
  return {material,depth,imprint,uHold,dispose(){material.dispose();depth.dispose();imprint.dispose()}}
}
