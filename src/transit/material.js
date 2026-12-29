import * as T from 'three';
import {probeField} from '../tracks/radiance.js';
import {boreLamp,borePass} from './bore.js';
import {airGLSL} from '../land/haze.js';
import {shadowGLSL} from '../light/blocks.js';
import {cloudShadowGLSL} from '../clouds/index.js';

const vary=/*glsl*/`
varying vec3 vPoint;
varying vec3 vOffset;
varying vec3 vFace;
varying vec2 vTex;
varying vec4 vColor;
varying vec4 vCoat;
varying vec4 vState;
varying float vBore;
#ifdef ASTER_PANE
  varying vec3 vWindow;
  varying vec3 vSight;
  varying vec3 vPlane;
#elif !defined(ASTER_REMOTE)
  varying vec4 vTransfer;
  varying vec2 vIndirect;
  varying vec2 vVault;
#endif
`;
const vertex=/*glsl*/`
#include <common>
#include <logdepthbuf_pars_vertex>
#include <shadowmap_pars_vertex>
attribute vec4 dye;
attribute vec3 eyeDelta;
uniform vec3 uAsterEye;
attribute vec4 coat;
#if !defined(ASTER_REMOTE) && !defined(ASTER_PANE)
  attribute vec4 room;
  attribute vec4 rim;
  attribute float solar;
#endif
uniform vec3 uAperture;
uniform float uTime;
void main(){
  mat4 fullMatrix=modelMatrix*instanceMatrix;
  vec4 worldPosition=fullMatrix*vec4(position,1.);
  mat3 axes=mat3(fullMatrix);
  vec3 sq=vec3(dot(axes[0],axes[0]),dot(axes[1],axes[1]),dot(axes[2],axes[2]));
  vPoint=worldPosition.xyz;
  // Translate in the observer's frame before projection. Other cameras
  // (e.g. a mirror) see the difference between the two frame origins.
  vOffset=(uAsterEye-cameraPosition)+eyeDelta+axes*position;
  vFace=normalize(axes*(normal/sq));
  vTex=uv;
  // Convert the encoded enamel from sRGB once, before interpolation.
  vec3 decoded=mix(pow((dye.rgb+.055)/1.055,vec3(2.4)),dye.rgb/12.92,lessThanEqual(dye.rgb,vec3(.04045)));
  vColor=vec4(decoded,floor(255.*dye.w+.5));
  vCoat=vec4(coat.rg,floor(255.*coat.b+.5),coat.a);
  float route=step(1.5,instanceColor.x);
  vBore=instanceColor.x-2.*route;
  vState=vec4(route,instanceColor.y,abs(instanceColor.z)-1.,cloudVisibility(vPoint,uAperture,uTime));
  if(instanceColor.y<-.5)vTex+=vec2(vState.z,fract(vState.z*8.173));
  #ifdef ASTER_PANE
    vWindow=position;
    vSight=-vOffset*axes;
    vPlane=normal;
    if(abs(position.x)<.10 && abs(normal.x)>.98 && abs(position.z)<.81){
      vWindow+=vec3(1.372,0.,mix(-4.25,4.25,instanceColor.g));
    }
  #elif !defined(ASTER_REMOTE)
    vVault=vec2(.064,0.);
    if(vBore>.0001&&instanceColor.z>0.)vVault=rollingLight(position,normal);
    vec4 projected=mix(room,rim,route);
    vTransfer=projected*projected*vec4(1.,1.,1.,.38);
    float sun=floor(solar*255.+.5);
    vec2 possibilities=vec2(floor(sun/16.),mod(sun,16.))/15.;
    vec3 upwards=normalize(vec3(-vPoint.x,2560.-vPoint.y,0.));
    float high=clamp(dot(upwards,normalize(uAperture-vPoint)),.0,1.);
    vIndirect=vec2(dot(possibilities*possibilities,vec2(high,1.-high))*.16,step(0.,instanceColor.z));
  #endif
  vec3 transformedNormal=mat3(viewMatrix)*vFace;
  gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*vOffset,1.);
  #include <logdepthbuf_vertex>
  #include <shadowmap_vertex>
}
`;

const surface=/*glsl*/`
#include <common>
#include <logdepthbuf_pars_fragment>
uniform bool receiveShadow;
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
uniform sampler2D paint;
uniform sampler2D finish;
uniform sampler2D signs;
#ifdef ASTER_LAND
  uniform sampler2D aLand;
#endif
float powFive(float x){return x*x*x*x*x;}
vec3 railSun(){float free=1.-vBore;return uFlux*(free*free);}
vec3 railSky(){
  #if !defined(ASTER_PANE) && !defined(ASTER_REMOTE)
    return mix(uSkylight,vec3(.962,.967,.938)*vVault.x,vBore);
  #else
    return mix(uSkylight,vec3(.062,.062,.060),vBore);
  #endif
}
vec3 railAir(vec3 c){
  float sheltered=vBore*(1.-smoothstep(30.,120.,distance(cameraPosition,vPoint)));
  return mix(lightThroughAir(c,vPoint),c,sheltered);
}
float lampLevel(){return mix(.93+.14*uTwilight+.23*uNight,${boreLamp},vBore);}
vec3 warm(){return lampLevel()*vec3(1.21,.927,.604);}
vec3 glance(vec3 base,float c){return base+(1.-base)*powFive(1.-clamp(c,0.,1.));}
vec3 gloss(vec3 n,vec3 v,vec3 l,float rough,vec3 f0){
  vec3 h=normalize(v+l);
  float nl=max(0.,dot(n,l)),nv=max(.001,dot(n,v)),nh=max(0.,dot(n,h));
  float a=rough*rough,a2=a*a+.000013;
  float t=nh*nh*(a2-1.)+1.;
  float d=a2/(hPi*t*t);
  float g=nl*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(nl*nl*(1.-a2)+a2);
  return min(vec3(38.),glance(f0,dot(v,h))*(.5*d*nl/max(.00001,g)));
}
// Intersect a reflected ray with the physical background cylinder and
// project the land survey through the same fog as the direct view.
vec3 fromOutside(vec3 p,vec3 ray,vec3 up,float rough){
  float pitch=dot(ray,up);
  vec3 sky=railSky()*(.54+.19*pitch);
  #ifdef ASTER_LAND
    if(vBore>.999)return sky;
    vec2 h=p.xy-vec2(0.,worldR);
    float a=max(.000001,dot(ray.xy,ray.xy)),b=dot(h,ray.xy);
    float det=b*b-a*(dot(h,h)-worldR*worldR);
    float arc=max(.1,(sqrt(max(det,0.))-b)/a);
    float cap=(.5*worldL-sign(ray.z)*p.z)/max(abs(ray.z),.000001);
    vec3 hit=p+ray*min(cap,arc);
    vec2 st=.5+vec2(atan(hit.x,worldR-hit.y)/(2.*hPi),hit.z/worldL);
    vec3 albedo=textureLod(aLand,st,clamp(rough*6.2,.14,6.8)).rgb;
    vec3 source=albedo*(.83*railSky()+railSun()*max(0.,dot(groundUp(hit),dirLight(hit)))/hPi);
    source=mix(source,.5*railSky(),smoothstep(cap-6.,cap+6.,arc));
    sky=mix(lightThroughAir(source,hit),sky,clamp(.21+.58*rough+vBore,0.,1.));
  #endif
  return sky+railSun()*.043*pow(max(.0,dot(ray,dirLight(p))),79.);
}
// Surface gradients from physical UV coordinates. The sampler, not the
// derivatives, sees the atlas wrap. Clamp the support at the tile gutters.
void finishAt(float tile,vec2 uv,vec3 dx,vec3 dy,inout vec3 albedo,inout vec3 n,inout float rough){
  vec2 u=dFdx(uv),v=dFdy(uv);
  vec2 cell=vec2(mod(tile,3.),2.-floor(tile/3.));
  vec2 p=(320.*cell+6.+fract(uv)*308.)/960.;
  float stepSize=max(length(u),length(v));
  float filt=(308./960.)*min(1.,.036/max(stepSize,.00001));
  vec3 reflectance=textureGrad(paint,p,u*filt,v*filt).rgb;
  vec3 properties=textureGrad(finish,p,u*filt,v*filt).rgb;
  // Combine two particle sizes in linoleum, two wash scales in brake
  // dust. The wet streaks stay vertical and the frequency ratio prevents
  // a recognisable repeated mark along the 15 m sill.
  if(tile==4.||tile==6.){
    vec2 period=tile==4.?vec2(.6813):vec2(1.591,.717);
    vec2 q=(320.*cell+6.+fract(uv*period+vec2(.17,.418))*308.)/960.;
    vec2 a=u*period*filt,b=v*period*filt;
    reflectance=mix(reflectance,textureGrad(paint,q,a,b).rgb,.466);
    properties=mix(properties,textureGrad(finish,q,a,b).rgb,.466);
  }
  float close=1.-smoothstep(.027,.225,stepSize);
  float coarse=tile==1.? .598 : tile==3.? .705 : tile==4.? .673 : tile==7.? .50 : .85;
  albedo*=mix(vec3(coarse),reflectance,close);
  rough*=mix(1.,clamp(properties.b*2.,.59,1.49),close);
  vec2 slopes=(properties.rg-.5)*.5;
  vec3 along=dx*v.y-dy*u.y,across=dy*u.x-dx*v.x;
  float length2=max(dot(along,along),dot(across,across));
  float weight=close*sign(u.x*v.y-u.y*v.x)*inversesqrt(max(length2,1e-20));
  n=normalize(n+(along*slopes.x+across*slopes.y)*weight);
}
`;

const panes=/*glsl*/`
// Secondary ray against the moving saloon's own envelope. At a pitch of
// 1.78 m the three central bays alternate open glass and opaque ribs.
vec3 cabinReflection(vec3 p,vec3 d){
  vec3 q=vec3(sign(d.x)*1.29,mix(1.10,3.58,step(0.,d.y)),sign(d.z)*8.15);
  vec3 t=(q-p)/(sign(d)*max(abs(d),vec3(.00001))+vec3(.0000001));
  t=mix(vec3(800.),t,step(vec3(.002),t));
  float r=min(min(t.x,t.y),t.z);
  vec3 hit=p+r*d;
  float x=abs(hit.x),z=abs(hit.z),y=hit.y;
  vec3 bone=vec3(.91,.81,.673)*(.24*railSky()+.091*warm());
  vec3 openAir=railSky()*.55+mix(uAir,vec3(.016,.021,.028),vBore)*.165;
  if(t.y<t.x && t.y<t.z){
    if(d.y<0.)return bone*.23;
    if(x<.92){
      float rib=min(min(abs(z-.89),abs(z-2.67)),min(abs(z-5.83),abs(z-7.46)));
      return mix(bone,openAir,smoothstep(.044,.075,rib));
    }
    return bone+warm()*(1.-smoothstep(.015,.045,abs(x-1.096)))*1.71;
  }
  if(t.z<t.x)return mix(bone*.34,openAir,smoothstep(1.79,1.926,y)*(1.-smoothstep(3.17,3.29,y)));
  float broad=max(1.-smoothstep(2.54,2.64,z),smoothstep(5.87,6.,z)*(1.-smoothstep(7.33,7.41,z)));
  float glass=smoothstep(1.741,1.818,y)*(1.-smoothstep(3.14,3.236,y))*broad*smoothstep(.056,.093,abs(z-.89));
  glass=max(glass,(1.-smoothstep(.621,.71,abs(z-4.25)))*smoothstep(1.92,2.,y)*(1.-smoothstep(2.96,3.029,y)));
  return mix(bone,openAir,glass);
}
void main(){
  #include <logdepthbuf_fragment>
  vec3 n=normalize(vFace)*(gl_FrontFacing?1.:-1.);
  vec3 view=normalize(-vOffset);
  vec3 tint=vColor.rgb;
  float rough=.045;
  finishAt(8.,vTex,dFdx(vOffset),dFdy(vOffset),tint,n,rough);
  vec3 ray=reflect(-view,n);
  vec3 sun=dirLight(vPoint);
  float nv=clamp(dot(view,n),0.,1.);
  float f=.063+.937*powFive(1.-nv);
  float haze=clamp(.60-tint.g,.0,.46);
  float absorb=.024+.115*haze+.028*(1.-nv);
  vec3 spec;
  if(!gl_FrontFacing){
    vec3 r=reflect(-normalize(vSight),normalize(vPlane));
    spec=cabinReflection(vWindow,r);
  }else{
    float lit=vState.a*shadowVisibility(vPoint,n)*getShadowMask();
    float angle=max(.0,dot(ray,sun));
    spec=fromOutside(vPoint,ray,groundUp(vPoint),.063)+railSun()*lit*(.022*pow(angle,115.)+3.8*smoothstep(.999856,1.,angle));
    absorb+=.071;
  }
  float alpha=min(.992,f+absorb);
  vec3 rgb=(f*spec+absorb*(tint*railSky()*.24))/alpha;
  // Printed copper de-icing lines, 1.22 mm wide. Integrate each strip
  // over the pixel footprint instead of letting it turn into dashes.
  float pixel=max(.00001,fwidth(vTex.y));
  if(vWindow.z< -7.61 && abs(vTex.x)<1.196){
    vec3 d=abs(vTex.y-vec3(.068,.084,.100)*1.605);
    vec3 lengthInPixel=clamp(vec3(.00061+pixel*.5)-d,vec3(0.),vec3(min(pixel,.00122)));
    float coverage=min(1.,dot(lengthInPixel,vec3(1.))/pixel);
    vec3 metal=vec3(.391,.182,.086)*(railSky()+railSun()*.042);
    float mixed=alpha*(1.-coverage)+coverage;
    rgb=mix(alpha*rgb,metal,coverage)/mixed;
    alpha=mixed;
  }
  gl_FragColor=vec4(railAir(rgb),alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;
const paint=/*glsl*/`
// Each service can use a different destination without splitting batches.
// Take gradients before crossing a word boundary in the printed sign atlas.
vec3 platformSign(vec2 uv){
  vec2 p=(vec2(uv.x,1.-uv.y)*2048.-vec2(16.,251.))*vec2(960./2016.,90./188.);
  vec2 dx=dFdx(p),dy=dFdy(p);
  float display=floor(vState.z+.5)-2.;
  float slot=mod(display,16.);
  if(p.x<212.||p.x>=712.){
    float tag=p.x<212.?floor(display/16.):5.+vState.x;
    if(p.x>=712.)p.x-=712.;
    p+=vec2(8.+262.*mod(tag,4.),1832.+108.*floor(tag/4.));
  }else{
    p.x-=212.;
    p+=vec2(6.+512.*mod(slot,4.),248.+106.*mod(floor(slot/4.),2.)+1066.*floor(slot/8.));
  }
  vec2 scale=vec2(1.,-1.)/2048.;
  return textureGrad(signs,p*scale+vec2(0.,1.),dx*scale,dy*scale).rgb;
}
void main(){
  #include <logdepthbuf_fragment>
  vec3 n=normalize(vFace);
  vec3 up=groundUp(vPoint),sun=dirLight(vPoint),eye=normalize(-vOffset);
  float tile=floor(vColor.a+.5),rough=vCoat.r,metal=vCoat.g;
  int mode=int(floor(vCoat.b+.5));
  vec3 base=vColor.rgb;
  if(mode==1 && vState.x>.5)base=vec3(.033,.139,.108);
  if(tile>8.5){
      vec2 st=vTex;
      if(mode==4)st.y-=vState.x*(231./2048.);
      if(mode==10)st.x+=vState.y*(208./2048.);
      base=mode==9?platformSign(st):texture2D(signs,st).rgb;
  }
  #ifndef ASTER_REMOTE
    else finishAt(tile,vTex,dFdx(vOffset),dFdy(vOffset),base,n,rough);
  #endif
  rough=clamp(rough,.12,.94);
  float nv=clamp(dot(n,eye),.001,1.),nl=max(.0,dot(n,sun));
  float mask=vState.a;
  if(nl>.00001)mask*=shadowVisibility(vPoint,n)*getShadowMask();
  vec3 irradiance=railSky()*(.65+.29*dot(n,up));
  float access=1.;
  vec3 roomGloss=vec3(0.);
  #ifdef ASTER_REMOTE
    if(vState.g<-.5){
      irradiance=irradiance*.34+.037*warm();
      mask*=.71;
      access=.42;
    }
  #else
    if(vIndirect.y>.5){
      // Preserve a small amount of unoccluded light on the edge of a weld,
      // where a receiver may lie on the inside of the joint.
      vec3 bounce=vTransfer.rgb*railSky()+vTransfer.a*warm()+min(.11,vIndirect.x)*railSun()*vState.a;
      // Sky transport includes the car's own occlusion. Wall-mounted
      // lights entering through a pane have a different angular response.
      vec3 sideLight=vec3(.902,.961,1.)*(vBore*vVault.y);
      irradiance=mix(irradiance,bounce,.951)+sideLight;
      roomGloss=(vTransfer.a*warm()+sideLight)*(.32+.68*rough);
      access=clamp(.17+dot(vTransfer.rgb,vec3(.411,.772,.191)),.14,1.);
    }
  #endif
  vec3 f0=mix(vec3(.043),base,metal);
  vec3 albedo=base*((1.-metal)*vCoat.a);
  vec3 diffuse=albedo*(1.-f0);
  vec3 outRadiance=diffuse*irradiance;
  outRadiance+=railSun()*mask*(nl*diffuse/hPi+gloss(n,eye,sun,rough,f0));
  vec3 ray=reflect(-eye,n);
  vec3 shine=railSky()*(.456+.234*dot(ray,up));
  #ifndef ASTER_REMOTE
    if(rough<.53)shine=mix(fromOutside(vPoint,ray,up,rough),shine,smoothstep(.39,.53,rough));
  #endif
  vec3 reflectivity=glance(f0,nv);
  outRadiance+=(shine*access+roomGloss)*reflectivity*(1.-rough*.61);
  if(mode==2)outRadiance+=warm()*(.026+.151*uNight);
  else if(mode==9||mode==3)outRadiance+=base*warm()*1.04;
  else if(mode==5)outRadiance=warm()*4.36;
  else if(mode==6)outRadiance=mix(vec3(2.42,.054,.012),vec3(9.5,8.72,6.98),vState.y);
  else if(mode==7)outRadiance=warm()*1.16;
  else if(mode==8)outRadiance=mix(vec3(2.65,1.046,.093),vec3(.139,1.982,.48),smoothstep(.11,.91,vState.z));
  gl_FragColor=vec4(railAir(outRadiance),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;
// Keep the atlas orientation uniform across browsers. Three's WebGL
// upload flips HTML images and canvases, but not ImageBitmap sources.
function compactAtlas(texture){
  const original=texture.image;
  const target=document.createElement('canvas');
  target.width=original.width>>1;target.height=original.height>>1;
  const context=target.getContext('2d',{alpha:false});
  if(!context)return;
  context.imageSmoothingQuality='high';
  context.drawImage(original,0,0,target.width,target.height);
  texture.image=target;
  texture.needsUpdate=true;
}
export function materials(assets,{uniforms,shadows,clouds,landMap}){
  const pending=[],eye=new T.Vector3();
  function load(id,srgb){
    let t;
    pending.push(new Promise((resolve,reject)=>{
      t=assets.loader.load('/transit/'+id+'.webp',resolve,undefined,reject);
    }).then(assets.compact?compactAtlas:undefined));
    if(srgb)t.colorSpace=T.SRGBColorSpace;
    t.name='Aster '+id;
    t.anisotropy=id==='identity'?(assets.compact?4:8):2;
    return t;
  }
  const textures=[load('surface',true),load('finish',false),load('identity',true)];
  const [surfaceMap,finishMap,labelMap]=textures;
  const probes=probeField();textures.push(probes);
  const cloud=clouds?.shadowUniforms?cloudShadowGLSL:'float cloudVisibility(vec3 p,vec3 s,float t){return 1.;}\n';
  const shade=shadows?.uniforms?shadowGLSL:'float shadowVisibility(vec3 p,vec3 n){return 1.;}\n';
  function make(glass,remote){
    const defines={};
    if(glass)defines.ASTER_PANE=1;
    if(remote)defines.ASTER_REMOTE=1;
    if(landMap)defines.ASTER_LAND=1;
    const mat=new T.ShaderMaterial({
      name:glass?'Laminated observation glass':remote?'Aster distant enamel':'Aster saloon',
      uniforms:{...T.UniformsUtils.clone(T.UniformsLib.lights),...uniforms,
        ...clouds?.shadowUniforms,...shadows?.uniforms,
        uAsterEye:{value:eye},tBounce:{value:probes},aLand:{value:landMap||null},paint:{value:surfaceMap},finish:{value:finishMap},signs:{value:labelMap}},
      vertexShader:vary+cloud+borePass+vertex,
      fragmentShader:vary+airGLSL+shade+surface+(glass?panes:paint),
      lights:true,defines,transparent:glass,depthWrite:!glass,side:glass?T.DoubleSide:T.FrontSide
    });
    mat.forceSinglePass=glass;
    mat.defaultAttributeValues.room=[0,0,0,0];mat.defaultAttributeValues.rim=[0,0,0,0];
    mat.defaultAttributeValues.solar=[0];
    mat.defaultAttributeValues.movingFrame=[0,0,0,0];
    return mat;
  }
  const detailed=make(false,false),pane=make(true,false),remote=make(false,true);
  return {
    eye,ready:Promise.all(pending),
    forPart:item=>item.glass?pane:item.level>0?remote:detailed,
    dispose(){
      for(const t of textures){
        t.dispose();
        if(assets.compact&&t.image?.nodeName==='CANVAS')t.image.width=t.image.height=1;
      }
      for(const mat of [detailed,pane,remote])mat.dispose();
    }
  };
}
