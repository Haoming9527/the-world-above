import {parcelGLSL} from './lots.js';
// At the scale of a pane, move through surveyed cells. A test is against
// each lease in its actual *tangent frame*. A road on the other side of
// the valley has a different up vector, even in a reflected view.
export const neighbourGLSL=/* glsl */`
${parcelGLSL}
float slabHit(vec3 O,vec3 D,vec3 bounds,out vec3 face){
  vec3 inverseD=(2.*step(vec3(0.),D)-1.)/max(abs(D),vec3(.00001));
  vec3 mid=-inverseD*O,r=abs(inverseD)*bounds;
  vec3 a=mid-r,b=mid+r;
  float t=max(max(a.x,a.y),a.z);
  face=-sign(D)*step(vec3(t),a);
  return (t>.036&&t<=min(b.x,min(b.y,b.z)))?t:1e3;
}
vec3 neighbourLight(vec3 p,vec3 ray,vec3 ambient,vec3 direct,int which,vec3 facing,
  vec3 point,float limit,float roughness,float reach,float close){
  vec4 lease=parcelAt(which),pose=parcelAt(which+1);
  vec3 albedo=parcelAt(which+2).rgb;
  vec3 N=facing;
  float arc=lease.x/worldR;
  N.xz=mat2(pose.x,-pose.y,pose.y,pose.x)*N.xz;
  N.xy=mat2(cos(arc),sin(arc),-sin(arc),cos(arc))*N.xy;
  vec3 Q=p+ray*limit;
  vec3 shade=uSkylight*(.44+.41*facing.y);
  vec3 lit=direct*max(0.,dot(N,dirLight(Q)))*shadowVisibility(Q,N)/hPi;
  vec3 lamps=vec3(0.);
  if(facing.y<.1){
    vec2 bay=vec2(abs(facing.x)>.5?point.z:point.x,point.y)/vec2(3.289,3.2);
    vec2 uv=fract(bay);
    float blur=.008+roughness*(.243+limit*.067);
    float pane=leaseRect(uv-.5,vec2(.267,.329),vec2(blur));
    float rail=leaseFill(uv.x-.5,.018,blur);
    float glow=leaseRand(floor(bay)+lease.xy);
    lamps=uNight*vec3(.189,.102,.049)*smoothstep(.53,.74,glow)*pane;
    albedo*=1.-.839*pane*(1.-rail);
  }else albedo*=.53;
  vec3 mirror=albedo*(lit+shade)+lamps;
  return mix(ambient,mirror,close*(1.-smoothstep(.68*reach,reach,limit)));
}
vec3 reflectQuarter(vec3 p,vec3 ray,vec3 ambient,vec3 direct,int self,float roughness,bool detailed,out float closest){
  closest=240.;
  float elevation=heightAt(p);
  vec3 up=groundUp(p);
  vec2 traceStep=vec2(dot(ray.xy,vec2(up.y,-up.x))*worldR/max(1.,worldR-elevation),ray.z);
  vec2 loc=vec2(atan(p.x,worldR-p.y)*worldR,p.z);
  ivec2 cell=lotCellAt(loc),stepCell=ivec2(sign(traceStep));
  vec2 metres=vec2(31.4159265359,32.);
  vec2 stride=metres/max(abs(traceStep),vec2(.00001));
  vec2 edge=mix(fract(loc/metres),1.-fract(loc/metres),step(vec2(0.),traceStep))*stride;
  float reach=109.;
  float limit=reach;
  int which=-1;
  vec3 facing,point;
  for(int pass=0;pass<7;pass++){
    ivec2 queue=lotCell(cell);
    for(int j=queue.x;j<queue.y;j++){
      int k=lotOffset(j);
      if(k==self)continue;
      vec4 site=parcelAt(k),pose=parcelAt(k+1);
      if(detailed&&pose.w>=50.)continue;
      float a=(loc.x-site.x)/worldR,b=site.x/worldR;
      mat2 turn=mat2(pose.x,pose.y,-pose.y,pose.x);
      vec3 O=vec3((worldR-elevation)*sin(a),worldR-(worldR-elevation)*cos(a)-pose.z,loc.y-site.y);
      O.xz=turn*O.xz;
      vec3 D=ray;
      D.xy=mat2(cos(b),-sin(b),sin(b),cos(b))*D.xy;
      D.xz=turn*D.xz;
      vec3 hit;
      vec3 bounds=vec3(site.z,.5*pose.w+1.,site.w);
      float t=slabHit(O-vec3(0.,.5*pose.w-1.,0.),D,bounds,hit);
      if(t<limit){
        limit=t;which=k;facing=hit;point=O+t*D;
      }
    }
    if(limit<min(edge.x,edge.y))break;
    if(edge.x<edge.y){cell.x+=stepCell.x;edge.x+=stride.x;}
    else {cell.y+=stepCell.y;edge.y+=stride.y;}
  }
  if(which<0)return ambient;
  closest=limit;
  return neighbourLight(p,ray,ambient,direct,which,facing,point,limit,roughness,reach,1.);
}
`;

export const mirrorGLSL=/* glsl */`
varying vec3 vReflect;
uniform highp int uMirrorBegin;
// Centre the test cone a little way beyond the window. This keeps a
// tenant near one end of a long wing looking into the correct street.
vec3 mirrorDistrict(vec3 p,vec3 up,vec3 ray,vec3 ambient,vec3 direct,float dist,bool detailed,out float closest){
  closest=240.;
  int owner=int(vReflect.z+.5)-1;
  if(owner<0)return ambient;
  vec2 look=vReflect.xy+vec2(dot(ray.xy,vec2(up.y,-up.x)),ray.z)*28.;
  vec4 record=parcelAt(uMirrorBegin+4*owner+(look.y>=0.?(look.x>=0.?0:1):(look.x<0.?2:3)));
  bvec2 signs=greaterThanEqual(look,vec2(0.));
  ivec2 pair=ivec2((signs.x==signs.y)==(abs(look.x)>abs(look.y))?record.xy:record.zw);
  if(pair.x==0)return ambient;
  float limit=75.;
  int which=-1;
  vec3 facing,point;
  for(int j=0;j<2;j++){
    int k=pair[j];
    if(k==0)break;
    vec4 site=parcelAt(k),pose=parcelAt(k+1);
    if(detailed&&pose.w>=50.)continue;
    float b=site.x/worldR;
    mat2 turn=mat2(pose.x,pose.y,-pose.y,pose.x);
    mat2 roll=mat2(cos(b),-sin(b),sin(b),cos(b));
    vec3 O=vec3(roll*(p.xy-vec2(0.,worldR))+vec2(0.,worldR-pose.z),p.z-site.y);
    O.xz=turn*O.xz;
    vec3 D=ray;
    D.xy=roll*D.xy;
    D.xz=turn*D.xz;
    vec3 hit;
    vec3 bounds=vec3(site.z,.5*pose.w+1.,site.w);
    float t=slabHit(O-vec3(0.,.5*pose.w-1.,0.),D,bounds,hit);
    if(t<limit&&t>.306){
      limit=t;which=k;facing=hit;point=O+t*D;
    }
  }
  if(which<0)return ambient;
  closest=limit;
  float close=1.-smoothstep(897.,1280.,dist);
  return neighbourLight(p,ray,ambient,direct,which,facing,point,limit,.135,75.,close);
}
`;
