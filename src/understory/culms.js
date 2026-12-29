// The same stand passes from individual culms to a few folded sprays.
// In both layers positions are expressed relative to a surveyed root.
// The gust travels across many rows and lags at a heavy ear.
import {DoubleSide,ShaderMaterial,InstancedBufferGeometry,Float32BufferAttribute} from 'three'
import {remoteFactor} from './sowing.js'
import {airGLSL} from '../land/haze.js'
import {reliefShadow} from '../land/relief.js'
import {shadowGLSL} from '../light/blocks.js'
import {localSunGLSL} from '../forest/ground.js'

export function drills(wide=false){
  const pos=[],uv=[],indices=[]
  const n=wide?2:1
  for(let panel=0;panel<n;panel++)for(let side=0;side<2;side++){
    const i=pos.length/3
    for(let k=0;k<=2;k++)for(let j=0;j<2;j++){
      const t=k*.5,u=(panel+j)/n-.5
      const x=u*(.952+.132*t)+(side?.023:-.039)*t
      const z=(side?.109:-.097)+.13*Math.abs(u)+.17*t*t+.13*u*t
      if(side===0)pos.push(x,t,z)
      else pos.push(-z-.163*x,t*.976,x-.25*z)
      uv.push(side?1.-j:j,t)
    }
    for(const a of [i,i+2])indices.push(a,a+1,a+2,a+2,a+1,a+3)
  }
  const geo=new InstancedBufferGeometry()
  geo.name='Three drills • gleam and relief'
  geo.setAttribute('position',new Float32BufferAttribute(pos,3))
  geo.setAttribute('uv',new Float32BufferAttribute(uv,2))
  geo.setIndex(indices)
  return geo
}

const vertex=/*glsl*/`
#include <common>
#include <logdepthbuf_pars_vertex>
#ifdef CULM_DEPTH
  uniform float uTime;
#else
  ${airGLSL}
  ${shadowGLSL}
  ${localSunGLSL}
  ${reliefShadow}
  uniform sampler2D uForestShade;
  uniform float sunAccess;
  centroid varying vec3 vLight;
  centroid varying vec3 vHaze;
#endif
attribute vec4 root;
attribute vec4 habit;
attribute vec4 site;
uniform vec3 gardener;
uniform float reach;
uniform float horizon;
#ifdef CULM_PLUME
  centroid varying vec2 vTex;
#else
  attribute vec3 pigment;
#endif
void main(){
  vec3 stem=root.xyz;
  vec3 up=vec3(normalize(vec2(0.,2560.)-stem.xy),0.);
  vec3 U=vec3(up.y,-up.x,0.);
  vec3 V=vec3(0.,0.,1.);
  float v=site.z;
  vec3 tip=stem+up*(.674*habit.x);
  float d=distance(tip,gardener);
  mat2 yaw=mat2(habit.y,habit.z,-habit.z,habit.y);
  vec2 offset=yaw*position.xz;
  float height=position.y;
  float span=root.w;
  #ifdef CULM_PLUME
    float variety=fract(habit.w*.374+v*7.216);
    bool broad=span>1.;
    float near=smoothstep(.432,.84,d/horizon+.244*(variety-.45));
    float rangeScale=site.w<0.?${remoteFactor}:1.;
    float far=1.-smoothstep(.551,.993,d/(rangeScale*reach*(.653+.344*variety)));
    // At steep elevation a folded panel projects mainly its top edge.
    // Exchange it for the top surface as the ground resolves the rows.
    float elevation=dot(up,gardener-tip)/max(.01,d);
    float overhead=smoothstep(.32,.918,elevation);
    float high=smoothstep(5.,19.,d*elevation);
    far*=1.-high*overhead;
    if(broad)far*=1.-smoothstep(.79,1.124,d*elevation/reach);
    float weight=near*far;
    float index=mod(habit.w+floor(float(gl_VertexID)/6.)*3.,8.);
    vTex=(vec2(mod(index,4.),floor(index/4.))+.0625+.875*vec2(uv.x,1.-uv.y))/vec2(4.,2.);
    span*=smoothstep(0.,broad?.61:.39,weight);
    float riseWeight=broad?mix(.421,1.,far):mix(.49,1.,far);
    height*=.94*(.94+.13*variety)*(.78+.22*near)*riseWeight;
  #else
    float weight=1.-smoothstep(.796,.996,d/(reach*(.823+.176*v)));
    span*=weight;
    height*=.92+.08*weight;
  #endif
  if(weight<.008){
    gl_Position=vec4(2.,2.,2.,1.);
    return;
  }
  vec2 radial=offset*span;
  // Moving a distant spray down into the unresolved layer does not
  // turn an ear into a root. Keep the anatomical height for shading.
  float top=clamp(position.y*1.21,0.,1.);
  float rise=height*habit.x+dot(radial,site.xy)*(1.-top);
  float phase=dot(stem,vec3(.681,.413,.579));
  float drift=sin(phase*.62-1.612*uTime);
  float gust=.304+.252*drift+.316*sin(phase*1.32-2.19*uTime);
  float flutter=sin(phase*3.23+v*1.718-4.971*uTime+.59*top);
  float push=.089*gust+.014*flutter;
  vec2 bend=vec2(push,.257*push+.011*sin(phase-3.76*uTime+.479*top));
  radial+=bend*top*rise;
  rise-=.495*dot(bend,bend)*rise*top;
  vec3 point=stem+U*radial.x+V*radial.y+up*rise;
  gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
  #include <logdepthbuf_vertex>
  #ifndef CULM_DEPTH
    vec3 eye=normalize(gardener-point),source=dirLight(point);
    vec3 soil=normalize(up-U*site.x-V*site.y);
    vec2 map=vec2(atan(stem.x,2560.-stem.y)*.159154943,stem.z/20480.)+.5;
    float visible=solarAccess(map,up,source)*sunAccess;
    visible*=localSunVisibility(point,soil);
    float shade=abs(site.w)*(1.-.3*min(1.,1.63*textureLod(uForestShade,map,.49).r));
    float back=max(0.,dot(-source,eye));
    float incidence=max(0.,dot(source,soil));
    float ambient=mix(.16,1.,smoothstep(.19,.854,top))*shade;
    float pass=smoothstep(.331,.859,top);
    #ifdef CULM_PLUME
      // At distance each filtered sample includes progressively more
      // of the sunlit cluster and fewer gaps into the shaded stems.
      // Thinner tiers collapse sooner. Use their own apparent crown
      // coverage when replacing the lower stem by the sunlit top.
      float remote=smoothstep(13.,max(18.,reach*.796),d);
      float crest=smoothstep(.127,.492,dot(eye,up));
      float filled=mix(.475*crest,1.,remote);
      pass=mix(pass,1.,.85*filled);
      ambient=mix(ambient,shade,.83*filled);
    #endif
    vec3 transmission=vec3(.505,.338,.112)*(.03+.63*back*back);
    vec3 tone=mix(vec3(.819,.922,.95),vec3(1.151,1.057,1.014),v);
    #ifdef CULM_PLUME
      vec3 factor=vec3(incidence*.836+.165)+transmission;
      vec3 grain=tone;
      float wax=.0026+.0038*v;
    #else
      vec2 n=yaw*normal.xz;
      vec3 leaf=normalize(U*n.x+V*n.y+up*(normal.y-dot(bend,n)*top));
      if(dot(leaf,eye)<0.)leaf=-leaf;
      float front=dot(leaf,source);
      vec3 factor=vec3(incidence*.44+.407*max(0.,front)+.18*max(0.,-front)+.067)+transmission;
      float angle=clamp(dot(leaf,normalize(source+eye)),0.,1.);
      float wax=.043*pow(angle,21.);
      vec3 grain=pigment*tone;
    #endif
    vLight=grain*(uSkylight*(.93*ambient)+uFlux*(pass*visible/hPi)*factor);
    vHaze=uAir*uExtinction*.702*d+uFlux*(wax*pass*visible);
  #endif
}
`
const fragment=/*glsl*/`
#include <common>
#include <logdepthbuf_pars_fragment>
#ifdef CULM_PLUME
  uniform sampler2D earsAtlas;
  centroid varying vec2 vTex;
#endif
#ifndef CULM_DEPTH
  centroid varying vec3 vLight;
  centroid varying vec3 vHaze;
#endif
void main(){
  #include <logdepthbuf_fragment>
  vec4 film=vec4(1.);
  #ifdef CULM_PLUME
    film=texture2D(earsAtlas,vTex,-.27);
    #ifdef CULM_DEPTH
      if(film.a<.49)discard;
    #elif defined(CULM_MSAA)
      film.a=smoothstep(.14,.756,film.a);
      if(film.a<.084)discard;
    #else
      float dust=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
      if(film.a<.178+.59*dust)discard;
      film.a=1.;
    #endif
  #endif
  #ifdef CULM_DEPTH
    gl_FragColor=vec4(1.);
  #else
    gl_FragColor=vec4(film.rgb*vLight+vHaze,film.a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  #endif
}
`

export function culms(shared,spray){
  const reach={value:1},horizon={value:1}
  const defines=spray?{CULM_PLUME:1}:{}
  const params={side:DoubleSide,shadowSide:DoubleSide,vertexShader:vertex,fragmentShader:fragment,
    uniforms:{...shared,reach,horizon}}
  const name=spray?'Turning grain':'Tillers'
  const material=new ShaderMaterial({...params,name,defines})
  const depth=new ShaderMaterial({...params,name:name+' • shadow',defines:{...defines,CULM_DEPTH:1}})
  function multisample(active){
    const enabled=spray&&active
    if(material.alphaToCoverage===enabled)return
    material.alphaToCoverage=enabled
    material.defines=enabled?{...defines,CULM_MSAA:1}:defines
    material.needsUpdate=true
  }
  return {material,depth,reach,horizon,multisample}
}

