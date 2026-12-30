// At the footway the directional map resolves the rail and its projected
// shadow at roughly 14 mm per texel. The street map must still shade
// distant receivers and casts from beyond the local light camera.
const receiver=visibility=>/*glsl*/`
  float bridgeCoverage=0.;
  #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
    if(receiveShadow&&sFoot.z>0.){
      vec4 sunCoord=vDirectionalShadowCoord[0];
      vec3 span=abs(2.*sunCoord.xyz/sunCoord.w-1.);
      float edge=max(max(span.x,span.y),span.z);
      float range=length(vViewPosition);
      bridgeCoverage=(1.-smoothstep(.768,.99,edge))*(1.-smoothstep(22.,31.,range));
      if(bridgeCoverage>.0){
        // A tower or upland outcrop may stand beyond the 138 m solar
        // boom. Test the broader atlas for that occluder before blending.
        vec4 q=sTight*vec4(place,1.);
        vec2 uv=q.xy/q.w*.5+.5;
        float gap=length(sLight-place)-mapDist(vec2(.5*uv.x,uv.y));
        bridgeCoverage*=1.-smoothstep(86.,106.,gap);
      }
    }
  #endif
  float available=1.;
  if(bridgeCoverage<.9999)available=mix(${visibility},1.,bridgeCoverage);
`;

export function alignShadows(...meshes){
  // Run after the shared street material hook. All following illumination
  // and atmospheric transport remain the same as on adjacent streets.
  for(const mesh of meshes){
    const mat=mesh.material;
    const key=mat.customProgramCacheKey(),before=mat.onBeforeCompile;
    mat.customProgramCacheKey=()=>key+'-spindle-shadow-2';
    mat.onBeforeCompile=(sh,r)=>{
      before.call(mat,sh,r);
      sh.fragmentShader=sh.fragmentShader.replace(/float available=((?:crossingLight|shadowVisibility)\(place,wNor\));/,
        (_,visibility)=>receiver(visibility));
    };
    mat.onBeforeCompile.beforeCivic=before.beforeCivic;
  }
}
