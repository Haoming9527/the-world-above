// Shared sky and direct radiance at the surveyed floor. The terrain
// already applies occlusion and atmospheric transmission downstream.
// Leases re-use the field scans and the existing weather state.
export const mineral=/*glsl*/`
uniform float uWet;
vec3 stoneReturn(vec3 n,vec3 up,vec3 sun,vec3 sky,float direct,float rough,out float reflected){
  vec3 eye=normalize(cameraPosition-vP);
  vec3 h=eye+sun;
  h*=inversesqrt(max(1.e-6,dot(h,h)));
  float nv=clamp(dot(n,eye),.002,1.),nl=clamp(dot(n,sun),0.,1.);
  float vh=clamp(dot(eye,h),0.,1.),nh=clamp(dot(n,h),0.,1.);
  float f=1.-vh;
  float fresnel=.039+.961*f*f*f*f*f;
  float a=rough*rough,a2=a*a;
  float w=1.-(1.-a2)*nh*nh;
  float D=a2/(hPi*w*w);
  float V=.5/max(.0001,nl*sqrt(a2+(1.-a2)*nv*nv)+nv*sqrt(a2+(1.-a2)*nl*nl));
  // Lazarov's analytic DFG fit for a diffuse sky. Use the same sky
  // obscuration as the direct diffuse receiver at a wall or tree.
  vec4 fit=vec4(1.,.0425,1.04,-.04)-rough*vec4(1.,.0275,.572,-.022);
  float m=min(fit.x*fit.x,exp2(-9.28*nv))*fit.x+fit.y;
  vec2 coeff=vec2(-1.04,1.04)*m+fit.zw;
  reflected=max(.0,dot(coeff,vec2(.039,1.)));
  float open=.4+.6*smoothstep(-.52,.345,dot(reflect(-eye,n),up));
  return sky*(reflected*open)+uFlux*(direct*nl*fresnel*D*V);
}

// The stone follows the batter rather than the plane of the viewer.
// Positive U runs along the cut, positive V climbs the bank. The relief
// below one hand-width is view-dependent, bounded inside a single bed.
uniform highp sampler2DArray uPitch;
float exposedHeight(vec2 p,vec2 ds,vec2 dt){
  return textureGrad(uPitch,vec3(p,1.),ds,dt).b;
}
vec3 pitchedStone(vec2 p,vec2 dx,vec2 dy,vec3 up,vec3 sun,float pixel,
                  out vec3 facing,out float localLight,out float dent){
  const mat2 axis=mat2(.70710678,.70710678,.70710678,-.70710678);
  vec3 n=normalize(vN),a=vec3(up.y,-up.x,1.);
  vec3 right=normalize(a-up*(dot(n,a)/max(.375,dot(n,up))));
  vec3 top=cross(n,right);
  mat3 frame=mat3(right,top,n);
  // Measure across the sloping surface. A vertical interval counts
  // towards course height at the mean batter of the revetment.
  vec2 at=axis*p;
  vec2 q=at+vec2(.136*sin(.48*at.y)+.331*sin(.276*at.x),
                  .451*vHeight+.156*cos(.531*at.x));
  const vec2 repeatM=vec2(3.068,2.941);
  q/=repeatM;
  vec2 ds=axis*dx/repeatM,dt=axis*dy/repeatM;
  // A block projects a 68 mm ranged depth in the 2 m source scan.
  // The prepared stones are slightly larger. At the perspective limit
  // attenuate sub-pixel translation to avoid crawling specular edges.
  const float relief=.0352;
  float deep=1.-smoothstep(.012,.071,pixel);
  if(deep>.0){
    vec3 eye=normalize(cameraPosition-vP)*frame;
    vec2 movement=eye.xy*(relief*deep/max(.227,eye.z));
    int nSteps=int(10.+9.*(1.-clamp(eye.z,.0,1.)));
    float stepZ=1./float(nSteps);
    vec2 start=q+.392*movement;
    vec2 travel=stepZ*movement;
    float z=1.;
    float gap=1.-exposedHeight(start,ds,dt),last=gap;
    vec2 pos=start;
    for(int i=0;i<19;i++){
      if(gap<=.0||i>=nSteps)break;
      last=gap;
      z-=stepZ;pos-=travel;
      gap=z-exposedHeight(pos,ds,dt);
    }
    // Intersect the final interval instead of snapping to a layer.
    q=pos+travel*clamp(-gap/max(.00001,last-gap),.0,1.);
  }
  vec3 sampled=textureGrad(uPitch,vec3(q,1.),ds,dt).rgb;
  vec3 rock=textureGrad(uPitch,vec3(q,.0),ds,dt).rgb;
  dent=1.-sampled.z;
  vec2 slope=sampled.rg*2.-1.;
  vec3 normal=vec3(slope,sqrt(max(.026,1.-dot(slope,slope))));
  facing=normalize(frame*normal);
  localLight=1.;
  if(deep>.0&&dot(n,sun)>.0){
    vec3 l=sun*frame;
    float obstruction=.0;
    for(int i=1;i<=5;i++){
      float run=.104*float(i*i);
      float b=exposedHeight(q+run*relief*l.xy,ds,dt);
      obstruction=max(obstruction,b-(sampled.z+l.z*run));
    }
    localLight-=.88*deep*smoothstep(.026,.138,obstruction);
  }
  return rock*rock;
}
`;
