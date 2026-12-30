import * as T from 'three'
import {shadowGLSL} from '../light/blocks.js'
import {airGLSL} from '../land/haze.js'
import {cloudShadowGLSL} from '../clouds/index.js'

export const motion=/*glsl*/`
attribute vec4 twig;
uniform float uTime;
vec3 swayGrove(vec3 p) {
  mat3 basis=mat3(instanceMatrix);
  vec3 origin=instanceMatrix[3].xyz;
  vec3 point=basis*p+origin;
  vec3 upright=normalize(basis[1]);
  // The breeze follows a common arc, irrespective of each tree's yaw.
  vec3 east=normalize(vec3(upright.y,-upright.x,0.));
  vec3 wind=east*.75+vec3(0.,0.,-.64);
  float phi=dot(point,vec3(.138,.071,-.174));
  float wave=sin(phi+1.126*uTime)+.47*sin(1.66*phi+.84*uTime)+.22*sin(2.32*phi+2.03*uTime);
  float leaf=sin(point.z*2.46+point.x*3.8+3.52*uTime+.64*wave)
            *sin(point.y*3.19-point.z*1.57+2.12*uTime);
  vec3 move=.081*wind*twig.x*wave+(.036*upright+.021*wind)*leaf*twig.y;
  vec3 square=vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2]));
  return p+vec3(dot(move,basis[0]),dot(move,basis[1]),dot(move,basis[2]))/square;
}
`

export const coverage=/*glsl*/`
float groveNoise(){
  #ifdef SURVEY_TREE
    // Stratify each four-pixel group and vary the order across groups.
    // The paired detail levels must agree on the rank of a pixel.
    uvec2 pixel=uvec2(gl_FragCoord.xy);
    uvec2 tile=pixel>>1u;
    uint bits=(tile.x*514229u)^(tile.y*672037u);
    bits=(bits^(bits>>15u))*0x85ebca6bu;
    bits^=bits>>16u;
    uint slot=(((pixel.x^pixel.y)&1u)*2u+(pixel.y&1u))^(bits&3u);
    return (float(slot)+(float((bits>>2u)&255u)+.5)/256.)*.25;
  #else
    return fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  #endif
}
void transition(float keep){
  if(keep>=.9999)return;
  float r=groveNoise();
  if(keep>=0. ? r>=keep : r<1.+keep) discard;
}
float overlap(float keep,bool multisample){
  if(abs(keep)>=.9999)return 1.;
  if(!multisample){
    transition(keep);
    return 1.;
  }
  // A sample shared by both levels resolves against whichever leaf is
  // closer. Keep one surface intact until the other has enough coverage.
  float area=smoothstep(.017,.719,abs(keep));
  if(area<.025)discard;
  return area>.995?1.:clamp(area+.227*(groveNoise()-.5),0.,1.);
}
float leafEdge(vec2 st) {
  float footprint=max(1.,length(fwidth(st)*2048.));
  return mix(.408,.235,smoothstep(1.,15.,footprint));
}
`

const vertex=/*glsl*/`
#include <common>
#include <logdepthbuf_pars_vertex>
#include <shadowmap_pars_vertex>
${motion}
uniform vec3 uAperture;
varying vec3 vWorld;
varying vec3 vStem;
varying vec3 vNormalG;
varying vec2 vMap;
varying vec4 vParams;
varying vec3 vCondition;
#ifdef PLANTED
  varying float vRow;
  attribute vec4 sideAccess;
  attribute float skyAccess;
#endif
void main(){
  vec3 moved=swayGrove(position);
  vec4 worldPosition=modelMatrix*instanceMatrix*vec4(moved,1.);
  vec4 mvPosition=viewMatrix*worldPosition;
  vWorld=worldPosition.xyz;
  mat3 basis=mat3(instanceMatrix);
  vStem=basis*position;
  vec3 scale2=vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2]));
  vNormalG=normalize(mat3(modelMatrix)*basis*(normal/scale2));
  vMap=uv;
  float flags=floor(255.*twig.z+.5);
  float kind=mod(flags,8.);
  vParams=vec4(kind,.48+floor(flags/8.)*(1.12/31.),twig.w,instanceColor.x);
  vCondition=vec3(instanceColor.yz,cloudVisibility(vWorld,uAperture,uTime));
  #ifdef PLANTED
    vRow=floor(instanceColor.y);
    vCondition.x=vRow<0.?instanceColor.y+2.:(fract(instanceColor.y)-.5)*2.12;
    if(vRow< -3.5)vCondition.x+=3.;
    if(kind>4.5){
      // Directional transmittance of the individual twigs represented by
      // this distant spray. Store the scalar in the unused tissue range.
      vec3 L=normalize((uAperture-vWorld)*basis/sqrt(scale2));
      vec2 w=L.xz*L.xz;
      vec2 side=mix(sideAccess.yw,sideAccess.xz,step(vec2(0.),L.xz));
      float horizon=dot(side,w)/max(.0001,w.x+w.y);
      vParams.x=5.+mix(horizon,skyAccess,smoothstep(.265,1.,L.y));
    }
  #endif
  vec3 bias=vNormalG;
  if(kind>3.5&&dot(bias,uAperture-vWorld)<0.) bias=-bias;
  vec3 transformedNormal=mat3(viewMatrix)*bias;
  gl_Position=projectionMatrix*mvPosition;
  #include <logdepthbuf_vertex>
  #include <shadowmap_vertex>
}
`

export const cloudsFor=clouds=>clouds?.shadowUniforms?cloudShadowGLSL:/*glsl*/`
float cloudVisibility(vec3 worldPosition,vec3 aperture,float elapsedSeconds){return 1.;}
`

export function streetGLSL(shadows){
  return shadows?.uniforms ? shadowGLSL : /*glsl*/`
    float shadowVisibility(vec3 world,vec3 normal){return 1.;}
  `
}

const body=/*glsl*/`
varying vec3 vWorld;
varying vec3 vStem;
varying vec3 vNormalG;
varying vec2 vMap;
varying vec4 vParams;
varying vec3 vCondition;
uniform sampler2D wood;
uniform sampler2D woodFinish;
uniform sampler2D sprigs;
uniform sampler2D sprigFinish;
#ifdef PLANTED
  varying float vRow;
  uniform bool uLeafAA;
#endif
#ifdef COVERAGE_PASS
  uniform bool uCoverageOnly;
#endif
uniform bool receiveShadow;
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
vec3 relief(vec3 n,vec3 dx,vec3 dy,vec2 u,vec2 v,vec2 slopes,float weight){
  // Reconstruct a tangent frame from undivided coordinates. The wrapping
  // seam must not choose a different mip or flip the normal perturbation.
  float orient=sign(u.x*v.y-u.y*v.x);
  vec3 across=dx*v.y-dy*u.y;
  vec3 along=dy*u.x-dx*v.x;
  float safe=max(dot(across,across),dot(along,along));
  float scale=orient*inversesqrt(max(1e-18,safe));
  return normalize(n+(across*slopes.x-along*slopes.y)*scale*weight);
}
void barkLayer(vec2 quadrant,vec2 p,vec2 dx,vec2 dy,out vec3 colour,out vec3 finish){
  vec2 st=(quadrant+.009375+.98125*fract(p))*.5;
  colour=textureGrad(wood,st,.490625*dx,.490625*dy).rgb;
  finish=textureGrad(woodFinish,st,.490625*dx,.490625*dy).rgb;
}
void bole(vec2 quadrant,vec3 offset,vec3 dx,vec3 dy,vec2 span,vec3 up,
          inout vec3 n,out vec3 pigment,out vec3 finish){
  // Three overlapping projections carry a continuous skin over branch unions.
  vec3 east=normalize(vec3(up.y,-up.x,0.));
  vec3 north=vec3(0.,0.,1.);
  mat3 system=mat3(east,up,north);
  vec3 w=abs(n*system);
  w*=w; w=w*w*w;
  w/=max(dot(w,vec3(1.)),.01);
  vec3 p=offset*system;
  vec3 du=dx*system,dv=dy*system;
  vec3 a,b,c,A,B,C;
  barkLayer(quadrant,-p.zy/span,-du.zy/span,-dv.zy/span,a,A);
  barkLayer(quadrant,p.xz/span.x,du.xz/span.x,dv.xz/span.x,b,B);
  vec2 front=vec2(1.,-1.)/span;
  barkLayer(quadrant,p.xy*front,du.xy*front,dv.xy*front,c,C);
  pigment=mat3(a,b,c)*w;
  finish=mat3(A,B,C)*w;
  vec3 dn=w.x*(up*(A.y-.5)-north*(A.x-.5))+
          w.y*(east*(B.x-.5)-north*(B.y-.5))+
          w.z*(up*(C.y-.5)+east*(C.x-.5));
  n=normalize(n+1.61*(dn-n*dot(n,dn)));
}
vec3 lobe(vec3 n,vec3 eye,vec3 sun,float r,float f0){
  vec3 h=normalize(eye+sun);
  float nv=max(.04,dot(n,eye)),nl=max(0.,dot(n,sun));
  float nh=max(.0,dot(n,h)),vh=clamp(dot(eye,h),0.,1.);
  float a=r*r,a2=a*a,k=(r+1.)*(r+1.)*.125;
  float div=nh*nh*(a2-1.)+1.;
  float D=a2/(hPi*div*div);
  float G=nl/(nl*(1.-k)+k)/(nv*(1.-k)+k);
  float F=f0+(1.-f0)*pow(1.-vh,5.);
  return vec3(D*G*F*.25);
}
void main(){
  #include <logdepthbuf_fragment>
  vec2 du=dFdx(vMap),dv=dFdy(vMap);
  vec3 dp=dFdx(vWorld),dq=dFdy(vWorld);
  vec3 stemDx=dFdx(vStem),stemDy=dFdy(vStem);
  vec3 n=normalize(vNormalG);
  vec3 up=groundUp(vWorld);
  float threshold=leafEdge(vMap);
  float sampleArea=1.;
  #ifdef PLANTED
    sampleArea=overlap(vParams.w,uLeafAA&&vRow>=0.);
  #else
    transition(vParams.w);
  #endif
  bool tissue=vParams.x>3.5;
  vec3 albedo;
  vec3 finish;
  if(tissue){
    #ifdef PLANTED
      float footprint=length((abs(du)+abs(dv))*vec2(textureSize(sprigs,0)));
      float detail=vRow<0.?1.:.647+.353*smoothstep(36.,119.,footprint);
      // A distant envelope subtends a fraction of a pixel. Past a
      // quarter of its atlas cell the next mip includes other species.
      if(vParams.x>4.5)detail=min(detail,.0625/max(1e-6,max(length(du),length(dv))));
      du*=detail;dv*=detail;
    #endif
    vec4 sampleLeaf=textureGrad(sprigs,vMap,du,dv);
    #ifdef PLANTED
      if(uLeafAA&&vRow>=0.){
        sampleArea*=smoothstep(threshold-.18,threshold+.197,sampleLeaf.a);
        if(sampleArea<.08)discard;
      }else if(sampleLeaf.a<threshold)discard;
    #else
      if(sampleLeaf.a<threshold)discard;
    #endif
    albedo=sampleLeaf.rgb;
  }
  #ifdef COVERAGE_PASS
    if(uCoverageOnly){
      gl_FragColor=vec4(0.,0.,0.,sampleArea);
      return;
    }
  #endif
  if(tissue){
    finish=textureGrad(sprigFinish,vMap,du,dv).rgb;
  } else {
    float species=floor(vParams.x+.5);
    vec2 quadrant=vec2(mod(species,2.),floor(species/2.));
    if(vMap.x<-.5){
      vec2 span=species<.5?vec2(1.1,2.2):vec2(species<1.5?2.:species<2.5?2.15:1.8);
      bole(quadrant,vStem,stemDx,stemDy,span,up,n,albedo,finish);
    }else{
      barkLayer(quadrant,vMap,du,dv,albedo,finish);
    }
  }
  vec3 eye=normalize(cameraPosition-vWorld);
  vec3 light=dirLight(vWorld);
  float ao=vParams.z;
  float occlusion=vCondition.y;
  #ifdef WOODLAND
    // Root darkening from the crown's own shade and damp bark.
    if(!tissue&&vRow>=0.){
      float altitude=dot(vStem,up);
      float wet=1.-smoothstep(.065,.87+1.23*(finish.r-.5),altitude);
      albedo*=mix(vec3(1.),vec3(.53,.61,.41),wet);
      occlusion*=.49+.51*smoothstep(.1,7.75,altitude);
    }
  #endif
  float age=vCondition.x;
  float tint=tissue?age:age*.16;
  albedo*=vParams.y*vec3(1.+.18*tint,1.+.039*tint,1.-.16*tint);
  float grain=tissue?.92:.72;
  #ifdef PLANTED
    if(vRow>=0.&&tissue){
      bool willow=vRow>3.5&&vRow<5.5;
      albedo*=willow?vec3(.90,.924,1.02):vec3(1.01,.974,.904);
      if(willow&&vRow<4.5)albedo*=vec3(.83,.97,1.14);
      albedo*=1.+(willow?.205:.14)*age;
      grain=1.46;
    }
    if(vRow< -3.5&&tissue){
      // Purple-leaved pittosporum. The anthocyanin builds up after the
      // tips unroll, leaving this spring's well-lit ends yellow-green.
      float flush=smoothstep(1.066,1.363,vParams.y+.061*age+.191*(ao-.71));
      vec3 mature=vec3(.763,.274,.374)*dot(albedo,vec3(.291,.591,.118));
      albedo=mix(mature,albedo*vec3(1.55,1.22,.873),flush);
    }
  #endif
  if(vMap.x>-.5)n=relief(n,dp,dq,du,dv,finish.xy*2.-1.,grain);
  if(tissue&&dot(n,eye)<0.)n=-n;
  float rough=clamp(finish.b,.32,.99);
  float cosI=dot(n,light);
  vec3 response=vec3(max(cosI,0.));
  vec3 diffuseSky=uSkylight*(.57+.43*max(0.,dot(up,n)));
  if(tissue){
    float fwd=pow(max(0.,-dot(light,eye)),4.);
    response+=vec3(.71,.82,.49)*max(0.,-cosI)*(.72+.46*fwd);
    #ifdef WOODLAND
      // An unresolved spray contains both oriented and dispersed blades.
      // The mean positive cosine of isotropic normals is one quarter.
      // Unresolved slopes also broaden the reflected solar lobe.
      // Small bank shrubs lack a dedicated transfer channel. Their
      // leaves become unresolved over a 1.4–6 cm surface footprint.
      float blur=vRow<0.?smoothstep(.0002,.0036,min(dot(dp,dp),dot(dq,dq))):step(4.5,vParams.x);
      if(blur>0.){
        vec3 rear=vec3(.71,.82,.49)*(.72+.46*fwd);
        response=mix(response,.25*(vec3(1.)+rear),.51*blur);
        rough=sqrt(sqrt(min(.965,rough*rough*rough*rough+.541*blur)));
      }
    #endif
    response=.111+.87*response;
    diffuseSky=uSkylight*(.69+.235*abs(dot(n,up)));
  }
  // Resolve the dynamic sun before adding the approximate transmitted lobe.
  float cloud=vCondition.z;
  vec3 ns=normalize(vNormalG);
  float street=shadowVisibility(vWorld,dot(ns,light)<0.?-ns:ns);
  #ifdef PLANTED
    if(vParams.x>4.5)street=min(street,vParams.x-5.);
  #endif
  float direct=min(street,getShadowMask())*cloud*smoothstep(-.05,.04,dot(up,light));
  float opening=mix(.14,1.,smoothstep(.16,.86,ao));
  vec3 sky=albedo*diffuseSky*ao;
  vec3 reflected=lobe(n,eye,light,rough,tissue?.027:.035);
  float fresnel=pow(1.-clamp(dot(n,eye),.0,1.),5.);
  sky+=uSkylight*ao*(.0025+.021*fresnel)*(1.-.63*rough);
  vec3 colour=(sky+uFlux*direct*opening*(albedo*response/hPi+reflected))*occlusion;
  gl_FragColor=vec4(lightThroughAir(colour,vWorld),sampleArea);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`

export function woodlands(maps,uniforms,clouds,shadows){
  const surface=new T.ShaderMaterial({
    name:'Grove • branches and leaves',
    uniforms:{
      ...T.UniformsUtils.clone(T.UniformsLib.lights),
      ...uniforms,...clouds?.shadowUniforms,...shadows?.uniforms,
      wood:{value:maps.wood},woodFinish:{value:maps.woodFinish},
      sprigs:{value:maps.sprigs},sprigFinish:{value:maps.sprigFinish}
    },
    lights:true,side:T.DoubleSide,
    vertexShader:cloudsFor(clouds)+vertex,
    fragmentShader:/*glsl*/`
      #include <common>
      #include <logdepthbuf_pars_fragment>
      ${airGLSL}
      ${streetGLSL(shadows)}
      ${coverage}
      ${body}
    `
  })
  surface.shadowSide=T.DoubleSide
  const depth=new T.MeshDepthMaterial({side:T.DoubleSide,depthPacking:T.RGBADepthPacking})
  depth.customProgramCacheKey=()=> 'grove-depth-1'
  depth.onBeforeCompile=s=>{
    s.uniforms.uTime=uniforms.uTime
    s.uniforms.sprigs=surface.uniforms.sprigs
    s.vertexShader=motion+'\nvarying vec4 vMask;\n'+s.vertexShader.replace(
      '#include <begin_vertex>',/*glsl*/`
      vec3 transformed=swayGrove(position);
      vMask=vec4(uv,mod(floor(twig.z*255.+.5),8.),instanceColor.x);
    `)
    s.fragmentShader=coverage+'\nuniform sampler2D sprigs;\nvarying vec4 vMask;\n'+s.fragmentShader.replace(
      '#include <alphatest_fragment>',/*glsl*/`
      float threshold=leafEdge(vMask.xy);
      if(vMask.z>3.5 && texture2D(sprigs,vMask.xy).a<threshold)discard;
      transition(vMask.w);
    `)
  }
  return {surface,depth}
}

// The camera pass resolves the nearest sample once among all the
// moving layers. The two materials use one linked program, so vertex
// transforms, cutouts, mip selection and multisample masks match.
export function groveMask(surface){
  surface.defines.COVERAGE_PASS=1
  surface.uniforms.uCoverageOnly={value:false}
  return sampleLeaves(new T.ShaderMaterial({
    name:surface.name,side:surface.side,lights:true,
    defines:{...surface.defines},
    uniforms:{...surface.uniforms,uCoverageOnly:{value:true}},
    vertexShader:surface.vertexShader,
    fragmentShader:surface.fragmentShader,
    colorWrite:false
  }))
}

// Render targets change at runtime, including single-sample reflection and
// measurement passes on a high quality device. Select by actual receiver.
export function sampleLeaves(material){
  material.defaultAttributeValues.sideAccess=[1,1,1,1]
  material.defaultAttributeValues.skyAccess=[1]
  material.alphaToCoverage=true
  material.uniforms.uLeafAA={value:false}
  material.onBeforeRender=renderer=>{
    material.uniforms.uLeafAA.value=renderer.getRenderTarget()?.samples>1
  }
  return material
}
