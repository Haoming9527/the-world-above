// The physical construction of the tread is independent of the UV split.
// The moulded cap wraps down the shoulder almost to the sidewall tape.
// Interpolate the undeformed radius of each ring. Recomputing it on a
// triangle chord would move the seam as the wheel turns at lower LOD.
const station=/*glsl*/`
  vCasing=vec3(0.);
  if(skinIndex.x==2.||skinIndex.x==3.){
    vec2 swatch=floor(4.*uv);
    if(all(equal(swatch,vec2(2.,3.)))||all(equal(swatch,vec2(0.,1.)))){
      bool rear=skinIndex.x==3.;
      vec2 centre=vec2(.35,rear?1.14:0.);
      vec2 radial=position.yz-centre;
      float radius=length(radial);
      // The street mesh uses just three rings per shoulder. Fit both
      // charts to the same rounded 42 mm section, leaving the raised
      // reflector lip and the deformed contact normals untouched.
      float gap=dot(uTyrePlane,vec4(transformed,1.));
      if(abs(position.x)<.02122){
        float roundness=smoothstep(.010,.038,gap)*smoothstep(.310,.319,radius);
        vec3 profile=vec3(position.x,radial*((radius-.329)/radius));
        vec3 curved=normalMatrix*(mat3(boneMatX)*profile);
        vNormal=mix(vNormal,normalize(curved),roundness);
      }
      // The fixed mudguard screens the shoulder as it passes beneath
      // the rolled lip. Compute that span after wheel rotation, with
      // the same arc endpoints as the pressed metal in wheels.js.
      vec2 offset=transformed.yz-(boneMatX*vec4(0.,centre,1.)).yz;
      float angle=atan(offset.y,offset.x);
      float arc=rear?min(angle+1.627,1.945-angle):min(angle+.88,2.11-angle);
      float hood=smoothstep(-.065,.13,arc);
      vColor.rgb*=1.-hood*(.16+.50*smoothstep(.318,.350,radius));
      // Keep the contact loss already applied in the tyre solver, even
      // where the black compound overlaps the lighter gum sidewall.
      vCasing=vec3(radius,position.x,vColor.r/max(.0001,color.r));
    }
  }
`;

// A distant fleet bike has no per-bicycle service chart. Only upgrade
// the averaged deposit once the near material has installed that chart.
const average='float silt=land*(.047+.213*stripe)*(1.+.39*noise);';
export function coatTread(code){
  return code.replace(average,/*glsl*/`
      // Use wheel-space coordinates across the eight tread islands.
      // A dry run picks up brick fines on the crown. Darker splashes
      // dry against the raised edges of the reflective sidewall strip.
      vec2 wheel=vWorkshop.yz-vec2(.35,vWorkshop.w>2.5?1.14:0.);
      vec2 trail=wheel*vec2(7.1,6.1)+vec2(-19.,34.)*vCasing.y;
      vec2 gritUV=(vec2(780.,12.)+232.*abs(fract(trail)*2.-1.))/1024.;
      float grit=clamp((textureLod(map,gritUV,clamp(.83*length(vViewPosition),0.,4.)).r-.562)*5.8,-1.,1.);
      float film=clamp(.55+.39*grit+.26*noise,.0,1.)*(.56+.67*uServiceAge);
      float silt=land*(.047+.213*stripe)*(.34+1.32*film);
      float tape=smoothstep(.3247,.3255,r)*(1.-smoothstep(.3289,.3296,r));
      float spray=film*smoothstep(.316,.323,r)*(1.-smoothstep(.33,.335,r));
      diffuseColor.rgb*=1.-spray*(.22+.43*tape);
      roughnessFactor+=.092*spray;
  `);
}

const boot=/*glsl*/`
  float tyreSky=1.;
  if(vCasing.x>.30){
    float r=vCasing.x,x=abs(vCasing.y);
    bool crown=vMapUv.y<.5;
    vec2 uvCap=(fract(vMapUv*4.)*256.-12.)/232.;
    // Match the 8 x 9 alternating chevrons on the existing tread atlas.
    // Continue the channels over the shoulder and close each end before
    // the casing seam. Filter when the sipes get narrower than a pixel.
    float across=crown?abs(uvCap.y-.5):(r>.3458?x/.031:.5+(.3458-r)*32.);
    float pitch=uvCap.x*(crown?9.:72.)-.77*across;
    float span=fwidth(pitch);
    float slot=abs(fract(pitch-.13*step(vCasing.y,0.))-.5);
    float groove=(1.-smoothstep(.053,.115+.24*span,slot))*(1.-smoothstep(.13,.61,span));
    groove*=smoothstep(.335,.343,r)*smoothstep(.001,.004,x);
    float offset=r-.3343-.00066*groove;
    float blur=clamp(.52*fwidth(r),.00025,.0025);
    float cap=smoothstep(-blur,blur,offset);
    float bead=1.-smoothstep(.313,.317,r);
    float edge=1.-smoothstep(.00022,.00066+blur,abs(offset-.00136));
    float noise=clamp(6.*(sampledDiffuseColor.r-(crown?.69:.795)),-1.,1.);
    float land=crown?smoothstep(.25,.65,sampledDiffuseColor.r):1.-groove;
    float stripe=1.-smoothstep(.004,.014,x+.001*noise);
    // Recessed rubber beside the reflective tape traps road grime.
    // The tape itself follows the original wheel-specific wear marks.
    float seam=1.-smoothstep(.00048,.00121+blur,abs(r-.3303+.00021*noise));
    diffuseColor.rgb*=1.-.48*seam;
    // The narrow running strip receives dry paving dust. Recessed
    // channels retain the dark compound beneath it.
    ${average}
    vec3 rubber=vec3(.018,.018,.017)*(.5+.5*land+.09*noise+.35*edge);
    rubber=mix(rubber,vec3(.167,.131,.092),silt)*vCasing.z;
    diffuseColor.rgb=mix(diffuseColor.rgb,rubber,max(cap,.71*bead));
    roughnessFactor=mix(roughnessFactor,.874-.065*land+.051*stripe+.05*noise,cap);
    // The ambient reflection probe sees open sky. The road obscures
    // part of that hemisphere directly beneath the loaded tyre.
    tyreSky=mix(1.,vCasing.z,.55+.25*cap);
  }
`;

export function treadCap(shader){
  const prefix='centroid varying vec3 vCasing;\n';
  shader.vertexShader=prefix+shader.vertexShader.replace('#include <project_vertex>',station+'#include <project_vertex>');
  shader.fragmentShader=prefix+shader.fragmentShader.replace('#include <metalnessmap_fragment>',
    '#include <metalnessmap_fragment>\n'+boot)
    .replace('#include <aomap_fragment>','#include <aomap_fragment>\nreflectedLight.indirectSpecular*=tyreSky;');
}
