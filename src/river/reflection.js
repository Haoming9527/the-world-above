import {crossingsGLSL} from './crossings.js';

export const projectionGLSL=/*glsl*/`
vec2 canalProject(vec3 p){
  return .5+.5*(p.xy/(-p.z*uLens.xy)-uLens.zw);
}
float screenEdge(vec2 st){
  vec2 margin=min(st,1.-st);
  return min(margin.x,margin.y);
}
`;

export const outsideGLSL=/*glsl*/`
// For a camera pointed away from the reflected direction, intersect the
// distant habitat wall or endcap and look up its surveyed colour.
vec3 outsideView(vec3 p,vec3 r) {
  vec2 origin=p.xy-vec2(0.,worldR);
  float A=max(1.e-6,dot(r.xy,r.xy)),B=dot(origin,r.xy);
  float d=B*B-A*(dot(origin,origin)-worldR*worldR);
  float wall=max(230.,(-B+sqrt(max(0.,d)))/A);
  float gate=(worldL*.5-sign(r.z)*p.z)/max(abs(r.z),1.e-6);
  vec3 hit=p+r*min(wall,gate);
  vec3 up=groundUp(hit);
  vec2 st=vec2(atan(hit.x,worldR-hit.y)/(2.*hPi),hit.z/worldL)+.5;
  vec3 base=canalHasLand?textureLod(canalLand,st,3.65).rgb:vec3(.097,.119,.076);
  vec3 c=base*(uSkylight*.79+uFlux*max(0.,dot(up,dirLight(hit)))/hPi);
  c=mix(c,uSkylight*.32,smoothstep(gate-10.,gate+10.,wall));
  return lightThroughAir(c,hit);
}
`;

// All distances are in metres and radiance is scene-linear. A reflected
// camera ray starts at the actual cylindrical intercept of this pixel.
export const reflectionGLSL=/*glsl*/`
uniform sampler2D canalFrame;
uniform sampler2D canalSoft;
uniform sampler2D canalLand;
uniform bool canalHasLand;

${projectionGLSL}

vec3 sceneRay(vec2 st,float z,vec3 dir,float spread){
  float blur=smoothstep(.6,canalQuality==0?6.4:3.2,spread);
  vec3 soft=textureLod(canalSoft,st,max(0.,log2(max(1.,(canalQuality==0 ? .155 : .31)*spread)))).rgb;
  if(blur>=1.)return soft;
  vec3 c=textureLod(canalFrame,st,0.).rgb;
  // The image of the solar aperture is integrated by the water BRDF.
  // Retain its aureole while avoiding a second narrow solar disc.
  if(dot(dir,normalize(uAperture-uCloudEye))>.99995)c=min(c,uFlux*1.3+uAir);
  return mix(compositeClouds(c,st,z*length(viewRay(st)),dir),soft,blur);
}

${outsideGLSL}

${crossingsGLSL}

vec3 sceneMirror(vec3 p,vec3 r,vec3 up,float metres,float rough,out float stopRay) {
  stopRay=640.;
  float spread=rough*uSize.y*.85/uLens.y;
  // Attenuate directions blocked by a neighbouring facet.
  float elevation=dot(up,r);
  float mask=smoothstep(-.12,.029,elevation);
  r=normalize(r+up*max(0.,.008-elevation));
  mat3 view=transpose(uWorld);
  vec3 o=view*(p-uCloudEye),d=view*r;
  float lo=0.;
  // Emergent reeds and the downhill lip of a wet stone can reflect
  // within centimetres of the incident ray. Preserve the usual span
  // when those first few millimetres project below a pixel.
  float nearField=canalQuality==0 ? 0. : 1.-smoothstep(3.,12.,metres);
  float t=mix(max(.09,.0025*metres),.0056,nearField);
  float prev=-1.;
  float confidence=0.;
  vec3 result=vec3(0.);
  int steps=canalQuality==0?11:(canalQuality==1?18:(canalQuality==2?25:32));
  float ratio=canalQuality==0?2.01:(canalQuality==1?1.60:(canalQuality==2?1.42:1.315));
  for(int i=0;i<32;i++){
    if(i>=steps)break;
    vec3 q=o+t*d;
    if(q.z>=-.01)break;
    vec2 st=canalProject(q);
    if(screenEdge(st)<=0.)break;
    float z=depth(st),diff=-q.z-z;
    if(diff>=0. && prev<0. && z>min(-q.z,-o.z)*.87) {
      float a=lo,b=t;
      // Refine the first change of sign, then reject depth discontinuities
      // whose nearest real surface is in front of the reflection path.
      for(int j=0;j<5;j++){
        float mid=(a+b)*.5;
        vec3 v=o+mid*d;
        if(-v.z>depth(canalProject(v)))b=mid;
        else a=mid;
      }
      vec3 v=o+b*d;
      vec2 uv=canalProject(v);
      float distanceZ=depth(uv);
      float dz=abs(distanceZ+v.z);
      vec3 ray=uWorld*viewRay(uv);
      vec3 hit=uCloudEye+distanceZ*ray;
      float thick=.17+.0021*distanceZ+.029*b;
      confidence=1.-smoothstep(thick*.5,thick*2.,dz);
      float altitude=heightAt(hit);
      float clear=mix(smoothstep(-2.75,-2.35,altitude),
                      smoothstep(-.002,.003,altitude-heightAt(p)),nearField);
      // Offscreen trees can remain visible in reflection after their
      // crowns leave the image. Widen the falloff for that longer path.
      float margin=.037+.146*nearField*smoothstep(2.5,14.,b);
      confidence*=smoothstep(0.,margin,screenEdge(uv))*clear;
      if(confidence>.001){
        if(confidence>.48)stopRay=b+.18+.007*b;
        result=sceneRay(uv,distanceZ,normalize(ray),spread*b/distanceZ);
        if(confidence>.996)return result*(.52+.48*mask);
        break;
      }
    }
    prev=diff;
    lo=t;
    float pitch=mix(1.,.076+.924*smoothstep(.006,.085,t),nearField);
    t=t*ratio+(.14+.00068*metres)*pitch;
  }
  vec3 env=outsideView(p,r);
  // A valid far sample carries the original sky, habitat and moving clouds.
  vec3 farPoint=o+d*7200.;
  if(farPoint.z<-.01){
    vec2 uv=canalProject(farPoint);
    float weight=smoothstep(.0,.08,screenEdge(uv));
    if(weight>.0) {
      float z=depth(uv);
      weight*=smoothstep(-o.z,-o.z+max(12.,-o.z*.6),z);
      vec3 ray=normalize(uWorld*viewRay(uv));
      env=mix(env,sceneRay(uv,z,ray,spread),weight);
    }
  }
  return mix(env,result,confidence)*(.52+.48*mask);
}
vec3 reflected(vec3 p,vec3 r,vec3 up,float metres,float rough) {
  float limit;
  vec3 frame=sceneMirror(p,r,up,metres,rough,limit);
  if(metres>1530.||canalSpanCount==0)return frame;
  float alt=dot(up,r);
  r=normalize(r+up*max(0.,.008-alt));
  float range;
  vec4 span=crossed(p,r,up,rough,limit,range);
  float f=span.w*(1.-smoothstep(1140.,1530.,metres));
  return mix(frame,span.rgb*(.52+.48*smoothstep(-.12,.029,alt)),f);
}
`;

export const localShadow=/*glsl*/`
float shadowVisibility(vec3 p,vec3 n){
  if(canalQuality==0)return 1.;
  mat3 view=transpose(uWorld);
  vec3 o=view*(p-uCloudEye),d=view*dirLight(p);
  float t=.26,lo=0.,prev=-1.;
  float blocked=0.;
  for(int i=0;i<23;i++){
    vec3 q=o+d*t;
    if(q.z>-.01)break;
    vec2 st=canalProject(q);
    if(screenEdge(st)<=0.)break;
    float z=depth(st);
    float delta=-q.z-z;
    if(delta>=0. && prev<0.){
      float a=lo,b=t;
      for(int j=0;j<5;j++){
        float mid=(a+b)*.5;
        vec3 v=o+d*mid;
        if(-v.z>depth(canalProject(v)))b=mid;
        else a=mid;
      }
      vec3 v=o+d*b;
      vec2 uv=canalProject(v);
      float h=depth(uv);
      float dz=abs(h+v.z);
      vec3 hit=uCloudEye+h*(uWorld*viewRay(uv));
      float thick=.16+.0018*h+.016*b;
      float confidence=1.-smoothstep(thick*.66,thick*2.,dz);
      confidence*=smoothstep(-2.51,-2.21,heightAt(hit))*smoothstep(0.,.028,screenEdge(uv));
      blocked=max(blocked,confidence*(1.-smoothstep(176.,323.,b)));
      if(blocked>.99)break;
    }
    prev=delta;
    lo=t;
    t=t*1.355+.118;
  }
  return 1.-blocked;
}
`;
