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

// The keyed stones are pitched into the cut rather than laid on the
// surrounding shelf. The two nearest fractured faces give the width,
// normal and occlusion of the recessed joint. Beyond angular resolution
// only aggregated colour and broad runoff survive.
vec3 pitchedStone(vec2 p,vec2 dx,vec2 dy,float pixel,float stain,float runoff,float grit,out vec2 tilt){
  float detail=1.-smoothstep(.036,.234,pixel);
  vec3 rock=mix(vec3(.121,.099,.073),vec3(.276,.259,.221),stain);
  float shading=.777+.4*runoff+.069*stain;
  tilt=vec2(.0);
  if(detail>.001){
    vec2 q=p*vec2(2.197,2.701);
    q+=1.016*vec2(runoff,stain)+vec2(.108,-.134)*grit;
    if(pixel<.069)q+=.281*(pavingMist(p*5.023)-.5)*(1.-smoothstep(.022,.069,pixel));
    vec2 cell=floor(q),sub=fract(q),point=vec2(.0),second=vec2(0.);
    float first=4.,next=4.,shade=.5;
    for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
      vec2 id=cell+vec2(x,y);
      vec2 seed=fieldOffset(id);
      vec2 v=vec2(x,y)+.055+.89*seed-sub;
      float d=dot(v,v);
      if(d<first){
        next=first;second=point;
        first=d;point=v;shade=fract(23.65*seed.x+13.82*seed.y);
      }else if(d<next){next=d;second=v;}
    }
    vec2 normal=second-point;
    float reciprocal=inversesqrt(max(1.e-6,dot(normal,normal)));
    float margin=.217*(next-first)*reciprocal;
    float recess=1.-smoothstep(.006-pixel,.021+pixel,margin);
    float face=1.-smoothstep(.011,.053+pixel,margin);
    float bevel=1.-smoothstep(.0,.019+pixel,margin);
    vec2 rake=fract(vec2(92.141,15.377)*shade)-.5;
    tilt=detail*(-.468*point+.314*rake+normal*(.793*reciprocal*face*(1.-bevel)));
    shading*=mix(1.,(.43+1.163*shade)*(1.-.557*recess-.164*face),detail);
    rock*=mix(vec3(1.),mix(vec3(.714,.795,.879),vec3(1.21,1.092,.995),fract(shade*23.49)),detail);
    #ifdef SOIL
      vec2 t=p*.373+vec2(.182,.722);
      vec3 scan=textureGrad(t_cliff,t,dx*.373,dy*.373).rgb;
      rock*=1.+clamp((scan-vec3(.344,.329,.286))*1.47,vec3(-.366),vec3(.416))*detail;
      #ifdef NORMAL_LAYERS
        vec2 chip=textureGrad(uSoilNormals,vec3(t,1.),dx*.373,dy*.373).xy;
      #else
        vec2 chip=textureGrad(n_cliff,t,dx*.373,dy*.373).xy;
      #endif
      tilt+=(chip-.5)*(1.417*detail);
    #endif
  }
  return rock*shading;
}
`;
