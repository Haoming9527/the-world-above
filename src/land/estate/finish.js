// Shared sampling and light paths used by the volume and the close fittings.
export const finishes=/*glsl*/`
float leaseRand(vec2 p){
  vec3 q=fract(vec3(p.xyx)*vec3(.17739,.10509,.07631));
  q+=dot(q,q.yzx+31.36);
  return fract((q.x+q.y)*q.z);
}
vec4 leaseRand4(vec2 p){
  vec4 q=fract(p.xyxy*vec4(.1031,.11369,.1099,.0973));
  q+=dot(q,q.wzxy+19.19);
  return fract((q.xxyz+q.yzzw)*q.zywx);
}
float mottling(vec2 p){
  vec2 f=fract(p);p=floor(p);f=f*f*(3.-2.*f);
  return mix(mix(leaseRand(p),leaseRand(p+vec2(1,0)),f.x),
    mix(leaseRand(p+vec2(0,1)),leaseRand(p+1.),f.x),f.y);
}
vec2 estateCoords(vec3 p){return vec2(atan(p.x,worldR-p.y)*.159154943,p.z/worldL)+.5;}
float leaseBand(float x,float halfWidth,float px){
  float d=abs(fract(x+.5)-.5);
  float local=clamp((halfWidth-d+.5*px)/max(px,.0001),.0,1.);
  return mix(local,2.*halfWidth,smoothstep(.146,.921,px));
}
// Width-preserving integration across one pixel, also used for narrow
// mullions seen edge-on. Fall back to the area mean for unresolved bays.
float leaseFill(float x,float halfWidth,float px){
  float a=x-.5*px,b=x+.5*px;
  return clamp((min(b,halfWidth)-max(a,-halfWidth))/max(.0001,px),0.,1.);
}
float leaseRect(vec2 p,vec2 halfBox,vec2 px){
  return leaseFill(p.x,halfBox.x,px.x)*leaseFill(p.y,halfBox.y,px.y);
}
float fifth(float x){float y=x*x;return y*y*x;}
vec3 surveyReflection(vec3 p,vec3 ray,float roughness){
  vec2 u=p.xy-vec2(0.,worldR);
  float b=dot(u,ray.xy),a=max(.00001,dot(ray.xy,ray.xy));
  float t=(sqrt(max(0.,b*b+a*(worldR*worldR-dot(u,u))))-b)/a;
  float cap=(.5*worldL-sign(ray.z)*p.z)/max(1.e-6,abs(ray.z));
  float nearCap=smoothstep(-240.,100.,t-cap);
  t=min(t,cap);
  vec2 address=estateCoords(p+ray*t);
  vec3 other=textureLod(uLand,address,1.1+roughness*4.+.72*log2(1.+t*.00038)).rgb;
  vec3 Q=p+ray*t;
  vec3 deck=groundUp(Q);
  float level=max(.0,dot(deck,dirLight(Q)));
  vec3 room=other*(uSkylight*1.253+uFlux*(level*.238));
  float slope=dot(groundUp(p),ray);
  float sun=max(0.,dot(ray,dirLight(p)));
  vec3 air=uAir*(.429+.373*max(0.,slope));
  air+=uFlux*(.008*sun+.072*pow(sun,32.)+.146*pow(sun,305.));
  room=mix(room,uAir*.63,nearCap);
  vec3 ambient=mix(room,air,1.-exp(-t*.000269));
  if(slope>.079&&t>685.){
    // A ray from the glass to the far deck can encounter either of the
    // weather belts. Use the same advected layers as incoming sunlight.
    float weather=(1.-cloudVisibility(p,Q,uTime))*smoothstep(.079,.311,slope);
    vec3 vapour=uSkylight*1.162+uFlux*(.044+.167*pow(sun,5.));
    ambient=mix(ambient,vapour,.689*weather);
  }
  return ambient;
}

// Curtain walls were installed by the service gang in vertical runs.
// Renewal of a failed seal replaces the whole pressure plate. Surface
// coatings differ across runs and keep the same reflectance from either
// viewing distance. The returned RGB is normal-incidence reflectance.
vec4 pressurePlate(vec2 axis,float key,float identity,int kind,float blur,float block){
  bool sealed=kind==2||kind==20;
  vec2 fixture=vec2(floor(axis.x/8.298+key*16.),floor(axis.y/17.4+key*31.));
  float run=leaseRand(fixture+vec2(13.341,key*91.));
  float plate=leaseRand(vec2(identity,71.451));
  float old=leaseRand(vec2(key,44.814));
  float worn=smoothstep(.49,.9,run);
  float repair=smoothstep(.887,.943,plate);
  float silver=.78*old+.22*run;
  float coat=mix(mix(silver,.736,repair),old,smoothstep(.167,.86,blur));
  vec3 tint=mix(vec3(1.077,.954,.839),vec3(.823,1.004,1.157),old);
  vec3 F=sealed?mix(.081,.187,coat)*tint:mix(.064,.114,coat)*mix(vec3(1.),tint,.477);
  float slope=mix(run-.5,.0,smoothstep(.33,.89,blur));
  if(sealed||kind==15){
    // The frame orders one solar-control coating across the compound.
    // The booth tints and tilts individual replacement pressure plates.
    vec2 order=leaseRand4(vec2(block,31.794)).xy;
    float regular=mix(order.y,coat,.258);
    vec3 silverHue=mix(vec3(.804,.992,1.183),vec3(1.022,.995,.936),order.x);
    vec3 normal=sealed?mix(.272,.362,regular)*silverHue:
      mix(.141,.214,regular)*mix(vec3(1.),silverHue,.716);
    F=normal;
  }
  return vec4(F,slope+.18*(worn-.5));
}
// Ratio of the remaining incident flux after reflection which emerges on
// the other side of the insulating unit. The balance is absorbed by the
// selective film. Both the installation and its long view use this value.
vec3 liteTransmission(int kind,vec3 F){
  if(kind==2||kind==20){
    float grade=smoothstep(.27,.36,F.g);
    return mix(vec3(.586,.676,.684),vec3(.442,.507,.525),grade);
  }
  if(kind==15)return vec3(.644,.716,.704);
  return vec3(.838,.907,.876);
}
vec3 batchFilm(vec3 normal,vec3 tangent,vec3 vertical,float tilt,float identity,float blur){
  vec2 shim=leaseRand4(vec2(identity,151.81)).xy-.5;
  vec2 delta=vec2(.0069,-.0122)*tilt+.011*shim*(1.-smoothstep(.28,.875,blur));
  return normalize(normal+delta.x*tangent+delta.y*vertical);
}
// Adjacent desks share a roll. Resolve the projected fabric, its lower
// hem and transmitted room light before integrating a subpixel sheet.
vec3 solarVeil(vec3 behind,vec2 local,float span,float key,float sharp,vec3 beam,vec2 sampleY,vec4 plan){
  vec2 suite=floor(local/vec2(8.206,3.48)+vec2(13.69*key,17.58*key));
  vec4 choice=leaseRand4(suite+vec2(44.17,key*19.8));
  float drop=plan.x>=.0?plan.y:smoothstep(.392,.827,choice.x);
  float top=span*.5;
  float extent=drop*span;
  float pixel=max(.0001,sampleY.y);
  float cover=leaseFill(sampleY.x-top+extent*.5,extent*.5,pixel);
  float hem=leaseFill(sampleY.x-top+extent,.014,pixel)*smoothstep(.082,.174,extent);
  float fade=smoothstep(.253,.741,pixel/span);
  cover=mix(cover,drop,fade);
  vec3 cloth=mix(vec3(.486,.375,.239),vec3(.652,.624,.567),choice.z);
  if(plan.x>=.0)cloth*=mix(.348,1.103,plan.w);
  float occl=1.-.243*exp(-max(.0,top-sampleY.x)*7.1)*(1.-fade);
  vec3 bounce=cloth*(uSkylight*.563+beam*.175)*occl;
  vec3 panel=mix(behind,bounce,.743*cover*sharp);
  return mix(panel,bounce*.418,hem*sharp*(1.-fade));
}
vec3 estimateSpecular(float nl,float nv,vec3 n,vec3 eye,vec3 l,float roughness,vec3 r0){
  vec3 H=normalize(eye+l);
  float nh=max(0.,dot(n,H));
  float a=max(.008,roughness*roughness),k=.5*a;
  float g=1./(4.*max(.017,mix(nv,1.,k))*max(.014,mix(nl,1.,k)));
  float s=nh*nh*(a*a-1.)+1.;
  vec3 f=r0+(1.-r0)*fifth(1.-max(.0,dot(H,eye)));
  return min(vec3(12.),f*((a*a)/(hPi*s*s))*g)*nl;
}
`;


