import * as T from 'three';

// The camera and depth pass see precisely the same moving leaves. Weights are
// independent of height so pots, soil, ties and the staked vine stay anchored.
const motion = /*glsl*/`
  vec3 bx = (modelMatrix * vec4(position, 1.0)).xyz;
  float w = dot(bx, vec3(.94, .46, -.68));
  float gust = sin(w + gardenTime*1.41) + .36*sin(1.88*w + gardenTime*2.15);
  float flutter = sin(9.7*w + gardenTime*4.1 + .94*gust) * sin(11.4*bx.y + 4.*bx.z + gardenTime*2.);
  transformed += garden.x * gust * vec3(.014, -.0016, .009)
    + garden.y * flutter * vec3(.003, .0055, -.004);
`;

// Add a second diffuse lobe for chlorophyll transmission. This runs *after*
// each light's visibility query, so an occluded leaf is not a glow source.
const scatter = /*glsl*/`
  #include <lights_physical_pars_fragment>
  // Keep both sides separate until a host surface applies its macro horizon.
  // Thin pigment can transmit a grazing or back-side source which cannot
  // form a mirror reflection on the visible surface.
  vec3 leafTransmission=vec3(0.);
  const vec3 leafAbsorption=vec3(.73,.89,.41);
  void leafDirect( const in IncidentLight light, const in vec3 positionVS,
                   const in vec3 N, const in vec3 V, const in vec3 Nc,
                   const in PhysicalMaterial m, inout ReflectedLight result ) {
    RE_Direct_Physical( light, positionVS, N, V, Nc, m, result );
    float transmitted = max(0., -dot(N, light.direction)) * leafData.x;
    float forwardScatter = saturate(-dot(V,light.direction));
    vec3 response = leafAbsorption * (.61 + .57*pow4(forwardScatter));
    vec3 behind = light.color * response * transmitted * BRDF_Lambert(m.diffuseContribution);
    leafTransmission += behind;
    result.directDiffuse += behind;
  }
  #undef RE_Direct
  #define RE_Direct leafDirect
`;

// Integrate the moving west sheer as an extended, front-lit aperture.
// The probe grid already supplies the sky and fixed-room light. Only
// the scattered solar term is missing from the moving-object field.
function pachiraSkin(shader){
  const shared='centroid varying vec4 vGauze; centroid varying vec4 vPinna;\n';
  shader.vertexShader='attribute vec4 gauze; attribute vec4 pinna;\n'+shared+shader.vertexShader
    .replace('#include <begin_vertex>',/*glsl*/`
      #include <begin_vertex>
      vGauze=.05*gauze;
      vPinna=pinna;
    `);
  shader.fragmentShader=shared+shader.fragmentShader
    .replace('const vec3 leafAbsorption=', 'vec3 leafAbsorption=')
    .replace('#include <emissivemap_fragment>',/*glsl*/`
      #include <emissivemap_fragment>
      // The scan retains its measured pigment and lateral rib relief. The
      // primary vascular bundle thickens toward the petiole. Integrate that
      // small width over one pixel so that it tapers at a distance.
      float blade=smoothstep(.25,.48,leafData.x);
      float lengthwise=vPinna.y;
      float across=2.*vPinna.x-1.;
      float span=.5*vPinna.w;
      float axialDistance=.2*(vPinna.z-128./255.);
      float ribRadius=(.00089-.00073*lengthwise)*clamp(3.7*span,.63,1.17);
      float pixel=max(.00012,fwidth(axialDistance));
      float mainRib=clamp((min(axialDistance+.5*pixel,ribRadius)-
                           max(axialDistance-.5*pixel,-ribRadius))/pixel,0.,1.);
      float youth=clamp((leafData.x-.62)/.35,0.,1.);
      float lower=gl_FrontFacing?0.:1.;
      float relief=smoothstep(.045,.295,length(perturbation));
      float margin=smoothstep(.64,.99,abs(across));
      // Resolve lateral venation from the curvature of the scanned
      // normals. The slopes are stored in the image tangent frame.
      vec2 texel=1.06/vec2(textureSize(normalMap,0));
      float slopeU=texture2D(normalMap,vNormalMapUv+vec2(texel.x,0.)).r-
                   texture2D(normalMap,vNormalMapUv-vec2(texel.x,0.)).r;
      float slopeV=texture2D(normalMap,vNormalMapUv+vec2(0.,texel.y)).g-
                   texture2D(normalMap,vNormalMapUv-vec2(0.,texel.y)).g;
      float ridge=2.*dot(normalScale,vec2(slopeU,slopeV));
      float secondary=(1.-smoothstep(.69,.96,abs(across)))*smoothstep(.001,.003,abs(axialDistance));
      float vein=secondary*smoothstep(.045,.35,-ridge);
      float shank=secondary*smoothstep(.073,.38,ridge);
      float depth=1.24-.441*youth+.242*mainRib+.121*relief-.064*margin+.31*vein-.09*shank;
      vec3 tau=exp(-depth*vec3(3.36,2.16,4.84));
      vec3 pigment=clamp(diffuseColor.rgb,vec3(.009),vec3(.44));
      vec3 throughput=tau*inversesqrt(pigment*vec3(.044,.117,.016))/max(.58,leafData.x);
      leafAbsorption=mix(leafAbsorption,clamp(throughput,vec3(.08),vec3(1.92)),blade);
      diffuseColor.rgb*=mix(vec3(1.),vec3(1.11,1.05,1.21),lower*blade);
      diffuseColor.rgb+=blade*(mainRib*vec3(.031,.045,.012)+vein*vec3(.008,.012,.005));
      roughnessFactor=clamp(roughnessFactor+blade*(-.067-.032*youth+.14*lower+.055*mainRib),.265,1.);
    `)
    .replace('#include <opaque_fragment>',/*glsl*/`
      #if defined(ANCHOR_LIGHTS) && NUM_DIR_LIGHTS > 0
        // Each side receives different parts of the panel. Stored values
        // include occlusion by the other shoots and by the stem.
        float held=clamp(curtainFold,0.,1.);
        vec2 signal=vGauze.xy*(1.-.89*held) + vGauze.zw*(1.-smoothstep(.0,.88,held));
        float slope=sunInRoom.y/max(.0001,-sunInRoom.z);
        float cover=1.-smoothstep(.18,.825,slope);
        vec3 power=directionalLights[0].color*vec3(1.,.898,.716)*cover;
        vec2 sides=gl_FrontFacing?signal:signal.yx;
        vec3 forward=leafAbsorption*(.68*clamp(leafData.x,0.,1.));
        outgoingLight+=power*material.diffuseContribution*(sides.x+sides.y*forward);
      #endif
      #include <opaque_fragment>
    `);
}

function sway(shader, uniforms, shadow) {
  shader.uniforms.gardenTime=uniforms.time;
  shader.vertexShader = /*glsl*/`
    uniform float gardenTime;
    attribute vec4 garden;
    ${shadow ? '' : 'uniform vec3 gardenSun; centroid varying vec2 leafData;'}
  ` + shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n' + motion + (shadow ? '' : '\nleafData = garden.zw;\n'));
}

export function botanicalMaterials([map, normalMap], uniforms, pachira=false) {
  const settings = {map, alphaTest:pachira ? 0 : .43, side:T.DoubleSide};
  const surface = new T.MeshStandardMaterial({...settings, normalMap, vertexColors:true});
  surface.name='Botany • leaves and stoneware';
  surface.defines={...surface.defines,LEAF_SHEET:1};
  surface.normalScale.set(.86,-.86); // glTF UVs on a non-flipped atlas
  surface.shadowSide=T.DoubleSide;
  surface.onBeforeCompile = shader => {
    sway(shader,uniforms,false);
    shader.uniforms.gardenSun=uniforms.sun;
    // Ensure reverse sides of thin leaves receive normal bias toward the light.
    shader.vertexShader = shader.vertexShader.replace('#include <shadowmap_vertex>',
      T.ShaderChunk.shadowmap_vertex.replace(
        'vec3 shadowWorldNormal = transformNormalByInverseViewMatrix( transformedNormal, viewMatrix );',
        `vec3 shadowWorldNormal = transformNormalByInverseViewMatrix( transformedNormal, viewMatrix );
         if (garden.z > .22 && dot(gardenSun, shadowWorldNormal)<0.) shadowWorldNormal *= -1.;`));
    shader.fragmentShader = `centroid varying vec2 leafData;
      #ifdef ANCHOR_LIGHTS
        centroid varying float gardenRigid;
      #endif
    ` + shader.fragmentShader
      .replace('#include <lights_physical_pars_fragment>',scatter)
      .replace('#include <roughnessmap_fragment>',`
        vec3 botanicalFinish = texture2D(normalMap, vNormalMapUv).rgb;
        float roughnessFactor = clamp(roughness * botanicalFinish.b, .24, 1.);
      `)
      .replace('#include <normal_fragment_maps>',`
        vec2 perturbation = (botanicalFinish.rg * 2. - 1.) * normalScale;
        normal = normalize(tbn * vec3(perturbation, sqrt(max(.001,1. - dot(perturbation,perturbation)))));
      `)
      .replace('#include <aomap_fragment>',`
        #include <aomap_fragment>
        // Covered samples of a subpixel blade can miss the pixel center. Keep
        // ambient visibility bounded even with centroid interpolation.
        float ambient = clamp(leafData.y,0.,1.);
        #ifdef ANCHOR_LIGHTS
          // Rigid transfer already contains the vessel, its supporting
          // surface and the foliage visibility measured at the vertex.
          reflectedLight.indirectDiffuse *= mix(ambient,1.,clamp(gardenRigid,0.,1.));
        #else
          reflectedLight.indirectDiffuse *= ambient;
        #endif
        reflectedLight.indirectSpecular *= sqrt(ambient);
      `);
    if(pachira)pachiraSkin(shader);
  };
  surface.customProgramCacheKey=()=>pachira?'pachira-leaf-1':'leaf-skin-2';
  const depth = new T.MeshDepthMaterial({...settings,depthPacking:T.RGBADepthPacking});
  depth.onBeforeCompile=shader => sway(shader,uniforms,true);
  depth.customProgramCacheKey=()=> 'leaf-depth-1';
  return {surface,depth};
}

