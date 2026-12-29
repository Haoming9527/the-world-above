import { Vector3,Vector4 } from 'three';
import { toXYZ } from '../base/space.js';

// At a point on level ground, an infinitely high cylinder of radius R
// obscures an azimuth of 2 asin(R / (R + gap)). Divide by 2 pi for the
// fraction of white sky lost. Approximate finite height by the projected
// elevation of the nearest tangent, including its cosine falloff. A small
// diffuse return from the plinth survives even in the contact region.
export const contactGLSL=/*glsl*/`
uniform int railFootCount;
uniform vec4 railFoot[7],railProfile[7];
float railShelter(vec3 point,float distanceToEye){
  if(railFootCount==0||distanceToEye>=19.)return 1.;
  float available=1.;
  for(int i=0;i<7;i++){
    if(i>=railFootCount)break;
    vec4 foot=railFoot[i];
    vec3 v=point-foot.xyz;
    float d2=dot(v,v);
    if(d2>=100.)continue;
    vec2 east=normalize(vec2(2560.-foot.y,foot.x));
    vec2 p=vec2(dot(v.xy,east),v.z);
    vec4 shape=railProfile[i];
    float gap,r=shape.z;
    if(shape.w==0.)gap=length(p)-r;
    else{
      vec2 q=abs(vec2(dot(p,shape.xy),dot(p,vec2(-shape.y,shape.x))))-shape.zw;
      gap=max(max(q.x,q.y),(q.x+q.y+.25)*.70710678);
      r=.5*(shape.z+shape.w);
    }
    float h=max(.24,foot.w-dot(v.xy,vec2(-east.y,east.x)));
    float angle=asin(r/(r+max(.0,gap)));
    float finiteHeight=h*h/(h*h+max(0.,dot(p,p)-r*r));
    available*=1.-(.875/3.14159265)*angle*finiteHeight*(1.-smoothstep(36.,100.,d2));
  }
  return mix(available,1.,smoothstep(13.,19.,distanceToEye));
}
`;

export function contactAccess(courses){
  const list=[];
  const east=new Vector3();
  const uniforms={
    railFootCount:{value:0},
    railFoot:{value:Array.from({length:7},()=>new Vector4())},
    railProfile:{value:Array.from({length:7},()=>new Vector4())}
  };
  function add(line,leg,w,b,h){
    const {p,ground}=leg;
    if(leg.wet)return;
    // The market and station paving have their own full light transport.
    // Exclude the extended southern and northern approaches as well.
    if(p.x>-224&&p.x<174&&p.z>-146&&p.z<152)return;
    const point=toXYZ(p.x,ground,p.z);
    east.set(2560-point.y,point.x,0).normalize();
    const z=line.frame(leg.axis).z;
    const a=z.z,c=-east.dot(z),norm=1/Math.hypot(a,c);
    list.push({point,foot:new Vector4(point.x,point.y,point.z,h),shape:new Vector4(a*norm,c*norm,w,b)});
  }
  for(const {line,piers} of courses)for(const pier of piers){
    const pair=pier.support.length>1;
    for(const leg of pier.support) {
      const w=pier.slim?1.1:pair?1.01:1.42;
      const b=pier.slim?0:pair?.97:1.17;
      add(line,leg,w,b,Math.max(.35,-leg.low-2.44));
    }
    for(const leg of pier.struts)add(line,leg,.883,0,6.34);
  }
  function update(eye){
    let n=0;
    for(const entry of list){
      if(entry.point.distanceToSquared(eye)>=900)continue;
      uniforms.railFoot.value[n].copy(entry.foot);
      uniforms.railProfile.value[n++].copy(entry.shape);
      if(n===7)break;
    }
    uniforms.railFootCount.value=n;
  }
  return {uniforms,list,update};
}
