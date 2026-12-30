import {HOME,SUN_RADIUS} from '../../base/space.js';

// The diffuse plates, terrain and street receivers share one directory.
// Positive references precede every garden record in a given cell.
export const estateCellGLSL=/*glsl*/`
uniform highp vec3 uEstate;
ivec2 uphillCell(vec2 p){
  ivec2 tile=lotCellAt(p);
  if(tile.y<0||tile.y>=640||uEstate.x<.5)return ivec2(0);
  int group=parcelIndex(int(uEstate.x)+((tile.x>>2)&127)+128*(tile.y>>2));
  if(group==0)return ivec2(0);
  int marker=parcelIndex(group+(tile.x&3)+4*(tile.y&3));
  if(marker==0)return ivec2(0);
  if(marker<0)return ivec2(1-marker,1-marker+parcelIndex(-marker));
  int start=int(uEstate.y)+(marker>>5);
  return ivec2(start,start+(marker&31));
}
`;

// The municipal projection ends before the opposite hills. Farther up,
// trace the same solar ray through the existing spatial lease register.
export const uplandGLSL=/*glsl*/`
${estateCellGLSL}
float beyondTown(vec3 point){
  if(sFoot.z<=.0)return 0.;
  vec4 q=sWide*vec4(point,1.);
  return smoothstep(.88,.996,max(abs(q.x),abs(q.y))/max(q.w,.001));
}
// Return sky access and occulted direct light in the wide map's feather.
vec2 hillLight(vec2 loc,float h,vec3 up,vec3 sun,float pixel,float disc){
  ivec2 span=uphillCell(loc);
  float visible=1.,shadow=.0;
  float radius=worldR-h;
  vec2 incident=vec2(dot(sun.xy,vec2(up.y,-up.x)),sun.z);
  float angle=dot(up,sun);
  float sampleRadius=min(5.6,.526*pixel);
  float angular=disc*inversesqrt(max(.06,angle));
  for(int j=span.x;j<span.y;j++){
    int k=parcelIndex(j);
    if(k<0)break;
    vec4 body=parcelAt(k),pose=parcelAt(k+1),coat=parcelAt(k+2);
    vec2 delta=loc-body.xy;
    float a=(delta.x-16084.95439*round(delta.x/16084.95439))/worldR;
    // Each wall has a different tangent. Even within the 188 m
    // register a chord can fall more than a storey below its arc.
    // Use the short arc series within this bounded support. Computing
    // the drop directly also avoids cancellation very near the footing.
    float bend=.5*a*a*(1.-a*a/12.);
    float s=a*(1.-a*a/6.),c=1.-bend;
    delta.x=radius*s;
    mat2 turn=mat2(pose.x,pose.y,-pose.y,pose.x);
    vec2 p=turn*delta;
    vec2 gap=abs(p)-body.zw;
    vec2 outside=max(gap,vec2(0.));
    float d2=max(.0001,dot(outside,outside));
    float reach=clamp(3.1*pose.w,18.,188.);
    float height=max(.0,pose.w+fract(coat.w)*2.56+(pose.z-h)-radius*bend);
    float weight=1.-smoothstep(.56*reach*reach,reach*reach,d2);
    // Cosine-weighted access past a finite vertical strip, tapering
    // around the corners. Allow a diffuse return from the cladding.
    float width=gap.x>gap.y?body.w:body.z;
    float cover=(1.-sqrt(d2/(d2+height*height)))*width*inversesqrt(d2+width*width);
    visible*=1.-(.485-.181*coat.g)*weight*cover;
    // A ray swept from the top of a rectangular wall to the receiver
    // defines a hexagon. Its normals are the two plan axes and the
    // perpendicular to the ray. Filter the largest miss in metres.
    float top=height/max(.018,angle*c+incident.x*s);
    vec2 ray=vec2(incident.x*c-angle*s,incident.y);
    vec2 side=vec2(-ray.y,ray.x)*inversesqrt(max(.00001,dot(ray,ray)));
    vec2 end=p+(turn*ray)*top;
    vec2 edges=max(min(p,end),-max(p,end))-body.zw;
    float miss=abs(dot(delta,side))-dot(body.zw,abs(turn*side));
    miss=max(miss,max(edges.x,edges.y));
    float blur=sampleRadius+min(angular*top,1.5);
    float loss=1.-smoothstep(-blur,blur,miss);
    shadow=max(shadow,loss*weight*step(.001,height));
  }
  return vec2(visible,shadow);
}
vec2 hills(vec2 loc,float h,vec3 point,vec3 up,vec3 sun,float pixel,float dist){
  if(dist<=783.)return vec2(1.,.0);
  float remote=beyondTown(point);
  if(remote<=.0)return vec2(1.,.0);
  vec3 source=uAperture-point;
  float disc=${SUN_RADIUS}*distance(uAperture,vec3(0.,${HOME+1.6},0.))*inversesqrt(max(1.,dot(source,source)));
  vec2 access=hillLight(loc,h,up,sun,pixel,disc);
  return vec2(mix(1.,access.x,remote*smoothstep(783.,1450.,dist)),access.y*remote);
}
`;
