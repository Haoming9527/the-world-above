// The metal shoe below the guard is 3 mm lower than the gasket.
// Project its occlusion in section. There are ten stainless retainers
// at pitch 1.675 m. Their shadow is narrower than the solar depth bias.
export const contactSection=/*glsl*/`
float channelClearance(vec3 p,vec3 d,vec3 halfSize){
  vec3 invD=(step(vec3(0.),d)*2.-1.)/max(abs(d),vec3(.000001));
  vec3 centre=-p*invD,r=halfSize*abs(invD);
  vec3 lo=centre-r,hi=centre+r;
  return min(hi.x,min(hi.y,hi.z))-max(0.,max(lo.x,max(lo.y,lo.z)));
}
float coverChannel(vec3 p,vec3 d){
  // Find the supporting tangent of the rolled rubber section as seen
  // by the light. At grazing angles the top reaches further than a box
  // inscribed through the two 45-degree bevel points. Integrate the
  // angular width of the opening over that short flight.
  float incoming=-sign(p.z)*d.z;
  vec3 rise=vec3(.116,.11512132,.113)-p.y;
  vec3 run=abs(p.z)-vec3(.023,.02512132,.026);
  vec3 margin=incoming*rise-d.y*run;
  float clearance=max(max(margin.x,margin.y),margin.z);
  float blur=max(.000014,.00463*length(p.yz-vec2(.115,.025*sign(p.z))));
  float rubber=smoothstep(-blur,blur,clearance)*step(.0,incoming)*
      step(.086,p.y)*step(abs(p.x),4.2715);
  float slot=clamp(floor(p.x/1.675+.5),-2.,2.);
  float stud=1.675*slot+(p.x>1.675*slot?.623:-.623);
  float steel=channelClearance(p-vec3(stud,.142,0.),d,vec3(.04682,.03232,.02082));
  return max(rubber,smoothstep(.00003,.00022,steel));
}
`;
export function channelFinish(original){
  const mat=original.clone();
  mat.name='Oxidized bronze • guard channel';
  // This top lip collects fine mineral residue as the deck drains.
  // The sheltered uprights and the moving leaves keep their slick finish.
  mat.roughness=.559;
  mat.customProgramCacheKey=()=> 'guard-base-1';
  mat.onBeforeCompile=s=>{
    s.fragmentShader=contactSection+s.fragmentShader.replace('#include <lights_fragment_end>',`
      #include <lights_fragment_end>
      #if NUM_DIR_LIGHTS > 0
        vec3 channelPoint=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz-vec3(0.,54.,-6.464);
        vec3 channelSun=normalize((vec4(directionalLights[0].direction,0.)*viewMatrix).xyz);
        float received=1.-coverChannel(channelPoint,channelSun);
        reflectedLight.directDiffuse*=received;
        reflectedLight.directSpecular*=received;
      #endif
    `);
  };
  return mat;
}
