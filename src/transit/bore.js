import {boreLightGLSL} from '../tracks/radiance.js';

export const boreLamp=1.675;

// Relative location and orientation of an instanced part in the tunnel.
// Car, cab, chairs, straps and sliding leaves all use quarter turns about
// local up. The leading cab is a half-turn of the same mould as the rear.
export function boreFrame(buffer,i,car,matrix){
  const m=matrix.elements,b=car.matrix.elements;
  const x=m[12]-b[12],y=m[13]-b[13],z=m[14]-b[14];
  const across=x*b[0]+y*b[1]+z*b[2],along=x*b[8]+y*b[9]+z*b[10];
  const c=b[0]*m[0]+b[1]*m[1]+b[2]*m[2];
  const s=b[0]*m[8]+b[1]*m[9]+b[2]*m[10];
  const d=car.boreDistance??((car.meters||0)+((car.index??1)-1)*18);
  const phase=d/12-Math.floor(d/12);
  // One signed quarter-turn with a spare two bits for the glazed end.
  const end=.125*(car.end||0);
  buffer.setXYZW(i,(across-(car.lead||1)*2.15)/4,along/10,phase*2-1,
    Math.abs(c)>.5?Math.sign(c)*(.75+end):Math.sign(s)*(.25+end));
}

// The same precomputed cosine-weighted RGB field, wall diffuser shape,
// intensity and 12 m pitch as the tunnel shader. Compute incident diffuse
// light per receiver vertex. Project the moving emitters onto the actual
// bands of side and front glazing before adding the direct term.
export const borePass=/*glsl*/`
#if !defined(ASTER_PANE) && !defined(ASTER_REMOTE)
  #define TIER 0
  ${boreLightGLSL}
  #undef TIER
  attribute vec4 movingFrame;
  float openingAt(vec3 p,vec3 lampRay,float wall,float cab){
    float across=wall*lampRay.x;
    float k=max(.0,1.356-p.x*wall)/max(.03,across);
    vec2 yz=p.yz+k*lampRay.yz;
    // Over the end console, the windshield wraps into the side windows.
    float z=abs(yz.y),y=yz.x;
    float side=smoothstep(1.671,1.962,y)*(1.-smoothstep(3.016,3.327,y));
    float door=smoothstep(1.883,2.139,y)*(1.-smoothstep(2.841,3.073,y));
    float slot=1.-smoothstep(.568,.791,abs(z-4.25));
    float bay=max(1.-smoothstep(2.452,2.733,z),smoothstep(5.714,6.109,z)*(1.-smoothstep(7.31,7.63,z)));
    float opening=max(slot*door,bay*side);
    float front=smoothstep(7.29,7.62,cab*yz.y);
    // Clip a sight line at the inclined glass before testing height.
    float depth=8.60-.34*(p.y-1.737)-p.z*cab;
    float f=min(k,max(.0,depth)/max(.03,cab*lampRay.z+.34*lampRay.y));
    float fy=p.y+f*lampRay.y;
    float windshield=smoothstep(1.682,1.966,fy)*(1.-smoothstep(3.12,3.29,fy));
    float trans=mix(opening,windshield,front);
    return mix(.0,.859*trans,smoothstep(.0,.312,across));
  }
  float admitted(vec3 p,vec3 n,vec3 ray,float side,float cab,bool outer){
    if(abs(ray.z)>=17.999)return .0;
    // Equal samples at ±height/sqrt(3) integrate the lamp face.
    vec3 delta=vec3(0.,.26356,0.);
    float part=diffuser(ray-delta,n,side)+diffuser(ray+delta,n,side);
    float transmission=outer?1.:openingAt(p,ray,side,cab);
    return transmission*part*(1.-smoothstep(12.,18.,abs(ray.z)));
  }
  vec2 rollingLight(vec3 source,vec3 norm){
    float facing=step(.5,abs(movingFrame.w));
    float c=facing*sign(movingFrame.w);
    float s=(1.-facing)*sign(movingFrame.w);
    float cab=(abs(movingFrame.w)-.25-.5*facing)*8.;
    mat2 basis=mat2(c,-s,s,c);
    vec3 n=norm;n.xz=basis*n.xz;
    vec3 p=source;
    p.xz=basis*p.xz+vec2(4.,10.)*movingFrame.xy;
    float axis=sign(movingFrame.x)*2.15;
    vec3 local=p;local.x-=axis;
    p.z+=(movingFrame.z+1.)*6.;
    float field=wallBounce(p,n).g/.967;
    float direct=.0;
    bool outer=abs(local.x)>1.392||p.y<1.087||p.y>3.626;
    for(int i=0;i<2;i++){
      float side=i==0?-1.:1.;
      float along=mod((i==0?6.:0.)-p.z+6.,12.)-6.;
      vec3 ray=vec3(5.475*side-p.x,2.275-p.y,along);
      // Each lamp takes its own route through the windows. The outer
      // pair fades to zero before the nearest index changes at ±6 m.
      direct+=admitted(local,n,ray,side,cab,outer);
      direct+=admitted(local,n,ray+vec3(0.,0.,12.),side,cab,outer);
      direct+=admitted(local,n,ray-vec3(0.,0.,12.),side,cab,outer);
    }
    return vec2(field,direct);
  }
#endif
`;
