import * as T from 'three';

// Estimate the angular gradient of room irradiance from the six axial
// samples in the moving-light grid. A static vertex retains its own
// visibility and incident colour. The grid only supplies direction.
const gradient=/*glsl*/`
  uniform highp sampler3D movingLight;
  varying vec3 vPileSlope;
  vec3 pileSlope(vec3 p,vec3 n){
    vec3 q=clamp((p+.15*n-vec3(-4.,54.17,-6.25))*2.,vec3(0.),vec3(16.,5.,20.))+.5;
    vec3 lo,hi;
    for(int i=0;i<3;++i){
      vec3 uv=(q+vec3(0.,6.*float(i),0.))/vec3(17.,36.,21.);
      hi[i]=dot(textureLod(movingLight,uv,0.).rgb,vec3(.2126,.7152,.0722));
      lo[i]=dot(textureLod(movingLight,uv+vec3(0.,.5,0.),0.).rgb,vec3(.2126,.7152,.0722));
    }
    float mean=dot(hi+lo,vec3(1./6.));
    vec3 d=.5*(hi-lo);
    // A fitted linear field can predict negative power behind strong
    // sources. Dampen the correction in shadow, retaining the local bake.
    float E=max(.56*mean,mean+dot(d,n));
    return mat3(viewMatrix)*(d-n*dot(n,d))/max(.00001,E);
  }
`;

export function pile(mat,tint,roughness){
  const key=mat.customProgramCacheKey();
  const before=mat.onBeforeCompile;
  mat.customProgramCacheKey=()=>key+'-pile';
  mat.onBeforeCompile=function(s,r){
    before.call(this,s,r);
    if(this===mat||s.defines?.UNTREATED)return;
    s.uniforms.sheenColor={value:new T.Color(...tint)};
    s.uniforms.sheenRoughness={value:roughness};
    s.uniforms.uSlopeGain={value:1};
    s.vertexShader=gradient+s.vertexShader.replace('#include <project_vertex>',/*glsl*/`
      #include <project_vertex>
      vPileSlope=pileSlope((modelMatrix*vec4(transformed,1.)).xyz,
        normalize((vec4(transformedNormal,0.)*viewMatrix).xyz));
    `);
    s.fragmentShader=/*glsl*/`
      #define USE_SHEEN
      varying vec3 vPileSlope;
      uniform float uSlopeGain;
    `+s.fragmentShader.replace('#include <lights_fragment_begin>',/*glsl*/`
      #include <lights_fragment_begin>
      // Route the native Charlie lobe through the same horizon, shadow
      // map and curtain transmission as reflected sunlight.
      reflectedLight.directSpecular+=sheenSpecularDirect;
      sheenSpecularDirect=vec3(0.);
    `).replace('#include <lights_fragment_end>',/*glsl*/`
      #include <lights_fragment_end>
      float pileGain=1.+uSlopeGain*clamp(dot(vPileSlope,normal),-.61,.61);
      reflectedLight.indirectDiffuse*=pileGain;
      reflectedLight.indirectSpecular+=pileGain*sheenSpecularIndirect;
      sheenSpecularIndirect=vec3(0.);
    `);
  };
  return mat;
}
