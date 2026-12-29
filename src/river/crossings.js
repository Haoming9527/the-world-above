import {DataTexture,Vector4,LinearFilter,DataUtils,RGBAFormat,HalfFloatType} from 'three';
import {R,toXYZ,smooth} from '../base/space.js';
import {S,Z,LENGTH,grade,arcStart,arcEnd} from '../fold/route.js';
import {rise} from '../fold/deck.js';
import {ribHeight,ribOffset} from '../fold/span.js';
import {alignment} from '../ways/alignment.js';
import {archForm} from '../ways/arch.js';

const maximum=10,bins=256;
const spindle={
  id:'spindle',length:LENGTH,ds:0,dz:-1,S:()=>S,Z,radius:3.598,
  grade,arch:{start:arcStart,end:arcEnd,width:.476,depth:.594}
};

// Two horizontal coordinates and a height in a rigid frame at midspan.
// Retain the true bend of the orbital band in the height samples.
export function riverSections(network,spindlePresent=!!network){
  const routes=[];
  if(spindlePresent)routes.push(spindle);
  for(const road of network?.bridges??[]){
    const r=alignment(road,()=>0);
    r.arch=archForm(r);
    routes.push(r);
  }
  if(routes.length>maximum)throw Error('Bridge survey is full');
  const vectors=()=>Array.from({length:maximum},()=>new Vector4());
  const centre=vectors(),axes=vectors(),form=vectors(),ribs=vectors();
  const rows=Math.max(1,routes.length);
  const packed=new Uint16Array((bins+1)*rows*4);
  for(const [i,r] of routes.entries()){
    const {length,ds,dz,radius,arch}=r;
    const mid=length/2,theta=r.S(mid)/R,special=r===spindle;
    const v=toXYZ(r.S(mid),0,r.Z(mid));
    centre[i].set(v.x,v.y,v.z,mid);
    axes[i].set(Math.cos(theta),Math.sin(theta),ds,dz);
    const sag=t=>R*(1-Math.cos(ds*(t-mid)/R));
    const w=radius+(special?0:.091);
    const crown=t=>smooth(-.38,1,1-Math.abs(2*t-r.clear[0]-r.clear[1])/(r.clear[1]-r.clear[0]));
    const upper=t=>special ? .151+.294*rise(t) : Math.max(0,(arch ? .57 : 1.038)*crown(t)-.216);
    let roof=0;
    for(let j=0;j<=bins;j++){
      const t=length*j/bins,y=r.grade(t)+sag(t),index=(i*(bins+1)+j)*4;
      const top=y+upper(t),base=y-(special ? .224 : 1.50);
      let bow=top,side=w;
      if(arch){
        if(special){bow=ribHeight(t);side=ribOffset(bow)}
        else {
          const h=arch.reach(t);
          bow=y+h;side=arch.line(h);
        }
      }
      roof=Math.max(roof,top,bow);
      for(const [k,f] of [base,top,bow,side].entries())packed[index+k]=DataUtils.toHalfFloat(f);
    }
    form[i].set(w,roof+.61,special?1:0,(i+.5)/rows);
    if(arch)ribs[i].set(arch.start-mid,arch.end-mid,arch.width*.5,arch.depth*.5);
    else ribs[i].set(0,0,0,0);
  }
  const atlas=new DataTexture(packed,bins+1,rows,RGBAFormat,HalfFloatType);
  atlas.name='Bridge stations · soffit, shoulder and bow';
  atlas.magFilter=atlas.minFilter=LinearFilter;
  atlas.needsUpdate=true;
  const spans={value:0},active=new Int32Array(maximum);
  const uniforms={canalSections:{value:atlas},canalSpanCount:spans,canalOrder:{value:active},
    canalCentre:{value:centre},canalAxis:{value:axes},canalForm:{value:form},canalRibs:{value:ribs}};
  function update(eye){
    let n=0;
    for(let i=0;i<routes.length;i++){
      const c=centre[i];
      const d2=(c.x-eye.x)**2+(c.y-eye.y)**2+(c.z-eye.z)**2;
      if(d2<(1920+c.w)**2)active[n++]=i;
    }
    spans.value=n;
  }
  return {uniforms,update,dispose:()=>atlas.dispose()};
}

// A screen ray cannot see a soffit obscured by the deck itself. Intersect
// its reflected beam with two swept profiles in a local tangent frame.
export const crossingsGLSL=/*glsl*/`
uniform sampler2D canalSections;
uniform int canalSpanCount;
uniform int canalOrder[${maximum}];
uniform vec4 canalCentre[${maximum}],canalAxis[${maximum}];
uniform vec4 canalForm[${maximum}],canalRibs[${maximum}];

vec3 bridgeAxes(vec3 v,vec4 a) {
  float east=dot(v.xy,a.xy);
  return vec3(v.z*a.z-east*a.w,dot(v.xy,vec2(-a.y,a.x)),east*a.z+v.z*a.w);
}
vec4 sectionAt(float t,float halfLength,float row){
  float u=(.5+.5*t/halfLength)*${bins}.;
  return textureLod(canalSections,vec2((u+.5)/${bins+1}.,row),0.);
}
vec2 clipLine(float pos,float d,float radius) {
  float inv=1./(abs(d)>.00001?d:.00001);
  vec2 v=(vec2(-radius,radius)-pos)*inv;
  return vec2(min(v.x,v.y),max(v.x,v.y));
}
float falls(float h,float sigma) {
  float x=h/max(.001,sigma);
  return smoothstep(-1.9,1.9,x);
}

// Sample the irradiance and water colour on the side facing the facet.
// Directional light on the exposed flange is separate from light returned
// to the lower surface by diffuse sky and the water below it.
vec3 bridgeRadiance(vec3 p,vec3 r,float t,float sideLight,float rim,float red,float bow){
  vec3 hit=p+r*t;
  vec3 edge=mix(vec3(.037,.084,.061),vec3(.235,.046,.023),red);
  vec3 paint=mix(edge,vec3(.48,.433,.319),.38*bow);
  vec3 wall=paint*(uSkylight*.55+uFlux*sideLight/hPi);
  vec3 steel=mix(vec3(.039,.054,.046),vec3(.083,.074,.053),red);
  vec3 bottom=steel*(uSkylight*.126+uFlux*.012);
  vec3 lamp=vec3(1.,.659,.365)*uNight*mix(.003,.024,rim);
  return lightThroughAir(mix(bottom,wall,rim)+lamp,hit);
}

// Find the point on the bowed girder closest to this ray, projected
// perpendicular to it. Width is the projection of the real cross-section.
// The unresolved slope variance is transformed by the reflection Jacobian.
vec2 bowBeam(vec3 a,vec3 d,vec3 n,float slope,float side,float seed,float halfLength,
             float row,vec4 wing,float last) {
  float station=clamp(seed,wing.x,wing.y);
  vec3 delta,axis;
  float t;
  for(int j=0;j<3;j++){
    vec4 f=sectionAt(station,halfLength,row);
    float b=halfLength*(2./${bins}.);
    vec4 ahead=sectionAt(station+b,halfLength,row),behind=sectionAt(station-b,halfLength,row);
    axis=vec3(side*(ahead.w-behind.w),ahead.z-behind.z,2.*b);
    delta=vec3(side*f.w,f.z,station)-a;
    t=dot(delta,d);
    delta-=d*t;
    if(j==2)break;
    vec3 v=axis-d*dot(axis,d);
    station=clamp(station-2.*b*dot(delta,v)/max(.003,dot(v,v)),wing.x,wing.y);
  }
  if(t<.01||t>last)return vec2(0.);
  float cosine=max(.008,dot(d,n));
  float err=length(delta);
  vec3 crossDir=cross(d,axis);
  vec3 normal=err>.0001?delta/err:crossDir/max(.0001,length(crossDir));
  float width=dot(wing.zw,abs(normal.xy));
  float dev=1.414214*slope*t*length(cosine*normal-dot(normal,n)*d);
  float cover=falls(width-err,dev)-falls(-width-err,dev);
  return vec2(cover,t);
}

// Elevation across a skew bridge is measured radially. The table
// includes the sag of its centreline. Subtract the mixed and transverse
// terms from each returned height. The road surface drains to each kerb.
float overDeck(vec3 q,vec4 axis,float district) {
  float east=q.x*axis.w;
  return q.y+east*(q.z*axis.z-.5*east)/worldR+district*.005*abs(q.x);
}
// Fraction of cosine-weighted skylight intercepted by a level plate.
// Each corner contributes a signed differential-to-rectangle view factor.
float quarterCover(float x,float z,float h) {
  vec2 cosines=vec2(x,z)*inversesqrt(vec2(x*x,z*z)+h*h);
  vec2 phi=atan(vec2(z,x)*inversesqrt(vec2(x*x,z*z)+h*h));
  return dot(cosines,phi)*(.5/hPi);
}
float coverOf(vec2 u,vec2 v,float h) {
  return quarterCover(u.x,v.x,h)-quarterCover(u.y,v.x,h)
        -quarterCover(u.x,v.y,h)+quarterCover(u.y,v.y,h);
}

float overhead(vec3 p,float metres) {
  if(metres>1530.)return 1.;
  for(int k=0;k<${maximum};k++){
    if(k>=canalSpanCount)break;
    int i=canalOrder[k];
    vec4 span=canalCentre[i];
    vec3 rel=p-span.xyz;
    float reach=span.w+47.;
    if(dot(rel,rel)>reach*reach)continue;
    vec3 q=bridgeAxes(rel,canalAxis[i]);
    vec4 b=canalForm[i];
    float width=b.x;
    float gap=max(abs(q.x)-width,abs(q.z)-span.w);
    if(gap>38.)continue;
    vec4 beam=sectionAt(clamp(q.z,-span.w,span.w),span.w,b.w);
    float h=max(.24,beam.x-overDeck(q,canalAxis[i],1.-b.z));
    vec2 a=q.x+vec2(-width,width),z=q.z+vec2(-span.w,span.w);
    // Project the top and lower corners onto the soffit plane.
    // The silhouette of the nearer web changes as the eye passes it.
    vec2 crown=a*(h/(h+beam.y-beam.x));
    if(b.z<.5){
      vec2 base=q.x+(width-.091)*vec2(-.624,.624);
      a*=h/(h+.96);
      a=vec2(min(a.x,base.x),max(a.y,base.y));
    }
    a=vec2(min(a.x,crown.x),max(a.y,crown.y));
    float shade=coverOf(a,z,h);
    // A low-albedo soffit returns a small fraction of the intercepted
    // ambient power. Direct sun and wind reflection have independent paths.
    return 1.-.945*clamp(shade,0.,1.)*(1.-smoothstep(25.,38.,gap))*(1.-smoothstep(1140.,1530.,metres));
  }
  return 1.;
}

vec4 crossed(vec3 p,vec3 r,vec3 up,float slope,float farLimit,out float range) {
  vec4 result=vec4(0.);
  range=640.;
  for(int k=0;k<${maximum};k++){
    if(k>=canalSpanCount)break;
    int i=canalOrder[k];
    vec4 span=canalCentre[i];
    vec3 rel=p-span.xyz;
    float reach=span.w+315.;
    if(dot(rel,rel)>reach*reach)continue;
    vec4 axis=canalAxis[i],form=canalForm[i];
    vec3 a=bridgeAxes(rel,axis),d=bridgeAxes(r,axis);
    // Clip to the bridge and to the reflection in front of the closest
    // known intervening vessel or pier. All ranges are along the ray.
    vec2 ts=clipLine(a.z,d.z,span.w);
    vec2 qs=clipLine(a.x,d.x,form.x);
    float lo=max(0.,max(ts.x,qs.x)),hi=min(min(farLimit,315.),min(ts.y,qs.y));
    if(hi<=lo||a.y+d.y*lo>form.y+lo*slope*4.)continue;
    vec3 A=a+d*lo,B=a+d*hi;
    A.y=overDeck(A,axis,1.-form.z);
    B.y=overDeck(B,axis,1.-form.z);
    vec4 start=sectionAt(A.z,span.w,form.w),finish=sectionAt(B.z,span.w,form.w);
    // The tilted deck changes height along the width of the ray footprint.
    float rate=(finish.x-start.x)/max(.001,hi-lo);
    float vertical=(B.y-A.y)/max(.001,hi-lo)-rate;
    float cosine=max(.01,dot(up,r));
    float stretch=cosine*vertical/max(.045,abs(d.x));
    float sigma=1.41421356*slope*sqrt(1.+stretch*stretch);
    vec2 alpha=vec2(falls(A.y-start.x,lo*sigma),falls(A.y-start.y,lo*sigma));
    vec2 beta=vec2(falls(B.y-finish.x,hi*sigma),falls(B.y-finish.y,hi*sigma));
    float along=lo+clamp((start.x-A.y)/max(.0001,vertical),0.,hi-lo);
    float edgeGain=alpha.x;
    float bottom=max(alpha.x,beta.x);
    if(form.z<.5){
      // The district sections taper below the two kerbs. Test the
      // lower return of each web at the corner of its flat soffit.
      float width=form.x-.091,base=width*.624;
      float rise=.96/max(.05,width-base);
      float e0=min(.96,max(0.,rise*(abs(A.x)-base)));
      float e1=min(.96,max(0.,rise*(abs(B.x)-base)));
      float f0=falls(A.y-start.x-e0,sigma*lo),f1=falls(B.y-finish.x-e1,sigma*hi);
      edgeGain=f0;
      vec2 lower=clipLine(a.x,d.x,base);
      float mid=clamp(vertical>0.?lower.y:lower.x,lo,hi);
      vec3 center=a+mid*d;
      float fm=falls(overDeck(center,axis,1.)-sectionAt(center.z,span.w,form.w).x,mid*sigma);
      bottom=max(f0,f1);
      if(abs(center.x)<=base+.01)bottom=max(bottom,fm);
      float pitch=rise*abs(d.x);
      // The ray can strike a sloped plate before it has crossed the
      // horizontal soffit. Correct the hit distance on each web plane.
      float web=lo+clamp((start.x+e0-A.y)/max(.0001,vertical+pitch),0.,hi-lo);
      along=max(along,web);
      if(e1>.0&&vertical>pitch){
        float back=lo+clamp((start.x-A.y+e1-pitch*(hi-lo))/(vertical-pitch),0.,hi-lo);
        along=max(along,back);
      }
    }
    float coverage=clamp(bottom-min(alpha.y,beta.y),0.,1.);
    float edge=clamp((edgeGain-alpha.y)/max(.00001,coverage),0.,1.);
    float bow=0.;
    float face=-sign(d.x);
    vec4 wing=canalRibs[i];
    if(wing.z>0.&&coverage<.992&&max(A.z,B.z)>wing.x-3.&&min(A.z,B.z)<wing.y+3.){
      vec3 n=bridgeAxes(up,axis);
      float extra=0.,rib=0.;
      for(int side=0;side<2;side++){
        float dir=side==0?-1.:1.;
        float z=clamp((dir*form.x-a.x)/(abs(d.x)>.001?d.x:.001),lo,hi);
        vec2 impact=bowBeam(a,d,n,slope,dir,a.z+z*d.z,span.w,form.w,wing,farLimit);
        float add=impact.x*(1.-extra);
        extra+=add;
        rib+=impact.y*add;
      }
      float hit=extra*(1.-coverage);
      if(hit>.001){
        coverage+=hit;
        bow=hit/coverage;
        edge=mix(edge,.594,bow);
        along=mix(along,rib/extra,bow);
      }
    }
    if(coverage<.001||along>=range)continue;
    coverage*=1.-smoothstep(218.,315.,along);
    float sun=bridgeAxes(dirLight(p),axis).x;
    float light=max(0.,sun*face);
    result=vec4(bridgeRadiance(p,r,along,light,edge,form.z,bow),coverage);
    range=along;
  }
  return result;
}
`;
