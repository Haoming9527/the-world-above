import {ShaderChunk,Vector4} from 'three';

// A subpixel spoke can cover an MSAA sample without touching the centre
// of the pixel. Keep both the steel normal and the material lookup inside
// its actual triangle. Otherwise the UVs can reach a neighbouring lamp.
export function cycleCentroids(shader){
  for(const stage of ['vertex','fragment']){
    const id=stage+'Shader';
    for(const name of ['uv','normal','color']){
      const chunk=name+'_pars_'+stage;
      shader[id]=shader[id].replace('#include <'+chunk+'>',
        ShaderChunk[chunk].replaceAll('varying vec','centroid varying vec'));
    }
  }
}

// Fit the two true-size wheel levels in cycles/wheels.js. Subtract each
// wire radius in turn and check for a centre exactly on a drilling. This
// leaves the valve, nipples, rotor and simplified far spokes alone and
// needs no second set of vertex buffers for the stationary fleet.
const wire=/*glsl*/`
  vLaceBlend=0.;
  #if defined(USE_INSTANCING) && defined(USE_NORMALMAP) && defined(USE_METALNESSMAP) && defined(USE_ROUGHNESSMAP) && defined(USE_EMISSIVEMAP) && defined(USE_MAP)
  if(uv.x>.25&&uv.x<.5&&uv.y>.75&&abs(position.x)<.036&&position.y<.65){
    bool rear=position.z>.57;
    float flange=rear?.0335:.0315;
    float hub=rear?.045:.057;
    vec3 q=position-vec3(0.,.35,rear?1.14:0.);
    bool outside=abs(q.x)<.009;
    vec2 target=outside?vec2(.002,.294):vec2(flange,hub);
    vec3 core=q-.00103*normal;
    if(length(vec2(abs(core.x),length(core.yz))-target)>.000002)
      core=q-.00121*normal;
    if(length(vec2(abs(core.x),length(core.yz))-target)<.000002){
      // The flanges are laced four drillings forward or back. The
      // alternating pair index is identical at both ends of a wire.
      vec2 n=normalize(core.yz);
      float twist=sign(sin(8.*(atan(n.y,n.x)-(rear?.012:0.))));
      vec2 t=vec2(-n.y,n.x)*twist;
      vec2 radial=outside?.294*n-hub*.70710678*(n+t):.294*.70710678*(n-t)-hub*n;
      vec3 axis=normalize(normalMatrix*mat3(instanceMatrix)*vec3(sign(core.x)*(.002-flange),radial));
      vec3 side=axis*dot(axis,mvPosition.xyz)-mvPosition.xyz;
      side*=inversesqrt(max(1.e-10,dot(side,side)));
      // The street mesh compensates for the square cross section.
      // Both model the same nominal 2.06 mm wire.
      float width=.00103*uLaceHeight*projectionMatrix[1][1]/max(.02,gl_Position.w);
      float k=1.-smoothstep(.67,2.14,width);
      vNormal=mix(vNormal,side,.95*k);
      vMapUv=vRoughnessMapUv=vMetalnessMapUv=vNormalMapUv=vEmissiveMapUv=
        mix(vMapUv,vec2(.375,.875),.96*k);
      // A subpixel shaft shows the whole lit arc. Use a broader lobe
      // and reduce its peak as the normal moves toward the arc centre.
      vColor.rgb*=1.-.38*k;
      vLaceBlend=k;
    }
  }
  #endif
`;

export function parkedFinish(source){
  const material=source.clone();
  const viewport=new Vector4(),height={value:1};
  material.onBeforeRender=renderer=>{height.value=renderer.getCurrentViewport(viewport).w};
  material.customProgramCacheKey=()=>'parked-cycles-5';
  material.onBeforeCompile=shader=>{
    cycleCentroids(shader);
    shader.uniforms.uLaceHeight=height;
    const prefix='centroid varying float vLaceBlend;\n';
    shader.vertexShader=prefix+'uniform float uLaceHeight;\n'+shader.vertexShader.replace(
      '#include <project_vertex>','#include <project_vertex>\n'+wire);
    shader.fragmentShader=prefix+shader.fragmentShader.replace('#include <metalnessmap_fragment>',`
      #include <metalnessmap_fragment>
      roughnessFactor=mix(roughnessFactor,.88,vLaceBlend);
    `);
  };
  return material;
}
