import {DoubleSide,ShaderMaterial} from 'three'
import {airGLSL} from '../land/haze.js'
import {reliefShadow} from '../land/relief.js'
import {shadowGLSL} from '../light/blocks.js'
import {localSunGLSL} from '../forest/ground.js'

const vertex=/* glsl */`
#include <common>
#include <logdepthbuf_pars_vertex>
#ifdef PLANT_DEPTH
  uniform float uTime;
#else
  ${airGLSL}
  ${shadowGLSL}
  ${localSunGLSL}
  ${reliefShadow}
  uniform sampler2D uForestShade;
  uniform float sunAccess;
  centroid varying vec3 vScatter;
  centroid varying vec3 vGloss;
#endif
attribute vec4 detail;
attribute vec4 root;
attribute vec4 habit;
attribute vec4 site;
uniform vec3 gardener;
uniform float reach;
uniform float horizon;
centroid varying vec2 vTex;

void main(){
  vec3 centre=root.xyz;
  float d=length(centre-gardener);
  vec3 up=vec3(normalize(vec2(0.,2560.)-centre.xy),0.);
  float variety=fract(habit.y*8.33+habit.z*19.79);
  float vigour=1.-smoothstep(.31,.985,d/(reach*(.71+.283*variety)));
  if(detail.x==1.)vigour=1.-smoothstep(.446,.991,d/(reach*(.862+.136*variety)));
  if(detail.x==5.){
    vigour=(1.-smoothstep(.44,.985,d/(reach*(.76+.24*variety))))*
      smoothstep(.41,.76,d/horizon)*(1.-smoothstep(3.,9.5,abs(dot(gardener-centre,up))));
  }
  if(vigour<=.001){
    gl_Position=vec4(2.,2.,2.,1.);
    return;
  }
  float width=root.w*(.69+.31*vigour);
  float height=habit.x*vigour;
  float stage=detail.x;
  float code=habit.w;
  float photo=0.;
  vec3 p=position;
  bool blade=stage==1.;
  bool stalk=stage==3.;
  bool head=stage==4.;
  if(stage==0.||stage==5.){
    photo=floor(code/6.)*6.+mod(code+detail.y,6.);
    p.z*=.47+variety*.68;
    if(stage==5.)p.z*=.963;
    if(detail.y>0.&&code<12.){
      p.xz+=vec2(.179-.036*variety,-.359+.077*habit.y)*(1.-smoothstep(.06,.471,dot(site.xy,site.xy)));
      p.y*=.872+.17*habit.z;
    }
    p.y*=1.+(uv.x-.5)*(habit.z*.39)+.162*(variety-.5);
    p.z+=p.y*(.074+.079*habit.z)*(uv.x-.5);
  }else if(stage==2.){
    photo=24.+mod(code,4.);
  }else if(stalk||head){
    if(code>=4.){
      gl_Position=vec4(2.,2.,2.,1.);
      return;
    }
    photo=28.+code;
    if(head)p.y+=.055*(habit.y*p.z-habit.z*p.x);
    p.x+=p.y*(.37-.74*variety);
    p.z+=p.y*(.51-.35*variety)-.61*p.y*(1.-p.y);
  }
  vec2 tile=vec2(mod(photo,8.),floor(photo/8.));
  vec2 st=vec2(uv.x,1.-uv.y);
  if((stage==0.||stage==5.)&&variety>.5)st.x=1.-st.x;
  vTex=(tile+.071429+.857142*clamp(st,0.,1.))/vec2(8.,4.);
  if(blade||stalk)vTex=vec2(-1.-uv.x,uv.y);
  vec3 tangent=vec3(up.y,-up.x,0.);
  mat2 azimuth=mat2(habit.y,habit.z,-habit.z,habit.y);
  vec2 radial=azimuth*p.xz;
  vec2 horizontal=radial*width;
  float rise=p.y*height+detail.w*width*vigour;
  // Feet follow the local facet. Tips prefer gravity over the local slope.
  float rooted=stage==2.?1.:1.-smoothstep(.0,1.,p.y);
  rise+=dot(site.xy,horizontal)*rooted;
  float time=uTime;
  float wave=dot(centre,vec3(.885,.473,.536));
  float gust=.47+.36*sin(wave-time*2.23)+.28*sin(wave*.67-time*1.04);
  float ripple=sin(6.83*time+wave*3.58+variety*4.3);
  float response=max(0.,rise)*max(.08,p.y);
  if(blade)ripple+=.595*sin(time*8.7+detail.y*4.12+wave*.38);
  vec2 breeze=vec2(.13*gust+.054*ripple,.047*gust-.027*ripple);
  horizontal+=breeze*response;
  rise-=.42*dot(breeze,breeze)*response;
  vec3 point=centre+tangent*horizontal.x+up*rise+vec3(0.,0.,horizontal.y);
  gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
  #include <logdepthbuf_vertex>
  #ifndef PLANT_DEPTH
    vec3 source=dirLight(point);
    vec3 soil=normalize(up-tangent*site.x-vec3(0.,0.,site.y));
    vec2 geo=vec2(atan(centre.x,2560.-centre.y)*.159154943,centre.z/20480.)+.5;
    float light=solarAccess(geo,up,source)*sunAccess;
    light*=localSunVisibility(point,soil);
    float cover=textureLod(uForestShade,geo,.49).r;
    float gap=site.w*(1.-.215*min(1.,1.63*cover));
    float exposed=clamp(.11+1.04*p.y,0.,1.);
    float bright=.423+.654*smoothstep(.02,.89,exposed);
    bright=mix(.943,bright,smoothstep(.0,.717,vigour));
    if(stage==5.)bright=.675+.243*bright;
    if(stage==2.)bright=.74+.25*uv.y;
    if(head)bright=1.03;
    vec3 shift=tangent*(radial.x+habit.y*.32)+vec3(0.,0.,radial.y+habit.z*.32);
    vec3 n=normalize(soil*(head?1.91:.47)+shift*(head?.72:1.15));
    float front=dot(n,source);
    float incidence=max(0.,dot(soil,source));
    float diffuse=.62*incidence+.313*max(.0,front)+.153*max(.0,-front);
    vec3 eye=normalize(gardener-point);
    float mu=max(0.,dot(-source,eye));
    float through=.129+.209*mu*mu;
    float access=light*(diffuse+through)/hPi;
    float dry=site.z;
    vec3 pigment=mix(vec3(.471,1.04,.794),vec3(.946,.948,.721),dry);
    if(head)pigment=vec3(.94,.978,1.);
    if(blade||stalk)pigment*=stalk?vec3(.161,.237,.069):vec3(.121,.183,.053);
    float tint=(.801+.38*variety)*detail.z;
    vec3 irradiance=uSkylight*(.846*gap)+uFlux*access;
    vScatter=irradiance*pigment*tint*bright;
    vec3 halfWay=normalize(source+eye);
    float wax=pow(max(.0,dot(n,halfWay)),21.)*.0064;
    vGloss=uFlux*light*wax*bright;
    vGloss+=uAir*uExtinction*d*.72;
  #endif
}
`

const fragment=/* glsl */`
#include <common>
#include <logdepthbuf_pars_fragment>
centroid varying vec2 vTex;
uniform sampler2D herbarium;
#ifndef PLANT_DEPTH
  centroid varying vec3 vScatter;
  centroid varying vec3 vGloss;
#endif
void main(){
  #ifdef PLANT_MSAA
    vec4 film=texture2D(herbarium,vTex,-.31);
  #else
    vec4 film=texture2D(herbarium,vTex,-.641);
  #endif
  if(vTex.x<0.)film=vec4(vec3(.97+.17*cos(vTex.x*7.)),1.);
  #ifdef PLANT_DEPTH
    if(film.a<.45)discard;
    gl_FragColor=vec4(1.);
  #else
    #ifdef PLANT_MSAA
      float alpha=smoothstep(.108,.771,film.a);
      if(alpha<.09)discard;
    #else
      // A hard half-coverage test turns tightly spaced blades into
      // opaque stripes when several of them share one pixel.
      float noise=fract(52.982*(fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))));
      if(film.a<.179+.605*noise)discard;
      float alpha=1.;
    #endif
    gl_FragColor=vec4(film.rgb*vScatter+vGloss,alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  #endif
  #include <logdepthbuf_fragment>
}
`

export function foliage(shared){
  const reach={value:1},horizon={value:1}
  const params={side:DoubleSide,shadowSide:DoubleSide,vertexShader:vertex,fragmentShader:fragment,
    uniforms:{...shared,reach,horizon}}
  const material=new ShaderMaterial({...params,name:'Canal plants • light'})
  const depth=new ShaderMaterial({...params,name:'Canal plants • shadow',defines:{PLANT_DEPTH:1}})
  function multisample(active){
    if(material.alphaToCoverage===active)return
    material.alphaToCoverage=active
    material.defines=active?{PLANT_MSAA:1}:{}
    material.needsUpdate=true
  }
  return {material,depth,reach,horizon,multisample}
}
