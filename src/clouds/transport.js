import { airGLSL } from '../land/haze.js';
import { L, R } from '../base/space.js';

// The survey cloud domain: index axes (turns, axial length, condensation height).
const bounds = /* glsl */`
  const float weatherR = ${R.toFixed(3)};
  const float weatherL = ${L.toFixed(3)};
  const float weatherBottom = 640.;
  const float weatherDepth = 704.;
  const float weatherOuter = weatherR - weatherBottom;
  const float weatherInner = weatherOuter - weatherDepth;
`;

export const cloudGLSL = /* glsl */`
  ${bounds}
  uniform sampler2D uClouds;
  uniform vec3 uCloudEye;
  // Prevent a bilinear gather from painting low-resolution volume across high-
  // resolution branches, railings or glass frames in front of the cloud base.
  vec3 compositeClouds(vec3 sceneLight, vec2 texCoord, float metres, vec3 ray) {
    vec2 p = uCloudEye.xy - vec2(0., weatherR);
    float lineT = clamp(-dot(p,ray.xy) / max(1.e-8,dot(ray.xy,ray.xy)), 0., metres);
    vec2 closest = p + ray.xy * lineT;
    vec2 endP = p + ray.xy * metres;
    if (dot(closest,closest)>weatherOuter*weatherOuter ||
        max(dot(p,p),dot(endP,endP))<weatherInner*weatherInner) return sceneLight;
    vec4 sampleLight = textureLod(uClouds, texCoord, 0.);
    return sceneLight*(1.-sampleLight.a)+sampleLight.rgb;
  }
`;

export const marchVertex = /* glsl */`
  uniform vec4 uLens;
  uniform mat3 uWorld;
  varying vec2 vPixel;
  varying vec3 vLook;
  void main() {
    vPixel = uv;
    vLook = uWorld*vec3((position.xy+uLens.zw)*uLens.xy,-1.);
    gl_Position=vec4(position.xy,0.,1.);
  }
`;

export const marchFragment = /* glsl */`
  precision highp sampler3D;
  ${bounds}
  varying vec2 vPixel;
  varying vec3 vLook;
  uniform vec3 uCloudEye;
  uniform vec2 uRange;
  uniform vec2 uPixel;
  uniform sampler2D uSceneDepth;
  uniform sampler3D uBanks;
  uniform sampler3D uEddies;
  uniform sampler2D uHumidity;
  uniform mat3 uWind;
  uniform vec3 uAdvection;
  ${airGLSL.replaceAll('cameraPosition','uCloudEye')}
  uniform float uStep;
  const float oneOverTau = .159154943;
  const float oneOver4Pi = .079577472;

  float viewZ(float d) {
    float n=uRange.x,f=uRange.y;
    #if defined(USE_REVERSED_DEPTH_BUFFER)
      return n*f/(n+d*(f-n));
    #elif defined(USE_LOGARITHMIC_DEPTH_BUFFER)
      return exp2(d*log2(f+1.))-1.;
    #else
      return n*f/(n+(1.-d)*(f-n));
    #endif
  }

  // Conservative scene clipping at a sub-resolution texel. The full-resolution
  // test in the composite pass will still keep a near silhouette sharp.
  float endDistance() {
    vec2 d=.31*uPixel;
    float z0=textureLod(uSceneDepth,vPixel-d,0.).r;
    float z1=textureLod(uSceneDepth,vPixel+d,0.).r;
    float z2=textureLod(uSceneDepth,vPixel+vec2(-d.x,d.y),0.).r;
    float z3=textureLod(uSceneDepth,vPixel+vec2(d.x,-d.y),0.).r;
    #ifdef USE_REVERSED_DEPTH_BUFFER
      return viewZ(min(min(z0,z1),min(z2,z3)));
    #else
      return viewZ(max(max(z0,z1),max(z2,z3)));
    #endif
  }

  vec2 weatherUV(vec3 p) {
    return vec2(atan(p.x,-p.y)*oneOverTau+.5,p.z/weatherL+.5);
  }

  float bank(vec3 cell) {
    return textureLod(uBanks,cell,0.).r*510.-336.;
  }

  // Work in the radial and tangential frame at the lit sample. Over the
  // 343 m self-shadow ray the angular excursion is bounded by 0.286 rad.
  // Fifth-order atan keeps the probe error below 5 cm in 40 m voxels.
  float towardsSun(vec2 uv, float r, vec3 along, float t) {
    vec2 q=vec2(r,0.)+along.xy*t;
    float s=q.y/q.x;
    float a=s*(1.+s*s*(-.33333333+.2*s*s));
    return bank(vec3(uv+vec2(a*oneOverTau,t*along.z),(weatherOuter-length(q))/weatherDepth));
  }

  float rolling(vec3 p) {
    return (textureLod(uEddies,(p+uTime*vec3(.18,.43,-.31))*(1./619.),0.).r-.5)*95.;
  }

  float nimbus(vec3 p, float sdf, float t, float dt) {
    float body=sdf+rolling(p)-7.;
    // The finest field has bounded support, so clear samples need no lookup.
    if(body < -25.) return 0.;
    float fine=textureLod(uEddies,(p.yzx+uTime*vec3(.37,-.72,-.51))*(1./127.),0.).r-.5;
    // A wisp near the dry edge carries less liquid water than the core.
    float fraction=.33+.67*smoothstep(-13.,40.,sdf);
    // The finest eddies can be narrower than the integration pitch. Fold
    // the unresolved variance into the width of the wet edge.
    float scale=1.-.44*smoothstep(8.,28.,dt);
    float blur=3.1*(1.-scale*scale);
    float amplitude=mix(42.,22.,smoothstep(4000.,11000.,t));
    // At the shortest integration pitch the boundary also resolves
    // smaller curls. Roll off their variance as the pitch increases.
    float detail=fine*amplitude;
    if(uStep<6.&&dt<11.&&abs(body)<28.){
      float curl=textureLod(uEddies,(p.zxy+uTime*vec3(-.12,.42,-.51))*(1./71.),0.).r-.5;
      float resolved=(1.-smoothstep(5.,11.,dt))*(1.-smoothstep(17.,28.,abs(body)));
      detail+=resolved*(13.*curl-.12*detail);
    }
    return fraction*smoothstep(-2.-blur,16.+blur,body+detail*scale);
  }

  // Exponentially wider integration intervals toward the active solar relay.
  // Farther samples approximate mean density, to soften unresolved penumbrae.
  float opticalDepth(vec3 p, vec3 lightDir, vec2 uv, float r, vec3 along, float rho, out float sunward) {
    sunward=towardsSun(uv,r,along,39.);
    float d0=towardsSun(uv,r,along,11.);
    vec3 q=p+11.*lightDir;
    float first=d0+rolling(q)-7.;
    if(first>-23.&&first<37.){
      float fine=textureLod(uEddies,(q.yzx+uTime*vec3(.37,-.72,-.51))*(1./127.),0.).r-.5;
      first+=fine*42.;
    }
    // Assign the first half interval to the scattering site. The
    // nearest two probes also resolve the edge's smaller liquid fraction.
    float nearWet=.39+.61*smoothstep(-16.,46.,d0);
    float midWet=.45+.55*smoothstep(-18.,47.,sunward);
    return .061*(
      5.5*rho+19.5*nearWet*smoothstep(-2.,16.,first)+
      42.*midWet*smoothstep(-12.,31.,sunward+rolling(p+lightDir*39.)-7.)+
      78.*smoothstep(-16.,55.,towardsSun(uv,r,along,95.)-7.)+
      121.*smoothstep(-28.,61.,towardsSun(uv,r,along,195.)-7.)+
      147.*smoothstep(-38.,68.,towardsSun(uv,r,along,343.)-7.)
    );
  }

  // Aerosol from evaporating droplets spreads across several hundred metres.
  // Sample low-frequency bands of the liquid-water columns, with smooth
  // loss either side of the condensation level.
  float humidity(vec3 p) {
    float h=clamp((weatherOuter-length(p.xy))/weatherDepth,0.,1.);
    float profile=4.*h*(1.-h);
    vec4 columns=textureLod(uHumidity,weatherUV(p),4.5);
    return profile*profile*(1.56-h)*(.051+dot(columns,vec4(.54)));
  }
  // Two-point Gauss quadrature along the relevant part of this layer.
  float layer(vec3 eye, vec3 ray, float a, float b) {
    if (b<=a) return 0.;
    float m=.5*(a+b),w=.288675135*(b-a);
    return .5*(b-a)*(humidity(eye+ray*(m-w))+humidity(eye+ray*(m+w)));
  }
  float hg(float g,float cosine) {
    float inv=inversesqrt(1.+g*g-2.*g*cosine);
    return (1.-g*g)*inv*inv*inv;
  }

  // Angular droplet scattering, with progressively broader terms for photons
  // that have travelled through other parts of a cloud before escaping.
  float lighting(vec3 p, vec3 light, vec3 ray, vec2 uv, float r, float rho, float sdf) {
    vec3 ld=normalize(light-p);
    float cosine=clamp(dot(ray,ld),-1.,1.);
    float sunward;
    vec2 radial=p.xy/r;
    vec3 along=vec3(dot(ld.xy,radial),dot(ld.xy,vec2(-radial.y,radial.x)),ld.z/weatherL);
    float od=opticalDepth(p,ld,uv,r,along,rho,sunward);
    float first=.495*hg(.807,cosine)+.278*hg(.57,cosine)+.227*hg(-.31,cosine);
    float second=.68*hg(.38,cosine)+.32;
    // Project the smoothed envelope gradient onto the light direction.
    // The sunward tap determines one side, avoiding an extra texture read.
    float diff=(sdf-sunward)*(1./39.)-.088;
    float alignment=clamp(.105+1.28*diff,0.,1.);
    float soft=clamp(.87+.72*diff,.28,1.51);
    float diffuse=mix(.11+5.48*alignment*alignment,soft,smoothstep(-.64,.43,cosine));
    // Lower-order scattering persists out to the ragged edge. The broader
    // contribution requires a thicker volume of droplets to redirect light.
    diffuse*=mix(.69,1.11,smoothstep(0.,.61,rho));
    float multiple=(second*.65*exp(-od*.49)+.314*exp(-od*.231))*diffuse;
    return oneOver4Pi*1.325*(first*exp(-od)+multiple+.107*exp(-od*.105));
  }

  // Accumulate solar response, ambient response, weighted depth and total
  // opacity separately. The air component is applied once at optical depth.
  void integrate(vec3 eye, vec3 ray, vec3 light, float a, float b, vec2 gap, float jitter, inout vec4 integral) {
    float t=a;
    for (int i=0;i<366;++i) {
      if (t>=gap.x && t<gap.y) t=gap.y;
      float remaining=b-t;
      if (remaining<=.01 || integral.w>.994) break;
      float dt=min(remaining,uStep*(1.+.000203*t));
      if (t<gap.x)dt=min(dt,gap.x-t);
      vec3 p=eye+ray*(t+dt*jitter);
      float r=length(p.xy);
      vec3 cell=vec3(weatherUV(p),(weatherOuter-r)/weatherDepth);
      float d=bank(cell);
      if (d < -69.) {
        // Jump over whole intervals of the geometric stepping sequence.
        // A continuous skip length would change the integration phase each
        // time a sample in empty air crossed a threshold in the distance field.
        float n=clamp(floor((-d-76.)*.76/max(dt,.0001)),1.,40.);
        // The interval size grows geometrically with the distance. Its
        // third-order sum keeps the next jittered sample at the intended phase.
        float k=.000203*uStep;
        float nextT=t+dt*n*(1.+.5*k*(n-1.)*(1.+k*(n-2.)/3.));
        t=t<gap.x ? min(nextT,gap.x) : nextT;
        continue;
      }
      float rho=nimbus(p,d,t,dt);
      if (rho>.002) {
        // Moist inflow rises through a level base. Adiabatic cooling
        // increases the condensed fraction towards the vigorous caps.
        float below=bank(cell-vec3(0.,0.,63./weatherDepth));
        float lift=smoothstep(-27.,52.,below);
        float condensed=rho*(.85+1.08*lift);
        float opacity=(1.-integral.w)*(1.-exp(-condensed*.052*dt));
        float alt=weatherOuter-r;
        float topLight=smoothstep(100.,535.,alt);
        float voidLight=1.-smoothstep(-21.,33.,bank(cell+vec3(0.,0.,78./weatherDepth)));
        float ambient=.073+.172*topLight+.173*voidLight;
        float beam=uFlux.r>.001?lighting(p,light,ray,cell.xy,r,rho,d):0.;
        integral+=opacity*vec4(beam,ambient,t+.5*dt,1.);
      }
      t+=dt;
    }
  }

  void main() {
    float scale=length(vLook);
    float stop=endDistance()*scale;
    vec3 ray=vLook/scale;
    vec3 observer=uCloudEye-vec3(0.,weatherR,0.);
    vec3 source=uAperture-vec3(0.,weatherR,0.);
    // Intersect the outer cylinder and subtract the inner one. A ray can
    // meet each of the two banks or begin inside either of them.
    float A=max(1.e-10,dot(ray.xy,ray.xy));
    float B=dot(observer.xy,ray.xy);
    float r2=dot(observer.xy,observer.xy);
    float D=B*B-A*r2;
    float outside=D+A*weatherOuter*weatherOuter;
    gl_FragColor=vec4(0.);
    if (outside<=0.) return;
    float root=sqrt(outside);
    float t0=max(0.,(-B-root)/A);
    float t1=min(stop,(-B+root)/A);
    if(t1<=t0) return;
    float inside=D+A*weatherInner*weatherInner;
    // Advect the entire field in the cylinder's rotating frame, keeping the
    // stratification relative to the local direction of gravity.
    vec3 ro=uWind*observer+uAdvection;
    vec3 rd=uWind*ray;
    vec3 light=uWind*source+uAdvection;
    float jitter=.16+.68*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    vec4 integral=vec4(0.);
    vec2 gap=vec2(0.);
    if(inside>0.) {
      float mid=sqrt(inside); gap=vec2(-B-mid,-B+mid)/A;
    }
    integrate(ro,rd,light,t0,t1,gap,jitter,integral);
    float endT=t1;
    if (integral.a > .00002) {
      float t=integral.z/integral.w;
      vec3 lowerLights=vec3(.013,.006,.003)*uNight;
      vec3 color=uFlux*integral.x+(uSkylight+lowerLights)*integral.y;
      gl_FragColor=vec4(integral.a*lightThroughAir(color/integral.a,uCloudEye+t*ray),integral.a);
      endT=mix(t1,t,integral.a);
    }
    // Split at closest approach even for grazing rays. This keeps the
    // quadrature continuous where two layers first meet.
    vec2 split=inside>0.?gap:vec2(-B/A);
    float mass=layer(ro,rd,t0,min(split.x,endT))+layer(ro,rd,max(split.y,t0),endT);
    float extinction=1.-exp(-mass*(.000082+.000112*uMist));
    vec3 relay=light-ro;
    float mu=dot(relay,rd)*inversesqrt(max(1.e-8,dot(relay,relay)));
    vec3 vapour=uAir*(.516+.166*mu*mu)+uFlux*.026*hg(.61,mu);
    gl_FragColor=mix(gl_FragColor,vec4(vapour,1.),extinction);
  }
`;
