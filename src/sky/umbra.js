import {Vector4} from 'three';
import {supportRings,tube,taper} from './anchors.js';

// The municipal atlas follows the eye. At the other end of the valley the
// same solar relay is still visible, and a pylon can throw a kilometre-long
// shadow. Project each diverging mast against the actual light segment. The
// station chart eliminates most candidates without an extra texture fetch.
export const bearingShade=/*glsl*/`
uniform vec4 sApron[96];
uniform vec4 sReach[12];
float primaryBeam(vec3 a,vec3 b,float r,float endRadius,vec3 l,vec2 source,float pixel){
  vec3 span=b-a;
  float d0=dot(a,l),dz=dot(span,l);
  vec3 x=a-l*d0,y=span-l*dz;
  float dr=endRadius-r;
  float denom=dot(y,y)-dr*dr;
  float u=clamp((r*dr-dot(x,y))/max(.0001,denom),0.,1.);
  if(denom<.0001)u=step(dot(x+y,x+y)-endRadius*endRadius,dot(x,x)-r*r);
  float depth=d0+u*dz;
  float w=r+dr*u;
  if(depth<0.)return 1.;
  float penumbra=pixel+source.y*depth/max(1.,source.x-depth);
  float edge=length(x+u*y)-w;
  return 1.-min(1.,w/penumbra)*(1.-smoothstep(-penumbra,penumbra,edge));
}
vec2 pierVisibility(vec3 p,vec3 l,vec2 loc){
  vec2 result=vec2(1.);
  float pixel=clamp(length(fwidth(p))*.218,.026,5.);
  // End the search at the innermost rail. Both optical collectors are
  // strictly inside this radius, including during the two handovers.
  vec2 v=p.xy-vec2(0.,2560.),d=uAperture.xy-p.xy;
  float delta=dot(v,v)-1940.*1940.;
  if(delta<=0.||sApron[0].w<=0.)return result;
  float b=-dot(v,d);
  float t=delta/(b+sqrt(max(0.,b*b-dot(d,d)*delta)));
  float start=loc.x*(12./16084.95439);
  float end=start;
  if(abs(uAperture.x)>.1){
    vec2 tip=v+d*t;
    end+=atan(v.x*tip.y-v.y*tip.x,dot(v,tip))*(6./hPi);
  }
  int first=int(ceil(min(start,end)-.109));
  int last=int(floor(max(start,end)+.109));
  if(last<first)return result;
  float limit=mix(p.z,uAperture.z,t);
  float z0=min(p.z,limit)-92.,z1=max(p.z,limit)+92.;
  vec2 source=vec2(length(uAperture-p),.004625*distance(uAperture,vec3(0.,55.6,0.)));
  const vec4 rails=vec4(${supportRings.map(([z])=>z+'.').join(',')});
  const vec4 radii=vec4(${supportRings.map(([,r])=>r+'.').join(',')});
  for(int i=0;i<4;i++){
    if(rails[i]<z0||rails[i]>z1)continue;
    for(int j=first;j<=last;j++){
      int station=(j+12)%12,site=i*12+station;
      // The head remains on the nominal meridian even where a footing
      // moves to clear an occupied site. Its reach is the only free value.
      float angle=float(j)*(hPi/6.),rise=sReach[station][i];
      vec2 root=vec2(0.,2560.)+vec2(sin(angle),-cos(angle))*(radii[i]+rise);
      vec4 saddle=vec4(root,rails[i],rise);
      for(int k=0;k<2;k++){
        vec4 pad=sApron[site*2+k];
        float r=pad.w;
        vec3 a=pad.xyz-p;
        vec3 head=saddle.xyz-p;
        float stem=r*${tube};
        head.z+=(float(k)*2.-1.)*(stem*${taper}+1.82);
        result.y=min(result.y,primaryBeam(a,head,stem,${taper}*stem,l,source,pixel));
        if(abs(a.z)<150.){
          vec3 n=groundUp(pad.xyz);
          float y=dot(a,n);
          float gap=length(a-y*n)-r*.97;
          float ambient=(1.-smoothstep(-.17,1.75,gap))*.42+.116*(1.-smoothstep(0.,8.,gap));
          result.x=min(result.x,1.-ambient);
          // Ray against the finite vertical footing. Constrain by its
          // horizontal head plane to prevent a projected bulb in the field.
          vec3 u=l-dot(l,n)*n;
          vec3 startToAxis=a-y*n;
          float travel=clamp(dot(startToAxis,u)/max(.00001,dot(u,u)),0.,max(0.,(y-.54)/max(.01,dot(l,n))));
          float w=pixel+travel*source.y/source.x;
          float rim=length(startToAxis-u*travel)-r*.97;
          result.y=min(result.y,smoothstep(-w,w,rim));
        }
      }
      vec3 a=saddle.xyz-p;
      result.y=min(result.y,primaryBeam(a,a+saddle.w*groundUp(saddle.xyz),10.,15.,l,source,pixel));
    }
  }
  return result;
}
`;

export function attachShade(ground,plan){
  const sApron={value:[]},sReach={value:Array.from({length:12},()=>new Vector4())};
  for(const site of plan){
    sReach.value[site.station].setComponent(site.k,site.reach);
    for(const f of site.pair)sApron.value.push(new Vector4(...f.foot.toArray(),f.r));
  }
  for(const {u} of ground.parts)Object.assign(u,{sApron,sReach});
}

