import {ShaderMaterial,DoubleSide,FrontSide} from 'three'
import {airGLSL} from '../land/haze.js'
import {shadowGLSL} from '../light/blocks.js'
import {localSunGLSL} from '../forest/ground.js'
import {cloudShadowGLSL} from '../clouds/index.js'
import {reliefShadow} from '../land/relief.js'

const vertex=/* glsl */`
#include <common>
#include <logdepthbuf_pars_vertex>
uniform float uTime;
attribute vec3 dye;
varying vec3 vP;
varying vec3 vN;
varying vec2 vT;
varying vec4 vTint;
varying vec3 vCast;
void main(){
  vec3 centre=instanceMatrix[3].xyz;
  vec3 axis=normalize(vec3(-centre.x,2560.-centre.y,0.));
  mat3 basis=mat3(instanceMatrix);
  vec3 n=basis*(normal/vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2])));
  vec3 p=basis*position;
  #ifdef REED
    float wind=.63*centre.x+.52*centre.z;
    float gust=.48+.428*sin(wind-2.23*uTime)+.26*sin(.67*wind-1.04*uTime);
    float tip=sin(6.03*uTime+wind*3.58+4.3*instanceColor.z+position.x*5.2);
    float bend=pow(max(.0,position.y),2.)*length(basis[1]);
    vec2 breeze=vec2(.112*gust+.029*tip,.054*gust-.024*tip);
    vec3 shift=breeze.x*vec3(axis.y,-axis.x,0.)+vec3(0.,0.,breeze.y);
    p+=bend*(shift-axis*.415*dot(breeze,breeze));
    n-=axis*(2.*dot(n,shift)*max(0.,position.y));
  #endif
  vN=normalize(n);
  vP=centre+p;
  vT=uv;
  vTint=vec4(dye*instanceColor.y,position.y);
  vCast=instanceColor;
  gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
  #include <logdepthbuf_vertex>
}`

const fragment=/* glsl */`
#include <common>
#include <logdepthbuf_pars_fragment>
${airGLSL}
${shadowGLSL}
${localSunGLSL}
${cloudShadowGLSL}
${reliefShadow}

uniform sampler2D uStone;
uniform sampler2D uMineral;
varying vec3 vP;
varying vec3 vN;
varying vec2 vT;
varying vec4 vTint;
varying vec3 vCast;

vec3 brushed(vec3 n,vec2 xy){
  vec3 a=dFdx(vP),b=dFdy(vP);
  vec2 u=dFdx(vT),v=dFdy(vT);
  vec3 f=cross(b,n),g=cross(n,a);
  vec3 T=f*u.x+g*v.x,B=f*u.y+g*v.y;
  float correction=inversesqrt(max(1.e-20,max(dot(T,T),dot(B,B))));
  return normalize(n*sqrt(max(.19,1.-dot(xy,xy)))+(T*xy.x+B*xy.y)*correction);
}
vec3 reflection(vec3 n,vec3 up,vec3 eye,vec3 sun,vec3 flux,float r,float wet) {
  vec3 midway=eye+sun;
  midway*=inversesqrt(max(.00001,dot(midway,midway)));
  float alpha=r*r;
  float alpha2=alpha*alpha;
  float nv=clamp(dot(n,eye),.015,1.);
  float nl=clamp(dot(n,sun),0.,1.);
  float nh=clamp(dot(n,midway),0.,1.);
  float q=nh*nh*(alpha2-1.)+1.;
  float shape=alpha2/(hPi*q*q);
  float masking=.25/(mix(nv,1.,.5*alpha)*mix(nl,1.,.5*alpha));
  float f0=mix(.034,.0204,wet);
  float F=f0+(1.-f0)*pow(max(0.,1.-dot(eye,midway)),5.);
  float open=smoothstep(-.58,.43,dot(reflect(-eye,n),up));
  vec3 gloss=flux*(F*nl*shape*masking);
  vec3 sky=uSkylight*(.36+.64*open)*(.018+.18*pow(1.-nv,4.))*(1.-.81*r);
  return gloss+sky;
}
void main(){
  #include <logdepthbuf_fragment>
  #if defined(REED_DEPTH)
    gl_FragColor=vec4(1.);
  #else
    vec3 up=groundUp(vP),sun=dirLight(vP),eye=normalize(cameraPosition-vP);
    vec3 n=normalize(vN);
    float h=heightAt(vP)+2.5;
    vec2 geo=vec2(atan(vP.x,2560.-vP.y)*.159154943,vP.z/20480.)+.5;
    float light=solarAccess(geo,up,sun)*cloudVisibility(vP,uAperture,uTime);
    float coverage=abs(vCast.x);
    if(coverage<.9999){
      float t=fract(52.982*(fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))));
      if(vCast.x>0.?t>coverage:t<1.-coverage)discard;
    }
    #ifdef REED
      vec3 front=gl_FrontFacing?n:-n;
      vec3 probe=normalize(.36*front+up);
      vec3 flux=uFlux*(light*localSunVisibility(vP,probe));
      float l=dot(sun,front);
      float direct=.729*max(0.,l)+.478*max(0.,-l)+.282*max(0.,dot(up,sun));
      float scatter=pow(max(0.,-dot(eye,sun)),6.)*.234;
      float fibre=1.+.062*cos(vT.x*18.)-.071*smoothstep(.44,.493,abs(vT.x-.5));
      float damp=.68+.32*smoothstep(.016,.234,h);
      vec3 lit=vTint.rgb*(uSkylight*.823+flux*((direct+scatter)/hPi))*fibre*damp;
      float wax=pow(max(0.,dot(front,normalize(sun+eye))),24.)*.0087;
      lit+=flux*wax*smoothstep(.02,.41,vTint.w);
    #else
      vec3 flux=uFlux*(light*localSunVisibility(vP,n));
      float grade=.083*(vCast.z-.5);
      #ifdef SCAN
        vec3 mineral=texture2D(uMineral,vT).rgb;
        vec3 albedo=texture2D(uStone,vT).rgb*vCast.y;
        vec2 slope=(mineral.xy-.5)*1.49;
        float r=clamp(mineral.z,.55,.936);
        grade+=.082*slope.x+.057*slope.y;
        n=brushed(n,slope);
      #else
        vec3 albedo=vTint.rgb;
        float r=.774;
      #endif
      float wet=1.-smoothstep(.089,.416,h+grade);
      albedo*=mix(vec3(1.17,1.15,1.12),vec3(.57,.606,.65),wet);
      float contact=.411+.589*smoothstep(-.11,.205,vTint.w);
      float zenith=.674+.31*dot(n,up);
      vec3 lit=albedo*(uSkylight*zenith+flux*(max(0.,dot(n,sun))/hPi));
      lit+=reflection(n,up,eye,sun,flux,mix(r,.36+.105*r,wet),wet);
      lit*=contact;
    #endif
    gl_FragColor=vec4(lightThroughAir(lit,vP),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  #endif
}`

export function finishes(app,pigment,grain){
  const uniforms={...app.land.ground.uniforms,uStone:{value:pigment},uMineral:{value:grain}}
  const create=(name,defines)=>new ShaderMaterial({name:'Riverbank • '+name,uniforms,
    side:defines.REED?DoubleSide:FrontSide,vertexShader:vertex,fragmentShader:fragment,defines})
  return {
    close:create('wet stone',{SCAN:1}),
    gravel:create('scree',{}),
    reeds:create('blade',{REED:1}),
    reedDepth:create('shadow',{REED:1,REED_DEPTH:1})
  }
}
