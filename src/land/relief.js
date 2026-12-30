import {seatCoverage} from '../sky/coverage.js';
import {bearingShade} from '../sky/umbra.js';
import {sampleHorizon,solarCover} from './solar-plate.js';
import {terrainPlates} from './plates.js';
import {soilMaps,groundSkin} from './soil.js';
import {fieldAccess,cropsGLSL} from './crops.js';
import {forestShadeGLSL,localSunUniforms,localSunGLSL} from '../forest/ground.js';
import {shadowGLSL} from '../light/blocks.js';
import * as T from 'three';
import {C,L,toXYZ,toSHZ} from '../base/space.js';
import {airGLSL} from './haze.js';
import {relief} from './survey.js';
import {cloudShadowGLSL} from '../clouds/index.js';
import {bankGLSL} from '../riparian/silt.js';
import {refineBank,crestGLSL,parkGLSL} from './foreshore.js';

const facets=16,capacity=3072;
export const surfaceGLSL=/*glsl*/`
// Some GPUs return a half float even for an interpolated R16F sample.
// At the summit the next representable number may be half a metre away.
// The innermost patches carry fractional texel positions. Reconstruct
// those vertices in high precision, matching the planting and seating grid.
float surveyMix(vec2 p,int layer,int end){
  ivec2 i=clamp(ivec2(floor(p)),ivec2(0),ivec2(end-1));
  vec2 f=clamp(p-vec2(i),0.,1.);
  ivec3 q=ivec3(i,layer);
  float a=texelFetch(uDEM,q,0).r;
  float b=texelFetch(uDEM,q+ivec3(1,0,0),0).r;
  float c=texelFetch(uDEM,q+ivec3(0,1,0),0).r;
  float d=texelFetch(uDEM,q+ivec3(1,1,0),0).r;
  return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);
}
float surfacePoint(vec2 sz,vec2 uv,float span){
  // Large patches already have a whole number of texels per edge segment.
  if(span>=.0078125)return highPoint(sz);
  float fine=0.;
  float a=max(abs(sz.x),abs(sz.y));
  if(a<768.){
    fine=surveyMix(sz+768.,1,1536);
    if(a<=672.)return fine;
  }
  float full=surveyMix(uv*2048.,0,2048);
  return mix(fine,full,smoothstep(672.,768.,a));
}
`;
const vertex=/*glsl*/`
#include <common>
#include <logdepthbuf_pars_vertex>
${relief}
${surfaceGLSL}
${crestGLSL}
attribute vec3 tile;
varying vec2 vT;
varying vec3 vP;
varying vec3 vN;
varying float vHeight;
varying vec3 vRelative;
void main(){
  vT=tile.xy+position.xy*tile.z;
  vec2 sz=scaleSurvey*(vT-.5);
  fitCrest(sz,vT,tile.z);
  float h=surfacePoint(sz,vT,tile.z);
  float skirt=position.z*min(40.,2.+tile.z*1780.);
  vP=conform(sz,h+skirt);
  float quality=smoothstep(660.,820.,max(abs(sz.x),abs(sz.y)));
  float d=mix(1.,8.,quality);
  vec2 stepX=vec2(d,0.);
  vec2 slope=vec2(highPoint(sz-stepX)-highPoint(sz+stepX),
                  highPoint(sz-stepX.yx)-highPoint(sz+stepX.yx));
  // The metric along s contracts in proportion to the local radius.
  slope.x*=2560./(2560.-h);
  float a=sz.x/2560.;
  float c=cos(a),s=sin(a);
  vN=normalize(vec3(c*slope.x-s*2.*d,s*slope.x+c*2.*d,slope.y));
  vHeight=h;
  vRelative=vP-cameraPosition;
  gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
  #include <logdepthbuf_vertex>
}
`;

export const groundReceiverGLSL=/*glsl*/`
// A smoothly lit hillside can still change its slope abruptly across
// one cell. Use the triangle plane for projection and keep the interpolated
// normal for diffuse light. Subtract the camera before interpolation so a
// shallow close-up remains precise at the ends of the cylinder.
varying vec3 vRelative;
vec3 groundReceiver(vec3 n){
  vec3 plane=cross(dFdx(vRelative),dFdy(vRelative));
  vec3 receiver=plane*inversesqrt(max(dot(plane,plane),1.e-25));
  return dot(receiver,n)<.50?n:receiver;
}
`;

const access=/*glsl*/`
float solarAccess(vec2 uv,vec3 normal,vec3 sun){
  vec3 horizon=readHorizon(uv)*1.5707963;
  float elevation=asin(clamp(dot(normal,sun),-1.,1.));
  float azimuth=abs(sun.z);
  float rim=mix(horizon.y,horizon.x,step(0.,sun.z*-1.));
  float shadow=mix(0.,mix(horizon.z,rim,smoothstep(.02,.126,abs(sun.x))),smoothstep(.81,.946,azimuth));
  return smoothstep(shadow-.016,shadow+.043,elevation);
}
`;

export const reliefShadow=/*glsl*/`
uniform sampler2D uHorizon;
vec3 readHorizon(vec2 uv){return textureLod(uHorizon,uv,0.).xyz;}
${access}
`;

export const surveyNormals=/*glsl*/`
// The displacement mesh can be several hectares per face at the far side.
// Use the native survey slopes while a 16–20 m landform still resolves.
uniform highp sampler2DArray uDEM;
float outerHeight(vec2 uv){
  return textureLod(uDEM,vec3((vec2(fract(uv.x),clamp(uv.y,0.,1.))*2048.+.5)/2049.,0.),0.).r;
}
vec3 surveyedSlope(vec3 n,vec3 up,vec2 uv,float h,float d,vec2 p){
  vec2 sx=dFdx(p),sy=dFdy(p);
  float footprint=max(dot(sx,sx),dot(sy,sy));
  float strength=smoothstep(680.,1400.,d)*(1.-smoothstep(100.,430.,footprint));
  if(strength<=.001)return n;
  const vec2 cell=vec2(1./2048.,0.);
  vec2 delta=vec2(outerHeight(uv-cell)-outerHeight(uv+cell),
                 outerHeight(uv-cell.yx)-outerHeight(uv+cell.yx));
  delta*=vec2((1024./16084.95438638)*2560./(2560.-h),.05);
  vec3 actual=vec3(up.x+up.y*delta.x,up.y-up.x*delta.x,delta.y);
  return normalize(mix(n,normalize(actual),strength));
}
`;

const fragment=/*glsl*/`
#include <common>
#include <logdepthbuf_pars_fragment>
${airGLSL}
${bankGLSL}
${cloudShadowGLSL}
#define GROUND_RECEIVER
${shadowGLSL}
${groundReceiverGLSL}
${localSunGLSL}
uniform sampler2D uCover;
#ifdef PACKED_HORIZON
${sampleHorizon}
vec3 readHorizon(vec2 uv){return packedHorizon(uv);}
${access}
#else
${reliefShadow}
#endif
${groundSkin}
#ifdef SOIL
${parkGLSL}
#endif
${forestShadeGLSL}
${bearingShade}
varying vec2 vT;
varying vec3 vP;
varying vec3 vN;
varying float vHeight;
uniform sampler2D uLand;
#ifdef SOIL
${cropsGLSL}
#endif
uniform sampler2D uTile;
uniform float uOpacity;
uniform vec2 uQuadrant;
${surveyNormals}
float r21(vec2 p) {
  vec3 q=fract(vec3(p.xyx)*vec3(.14321,.11369,.13787));
  q+=dot(q,q.yzx+19.27);
  return fract((q.x+q.y)*q.z);
}
void main(){
  #include <logdepthbuf_fragment>
  vec3 norm=normalize(vN);
  vec3 incident=dirLight(vP);
  vec3 orientation=groundUp(vP);
  vec2 loc=vec2(16084.95439,20480.)*(vT-.5);
  vec2 local=vT*2.-uQuadrant;
  vec3 c0=texture2D(uLand,vT).rgb;
  vec3 base=c0;
  #ifndef BASE_MAP_ONLY
    vec3 c1=texture2D(uTile,local).rgb;
    vec2 edge=min(local,1.-local);
    base=mix(c0,c1,uOpacity*smoothstep(.00004,.00051,min(edge.x,edge.y)));
  #endif
  vec3 cover=texture2D(uCover,vT).rgb;
  float dist=distance(vP,cameraPosition);
  vec3 foundation=groundReceiver(norm);
  norm=surveyedSlope(norm,orientation,vT,vHeight,dist,loc);
  // Aerial views see the top of the cereal. The resolved local shadows
  // belong on the actual culms and the exposed earth between drills.
  float earsHeight=0.;
  #ifdef SOIL
    vec3 atlas=base;
    float moisture=0.;
    BankSection park=parkSection(loc,vHeight,dist);
    // The full-height reaches replace every grass and rock sample below
    // the coping. Avoid shading those hidden layers a second time.
    bool masonry=park.weight>.999&&vHeight<-.25&&park.uv.x> -297.&&park.uv.x<203.;
    if(!masonry){
      float exposed=0.;
      if(dist<372.&&textureSize(uLand,0).x==2048&&textureLod(uLand,vT,0.).a<.998){
        float flank=plotCoverage(vT,191.);
        if(flank>.01)exposed=smoothstep(.09,.91,flank+.223*alluvium(loc*.222).y);
      }
      norm=turfNormal(park,vHeight,orientation,norm);
      base=silt(loc,-2.5,dist,vHeight,cover,orientation,norm,base,exposed,moisture);
      base=cultivated(loc,vT,atlas,base,cover,dist,vHeight,orientation,norm,earsHeight);
    }
  #endif
  base=bankTint(loc,vHeight,base);
  #ifdef SOIL
    base=shoreSurface(park,loc,vHeight,dist,orientation,norm,base,atlas,moisture);
  #endif
  float light=solarAccess(vT,orientation,incident)*cloudVisibility(vP,uAperture,uTime)*localSunVisibility(vP+orientation*earsHeight,foundation);
  vec3 sky=uSkylight*(.88-.245*cover.g-.16*cover.r);
  vec2 shelter=forestVisibility(vT,vP,incident,orientation,base,light);
  vec2 pier=pierVisibility(vP,incident,loc);
  light*=pier.y;sky*=pier.x;
  light*=shelter.y;sky*=shelter.x;
  float value=dot(base,vec3(.2126,.7152,.0722));
  base=mix(vec3(value),base,1.175)*vec3(1.18,1.16,1.08);
  vec3 col=max(base,vec3(.021))*(sky+uFlux*(light*max(0.,dot(norm,incident))/hPi));
  #ifdef SOIL
    if(moisture>.001)col+=wetReturn(norm,orientation,normalize(cameraPosition-vP),incident,sky,uFlux*light,moisture);
  #endif
  // The irrigated reach articulates its service paths and allotments at night.
  vec2 garden=loc/vec2(14.,17.);
  float lantern=r21(floor(garden));
  float glow=exp(-dot(fract(garden)-.5,fract(garden)-.5)*126.);
  col+=vec3(.87,.52,.23)*uNight*cover.r*
       (.0019+.093*mix(glow,.026,smoothstep(6500.,10800.,dist))*smoothstep(.55,.81,lantern));
  gl_FragColor=vec4(lightThroughAir(col,vP),1.);
}
`;

function patch(){
  const n=facets,indices=[],pos=[];
  const id=(i,j)=>i+j*(n+1);
  for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
    pos.push(i/n,j/n,0);
    if(i<n&&j<n){
      const b=id(i,j);
      indices.push(b,b+n+1,b+1,b+1,b+n+1,b+n+2);
    }
  }
  for(let e=0;e<4;e++){
    let prev;
    for(let i=0;i<=n;i++){
      const top=[id(0,i),id(i,n),id(n,n-i),id(n-i,0)][e];
      const skirt=pos.length/3;pos.push(pos[top*3],pos[top*3+1],-1);
      if(i>0)indices.push(prev,skirt-1,top,top,skirt-1,skirt);
      prev=top;
    }
  }
  const g=new T.InstancedBufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(indices);
  return g;
}

// Touch devices may expose only sixteen fragment slots. Three also allocates
// vertex samplers from that pool. Preserve the surveyed normal scans by using
// independent layers, including each layer's mip chain and repeat edges.
function soilLayers(depot,uniforms){
  const flat=new Uint8Array(12);
  for(let i=0;i<12;i+=4)flat.set([128,128,255,255],i);
  const fallback=new T.DataArrayTexture(flat,1,1,3);
  fallback.needsUpdate=true;
  const sampler=uniforms.uSoilNormals={value:fallback};
  const scans=[uniforms.n_meadow.value,uniforms.n_cliff.value,uniforms.n_bank.value];
  depot.ready().then(()=>{
    const n=Math.max(...scans.map(t=>t.image.width));
    const c=document.createElement('canvas');
    c.width=c.height=n;
    const ctx=c.getContext('2d',{willReadFrequently:true});
    const data=new Uint8Array(n*n*4*scans.length);
    for(const [i,map] of scans.entries()){
      ctx.setTransform(1,0,0,map.flipY?-1:1,0,map.flipY?n:0);
      ctx.drawImage(map.image,0,0,n,n);
      data.set(ctx.getImageData(0,0,n,n).data,i*n*n*4);
    }
    c.width=c.height=0;
    const t=new T.DataArrayTexture(data,n,n,scans.length);
    t.name='Soil grain · measured normals';
    t.wrapS=t.wrapT=T.RepeatWrapping;
    t.magFilter=T.LinearFilter;
    t.minFilter=T.LinearMipmapLinearFilter;
    t.anisotropy=scans[0].anisotropy;
    t.generateMipmaps=true;
    t.needsUpdate=true;
    sampler.value=t;
    fallback.dispose();
  }).catch(error=>console.warn('Using broad terrain normals',error));
}
export function countryside(scene,depot,rig,survey,clouds,shadows,quality=2){
  shadows.setTerrain?.(survey.height);
  const uniforms={
    ...rig.uniforms,...clouds.shadowUniforms,...shadows.uniforms,
    uLand:{value:depot.loader.load('/geography/land.webp')},
    uDEM:{value:survey.land.map},uPort:{value:survey.quay.map},uCover:{value:survey.cover},
    uHorizon:{value:survey.horizon},uForestShade:{value:null},...localSunUniforms(),...(depot.field?soilMaps(depot):{})
  };
  const defines={GROUND_CASTER:1};
  if(depot.field)defines.SOIL=1;
  if(depot.compact)defines.BASE_MAP_ONLY=1;
  if(depot.field&&depot.ready&&(depot.maxTextures<=18||depot.compact)){
    defines.NORMAL_LAYERS=1;
    soilLayers(depot,uniforms);
  }
  // Three counts the vertex slot used for displacement against the same
  // limit as the fragment set. Keep full aerial detail on narrow desktops.
  if(!depot.compact&&depot.maxTextures<=16&&depot.field&&depot.ready){
    uniforms.uCover.value=solarCover(survey.cover,survey.horizon);
    defines.PACKED_HORIZON=1;
  }
  const albedo=t=>{
    t.colorSpace=T.SRGBColorSpace;t.flipY=false;t.anisotropy=depot.compact?4:12;
    return t;
  };
  albedo(uniforms.uLand.value);
  survey.fieldTracks=fieldAccess(uniforms.uLand.value);
  const group=new T.Group(),parts=[];
  group.name='Tamarind valley · ©swisstopo';
  const base=patch();
  scene.add(group);
  let triangles=0;
  for(let j=0;j<2;j++)for(let i=0;i<2;i++){
    const g=new T.InstancedBufferGeometry();
    g.setAttribute('position',base.attributes.position);g.setIndex(base.index);
    const tile=new T.InstancedBufferAttribute(new Float32Array(capacity*3),3).setUsage(T.DynamicDrawUsage);
    g.setAttribute('tile',tile);g.instanceCount=0;
    const u={...uniforms,uTile:{value:uniforms.uLand.value},uOpacity:{value:0},uQuadrant:{value:new T.Vector2(i,j)}};
    const mat=new T.ShaderMaterial({name:'Folded landscape',defines,uniforms:u,vertexShader:vertex,fragmentShader:fragment});
    const mesh=new T.Mesh(g,mat);mesh.frustumCulled=false;
    mesh.name='Hills '+i+j;
    group.add(mesh);
    parts.push({g,tile,u,i,j,mesh});
  }
  const temp=new T.Vector3(),p=new T.Vector3(),last=new T.Vector3(1e6,1e6,1e6);
  let level=quality;
  let tolerance;
  function updateLOD(eye,force=false){
    if(eye.distanceToSquared(last)<1.56&&!force)return;
    last.copy(eye);
    triangles=0;
    toSHZ(eye,p);
    tolerance=[1.6,2.28,3.21,4.07][level];
    for(const {g,tile,mesh,i,j} of parts){
      let n=0;
      function cut(x,z,size){
        const s=(x+size*.5-.5)*C, fz=(z+size*.5-.5)*L;
        const h=survey.height(s,fz);
        const min=h>15||Math.abs(s)>812||Math.abs(fz)>812?1/2048:1/16384;
        const radius=tileDistance(size);
        if(size>min&&(toXYZ(s,h,fz,temp).distanceToSquared(eye)<radius*radius||refineBank(s,fz,size,p,level)||seatCoverage(x,z,size,level))){
          // Visit the observer's child first. Its depth can reject distant
          // ground hidden by the wall or a ridge before sampling the soil.
          const sub=size*.5;
          const a=p.x<s?x:x+sub,b=p.x<s?x+sub:x;
          const c=p.z<fz?z:z+sub,d=p.z<fz?z+sub:z;
          cut(a,c,sub);cut(b,c,sub);cut(a,d,sub);cut(b,d,sub);
        }else tile.setXYZ(n++,x,z,size);
      }
      cut(i*.5,j*.5,.5);
      if(n>capacity)throw Error('Terrain instance budget exceeded at '+n);
      g.instanceCount=n;mesh.visible=n!==0;
      tile.clearUpdateRanges();tile.addUpdateRange(0,n*3);tile.needsUpdate=true;
      triangles+=n*g.index.count/3;
    }
  }
  function tileDistance(size){return size*17500*tolerance}
  const plates=terrainPlates(parts,uniforms.uLand.value,albedo,depot.compact,quality);
  updateLOD(new T.Vector3(0,55,0));
  return {group,parts,detail:plates.detail,uniforms,updateLOD,
    setQuality(n){level=n;last.x=1e6;plates.setQuality(n)},
    get pendingDetail(){return plates.pending},
    get triangles(){return triangles}
  };
}

