export const bedGLSL=/*glsl*/`
const float indexWater=1.333;
const float etaWater=1./indexWater;

// Unpolarised dielectric interface, air to fresh water.
float fresnelWater(float c) {
  c=clamp(c,0.,1.);
  float transmitted=sqrt(1.-etaWater*etaWater*(1.-c*c));
  float s=(c-indexWater*transmitted)/(c+indexWater*transmitted);
  float p=(indexWater*c-transmitted)/(indexWater*c+transmitted);
  return .5*(s*s+p*p);
}

// Trace the refracted ray in the opaque colour and depth buffers. Measure
// residuals in metres normal to a local water tangent plane. For a flat
// bottom, the first step lands precisely on it. Secant updates follow a
// slope, with the nearest plausible return retained across silhouettes.
struct BedReturn {
  vec2 uv;
  float travel;
  float trust;
};
BedReturn traceBed(vec3 p,vec3 up,vec3 transmitted,float cosine,float exposedDepth,
                   float depthM,float bottomDepth,float footprint){
  mat3 inverseWorld=transpose(uWorld);
  vec3 o=inverseWorld*(p-uCloudEye),d=inverseWorld*transmitted;
  float eyeHeight=dot(uCloudEye-p,up);
  // The survey constrains the first step when a steep lip in air hides a
  // shelf from the camera. Interpolate its slope along the refracted ray.
  float estimate=depthM*depthM/max(.00001,max(.34*depthM,2.*depthM-bottomDepth));
  float stepM=min(exposedDepth,estimate)/cosine;
  float upper=min(2.6,max(estimate,depthM+.82))/cosine;
  float best=10.,travel=stepM;
  vec2 sampleUV=filmUV;
  float x=min(upper,stepM),prevX=0.;
  float prevF=exposedDepth/max(.00001,eyeHeight+exposedDepth);
  for(int i=0;i<4;i++){
    vec3 q=o+d*x;
    if(q.z>=-.002)break;
    vec2 uv=canalProject(q);
    if(screenEdge(uv)<=0.)break;
    float z=depth(uv);
    float dz=z+q.z;
    float f=dz*(eyeHeight/cosine+x)/(-q.z);
    float error=abs(f);
    // Reject foreground leaves. A submerged return must project below
    // the water tangent plane at the original point of entry.
    if(f+x>0.&&error<best){
      travel=x;
      best=error;
      sampleUV=uv;
    }
    if(i>=canalQuality+1||error<max(footprint*.65,.001))break;
    // The ratio of ray depth to measured depth is affine in x for
    // any plane. A secant in this coordinate also resolves steep stems.
    float residual=dz/max(.00001,z);
    float slope=prevF-residual;
    float delta=(x-prevX)*slope>1.e-8 ? (x-prevX)*residual/slope : .68*f;
    float nx=clamp(x+sign(f)*min(abs(delta),5.*error),0.,upper);
    prevX=x;prevF=residual;x=nx;
  }
  float edge=clamp(length(sampleUV-filmUV)*.95,.019,.14);
  float trust=smoothstep(0.,edge,screenEdge(sampleUV));
  trust*=1.-smoothstep(.016+.032*travel,.103+.33*travel,best);
  travel=mix(min(stepM,upper),travel,trust);
  return BedReturn(sampleUV,travel,trust);
}
`;

export const shoreGLSL=/*glsl*/`
${bedGLSL}
vec3 shallows(vec3 source, vec3 p, vec3 up, vec3 transmitted,
             float cosine, float exposedDepth, float depthM, float bottomDepth, float footprint,
             float sunLevel, vec3 direct, vec3 ambient,
             vec3 attenuation, vec3 scatter, WaterState w, inout float weight){
  BedReturn hit=traceBed(p,up,transmitted,cosine,exposedDepth,depthM,bottomDepth,footprint);
  float travel=hit.travel;
  float trust=hit.trust;
  vec2 sampleUV=hit.uv;
  float column=travel*cosine;
  // Over deep water an unconfirmed return can be the silhouette
  // of a hull seen directly. Keep only a measured submerged contact.
  float channel=smoothstep(1.,1.7,depthM);
  weight*=mix(1.,trust*(1.-smoothstep(1.15,2.2,column)),channel);
  vec3 bedLight=mix(source,textureLod(canalFrame,sampleUV,0.).rgb,trust);
  // Forward-scattered radiance. Finite pixel footprint and the angular
  // spread of the small suspended fraction both soften the bed return.
  float spread=.051*travel/footprint;
  float diffuse=(1.-exp(-2.84*travel))*smoothstep(1.,3.,spread);
  if(diffuse>0.){
    float level=max(.0,log2((canalQuality==0 ? .09 : .18)*spread));
    vec3 soft=textureLod(canalSoft,sampleUV,level).rgb;
    if(trust<1.)soft=mix(textureLod(canalSoft,filmUV,level).rgb,soft,trust);
    bedLight=mix(bedLight,soft,diffuse);
  }
  float sunCos=sqrt(1.-etaWater*etaWater*(1.-sunLevel*sunLevel));
  float sunPath=column/sunCos;
  float key=direct.g/(ambient.g+direct.g+.0001);
  float focus=clamp(1.+w.focus*min(1.,column),.61,1.57);
  // Project the bed point back up the solar ray and use the same
  // advected capillary spectrum as the surface. Its alpha stores the
  // negative slope divergence. A 0.92 m tile at 128 samples and slope
  // scale 0.24 gives 128*0.24*0.46/(2*0.92) = 7.68 per metre.
  if(canalQuality>0&&key>.001&&column>.015){
    vec3 q=p+transmitted*travel+dirLight(p)*(etaWater*sunPath);
    vec2 uv=vec2(atan(q.x,worldR-q.y)*worldR,q.z);
    float width=max(footprint,.008*sunPath);
    float small=spectrum((uv-vec2(.13,.21)*uTime)/.92,uTime*(4.13/6.25)+.48,
                         max(0.,log2(width*128./.92))).a;
    float focusing=min(.18,column*(1.-etaWater*sunLevel/sunCos));
    float k=(7.68*small+1.1*w.focus)*focusing;
    focus=1./(max(.39,1.-k)*(1.+4.1*focusing*focusing));
  }
  // The diffuse sky enters through the entire Snell window. The path
  // factor is the hemispheric mean secant after transmission.
  float diffusePath=2.*column/(1.+sqrt(1.-etaWater*etaWater));
  float beam=mix(.934,focus*(1.-fresnelWater(sunLevel)),key);
  // Radiance leaving water scales by 1/n². The rough mineral bed
  // receives a small additional return from internal reflections.
  float ratio=etaWater*etaWater*1.087;
  sunPath=mix(diffusePath,sunPath,key);
  // Fine organic matter in the shallow margins absorbs more blue.
  float fines=1.-smoothstep(.25,1.3,depthM);
  attenuation+=fines*vec3(-.32,.066,.46);
  scatter*=mix(vec3(1.),vec3(1.61,1.26,1.07),fines);
  vec3 floorColor=bedLight*(ratio*beam)*exp(-(travel+sunPath)*attenuation);
  vec3 waterColor=scatter*(1.-exp(-travel*attenuation))*(ambient+direct*.84);
  return floorColor+waterColor;
}

// A wetting meniscus bends towards a stem or stone within a few
// capillary lengths of its surface. Test for actual contact in depth,
// ignoring foreground leaves which project across the water.
float atContact(vec3 q){
  float inside=-q.z-depth(canalProject(q));
  return smoothstep(-.0014,.0012,inside)*(1.-smoothstep(.023,.055,inside));
}
vec2 wettingSlope(vec3 p,vec3 across,float footprint){
  const float dx=.0042; // About 1.5 capillary lengths in fresh water.
  mat3 view=transpose(uWorld);
  vec3 q=view*(p-uCloudEye),s=dx*(view*across),z=dx*view[2];
  vec2 sides=vec2(atContact(q+s)-atContact(q-s),atContact(q+z)-atContact(q-z));
  return (.47*(1.-smoothstep(.0015,.0057,footprint)))*sides;
}
`;
