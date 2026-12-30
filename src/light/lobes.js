import {filterGLSL} from './window-filter.js';
import {panelGLSL} from './panels.js';
import {canopyGLSL} from './canopy.js';
import {finishBoards} from '../home/staves.js';
import {roomReflection} from './reflection.js';
import * as T from 'three';
import {smooth} from '../base/space.js';

export const slideMask=/*glsl*/`
uniform float curtainFold;
uniform vec3 sunInRoom;
#ifdef FLAX_BEAM
  ${filterGLSL}
#else
void applyVeil(inout ReflectedLight c,vec3 point){
  // Integrate the projected optical depth of the gauze separately from the
  // solid shadow map, so a translucent fold never becomes an opaque card.
  if(sunInRoom.z<-.03 && point.z> -3.516){
    float t=(-3.512-point.z)/sunInRoom.z;
    vec2 p=point.xy+sunInRoom.xy*t-vec2(0.,54.);
    float east=step(0.,p.x);
    float f=mix(1.37,1.62,east);
    float w=(3.933-f)*(1.-curtainFold*.61);
    // The weighted corners return toward the jamb below the loose folds.
    // Piecewise cubic fits to their mean outlines in scripts/linen/validate.mjs.
    vec4 drop=1.-smoothstep(vec4(-.04,.02,.74,1.48),vec4(.175,.60,1.59,2.96),p.yyyy);
    vec4 shape=mix(vec4(-.070,-.033,.046,.038),vec4(-.023,.039,.023,.036),east);
    float free=dot(drop.zw,vec2(.4,.6));
    float reach=dot(shape,drop)+curtainFold*(.041*drop.x+.020*free);
    // Project the forward belly of each panel back to the reference plane.
    float lean=(2.*east-1.)*sunInRoom.x/sunInRoom.z;
    float fEdge=3.933-w-reach-lean*(.022+.137*free);
    float blur=.022+.007*t;
    float veil=smoothstep(fEdge-blur,fEdge+blur,abs(p.x))*
        (1.-smoothstep(2.85,3.00,p.y));
    float fold=cos((3.933-abs(p.x))*85.4/max(.05,w));
    float scatter=.095+(.039+.017*fold)*(1.-curtainFold);
    c.directDiffuse*=mix(vec3(1.),vec3(1.,.93,.84)*scatter,veil);
    c.directSpecular*=1.-.98*veil;
  }
}
#endif
`;

export const leafIncidence=/*glsl*/`
  // The two sides of the leaf see different things. Refract the
  // pigment-weighted fraction of the diffuse field on the far side.
  vec3 frontField = gl_FrontFacing ? giAmbient : giOpposite;
  vec3 reverseField = gl_FrontFacing ? giOpposite : giAmbient;
  irradiance=PI*(frontField+reverseField*leafAbsorption*(.68*clamp(leafData.x,0.,1.)));
`;

export const relight=/*glsl*/`
uniform vec3 skyEnergy;
uniform vec3 directEnergy;
uniform vec4 positionWeights;
uniform float lampGain;
uniform float bounceGain;
centroid varying vec3 giAmbient;
centroid varying vec2 giCoord;
vec3 integrateDiffuse(vec3 sky,vec3 beam,vec3 lamp,vec3 more){
  sky*=sky;
  lamp*=lamp*.4;
  beam*=beam*.2;
  more*=more*(1./6.);
  vec3 cloudTint=clamp((beam+.5*sky+.001)/vec3(beam.r+.5*sky.r+.001),vec3(.385),vec3(1.65));
  vec3 bounce=positionWeights.x*beam+dot(positionWeights.yzw,more)*cloudTint;
  return sky*skyEnergy+bounce*directEnergy*bounceGain+lamp*lampGain;
}
${panelGLSL}
`;
export const staticVS=/*glsl*/`
attribute vec2 chartUV;
attribute vec3 gi0;
attribute vec3 gi1;
attribute vec3 gi2;
attribute vec3 gi3;
#ifdef PANEL_LIGHT
  attribute vec3 giFold,giHinge;
#endif
`;
export const staticFS=/*glsl*/`
uniform sampler2D mapSky;
uniform sampler2D mapBeam;
uniform sampler2D mapLamp;
uniform sampler2D mapMore;
#ifdef PANEL_LIGHT
  uniform sampler2D panelMap;
#endif
vec3 irradianceAt(){
  if(giCoord.x<0.)return giAmbient;
  vec4 s=texture2D(mapSky,giCoord);
  vec4 b=texture2D(mapBeam,giCoord);
  vec4 l=texture2D(mapLamp,giCoord);
  #ifdef PACKED_IRRADIANCE
    vec3 more=vec3(s.a,b.a,l.a);
  #else
    vec3 more=texture2D(mapMore,giCoord).rgb;
  #endif
  #ifdef PANEL_LIGHT
    vec2 uv=giCoord*vec2(.5,1.);
    return integratePanels(s.rgb,b.rgb,l.rgb,more,texture2D(panelMap,uv).rgb,
                            texture2D(panelMap,uv+vec2(.5,0.)).rgb);
  #else
    return integrateDiffuse(s.rgb,b.rgb,l.rgb,more);
  #endif
}
`;
const movingVS=/*glsl*/`
#ifdef ANGULAR_LIGHTS
  ${canopyGLSL}
#endif
uniform highp sampler3D movingLight;
#ifdef ANCHOR_LIGHTS
  ${relight}
  attribute vec4 gardenGI0;
  attribute vec4 gardenGI1;
  attribute vec4 gardenGI2;
  #ifdef PANEL_LIGHT
    attribute vec3 gardenFold,gardenHinge;
  #endif
  centroid varying float gardenRigid;
#else
  centroid varying vec3 giAmbient;
#endif
#ifdef LEAF_SHEET
  centroid varying vec3 giOpposite;
#endif
vec3 probeLight(vec3 worldP,vec3 normalWS){
  vec3 p=worldP-vec3(-4.,54.17,-6.25)+normalWS*.15;
  vec3 uvw=clamp(p*2.,vec3(0.),vec3(16.,5.,20.))+vec3(.5);
  vec3 signMask=step(vec3(0.),-normalWS);
  vec3 c=vec3(0.);
  for(int i=0;i<3;i++){
    vec3 index=uvw;
    index.y+=6.*(float(i)+3.*signMask[i]);
    c+=normalWS[i]*normalWS[i]*texture(movingLight,index/vec3(17.,36.,21.)).rgb;
  }
  return c;
}
`;
// A mapped microfacet can face the key even when the incident ray
// actually runs into the solid. Clip its response at the macro horizon.
// Smooth across a small angle to integrate near-grazing occlusion.
export function normalHorizon(name){
  return /*glsl*/`
    #if defined(USE_NORMALMAP) && defined(OPAQUE)
      float geomL=dot(nonPerturbedNormal,normalize((viewMatrix*vec4(${name},0.)).xyz));
      float outward=smoothstep(0.,.041,geomL);
      #ifdef LEAF_SHEET
        float inward=smoothstep(0.,.041,-geomL);
        reflectedLight.directDiffuse=max(vec3(0.),reflectedLight.directDiffuse-leafTransmission)*outward
          +leafTransmission*inward;
      #else
        reflectedLight.directDiffuse*=outward;
      #endif
      reflectedLight.directSpecular*=outward;
    #endif
  `;
}
export function attachDiffuse(mat,uniforms,dynamic){
  // The injector and the layout of its attributes must survive a material
  // clone together. MeshStandardMaterial.copy resets the original defines.
  const flags={};
  const measured=!!uniforms.panelMap&&(!dynamic||mat.defines?.ANCHOR_LIGHTS);
  if(uniforms.flaxBeam)flags.FLAX_BEAM=1;
  if(measured)flags.PANEL_LIGHT=1;
  if(!dynamic&&!uniforms.mapMore.value)flags.PACKED_IRRADIANCE=1;
  const variant=Object.keys(flags).join('-');
  // Preserve a custom normal or leaf transmission implementation.
  const before=mat.onBeforeCompile;
  const id=mat.customProgramCacheKey();
  mat.customProgramCacheKey=()=>id+'-room-light-'+Number(dynamic)+Number(!!mat.userData.alwaysOn)+Number(mat.userData.surface==='floor')+variant;
  mat.onBeforeCompile=function(s,renderer){
    before.call(this,s,renderer);
    s.defines={...s.defines,...flags};
    Object.assign(s.uniforms,uniforms);
    s.vertexShader=(dynamic?movingVS:relight+staticVS)+s.vertexShader;
    s.vertexShader=s.vertexShader.replace('#include <project_vertex>',/*glsl*/`
      #include <project_vertex>
      ${dynamic?
        `
          vec3 probePoint=(modelMatrix*vec4(transformed,1.)).xyz;
          vec3 probeNormal=normalize((vec4(transformedNormal,0.)*viewMatrix).xyz);
          #ifdef ANCHOR_LIGHTS
            // A single garden draw combines moving foliage and stoneware.
            gardenRigid=all(equal(garden.xyz,vec3(0.)))?1.:0.;
            if(gardenRigid>.5){
              #ifdef PANEL_LIGHT
                giAmbient=integratePanels(gardenGI0.xyz,vec3(gardenGI0.w,gardenGI1.xy),
                                          vec3(gardenGI1.zw,gardenGI2.x),gardenGI2.yzw,gardenFold,gardenHinge);
              #else
                giAmbient=integrateDiffuse(gardenGI0.xyz,vec3(gardenGI0.w,gardenGI1.xy),
                                           vec3(gardenGI1.zw,gardenGI2.x),gardenGI2.yzw);
              #endif
              #ifdef ANGULAR_LIGHTS
                giOpposite=giAmbient;
              #endif
            }else{
              #ifdef ANGULAR_LIGHTS
                leafField(probePoint,probeNormal,giAmbient,giOpposite);
              #else
                giAmbient=probeLight(probePoint,probeNormal);
              #endif
            }
          #else
            giAmbient=probeLight(probePoint,probeNormal);
          #endif
          #if defined(LEAF_SHEET) && !defined(ANGULAR_LIGHTS)
            giOpposite=garden.z>0.?probeLight(probePoint,-probeNormal):giAmbient;
          #endif
        `:
        measured?'giCoord=chartUV;giAmbient=integratePanels(gi0,gi1,gi2,gi3,giFold,giHinge);':
          'giCoord=chartUV;giAmbient=integrateDiffuse(gi0,gi1,gi2,gi3);'}
    `);
    // Indirect diffuse replaces all ambient and environment irradiance.
    // Live direct and roughness-dependent PMREM reflection stay in the BRDF.
    s.fragmentShader=s.fragmentShader.replace('#include <lights_fragment_begin>',`
        #include <lights_fragment_begin>
    `).replace('#include <lights_fragment_end>',`
        vec3 rEye=normalize((vec4(-geometryViewDir,0.)*viewMatrix).xyz);
        vec3 rNor=normalize((vec4(geometryNormal,0.)*viewMatrix).xyz);
        vec3 localPos=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
        radiance=sampleStudio(reflect(rEye,rNor),localPos,material.roughness);
        irradiance = PI*${dynamic?'giAmbient':'irradianceAt()'};
        #ifdef LEAF_SHEET
          ${leafIncidence}
        #endif
        ${normalHorizon('sunInRoom')}
        #include <lights_fragment_end>
        applyVeil(reflectedLight, cameraPosition - (vec4(vViewPosition,0.)*viewMatrix).xyz);
    `).replace('#include <lights_pars_begin>',`
      #include <lights_pars_begin>
      ${slideMask}
      ${roomReflection}
      ${dynamic?'centroid varying vec3 giAmbient;':relight+staticFS}
      #ifdef LEAF_SHEET
        centroid varying vec3 giOpposite;
      #endif
    `);
    for(const key of ["vertexShader","fragmentShader"])s[key]=s[key]
      .replace('varying vec3 vViewPosition;', 'centroid varying vec3 vViewPosition;');
    if(mat.userData.surface==='floor'){
      // A directional shadow texel spans many stave joints. At the lower
      // bevel the next tongue blocks the incident ray before it can escape
      // the gap. Approximate visibility over its fraction of the footprint.
      s.fragmentShader=s.fragmentShader.replace('applyVeil(reflectedLight,',`
        float clearance=localPos.y-54.;
        float corner=smoothstep(-.00038,.000025,clearance)*smoothstep(.21,.99,rNor.y);
        float alongGap=clamp(sunInRoom.y*2.,.064,1.);
        float edgeReach=mix(.04+.14*alongGap,1.,corner);
        reflectedLight.directDiffuse*=edgeReach;
        reflectedLight.directSpecular*=edgeReach;
        reflectedLight.indirectSpecular*=.19+.81*corner;
        applyVeil(reflectedLight,`);
      finishBoards(s);
    }
    if(mat.userData.alwaysOn)for(const key of ["vertexShader","fragmentShader"])s[key]=s[key].replace("lamp*lampGain","lamp");
  };
  mat.needsUpdate=true;
}
export function probeGrid(bytes,offset,nx=17,ny=6,nz=21){
  const buf=new Uint16Array(nx*ny*6*nz*4);
  const map=new T.Data3DTexture(buf,nx,ny*6,nz);
  map.type=T.HalfFloatType;map.format=T.RGBAFormat;
  map.magFilter=map.minFilter=T.LinearFilter;
  map.needsUpdate=true;
  const sq=new Float32Array(256);
  for(let i=0;i<256;i++)sq[i]=(i/255)**2;
  const pack=T.DataUtils.toHalfFloat;
  const update=(sky,sun,wt,gain)=>{
    const a=sky.toArray(),b=sun.toArray();
    for(let x=0,i=offset;x<nx;x++)for(let y=0;y<ny;y++)for(let z=0;z<nz;z++)for(let f=0;f<6;f++,i+=12){
      const out=4*(x+(y+ny*(f+6*z))*nx);
      const extra=(wt.y*sq[bytes[i+9]]+wt.z*sq[bytes[i+10]]+wt.w*sq[bytes[i+11]])/6;
      for(let j=0;j<3;j++){
        buf[out+j]=pack(a[j]*sq[bytes[i+j]]+b[j]*(.2*wt.x*sq[bytes[i+j+3]]+extra)+.4*gain*sq[bytes[i+j+6]]);
      }
      buf[out+3]=0x3c00;
    }
    map.needsUpdate=true;
  };
  return {map,update};
}
