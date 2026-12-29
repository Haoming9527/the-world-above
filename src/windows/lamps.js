export const lamps = /* glsl */`
bool dwHousing(vec3 O,vec3 D,vec3 center,vec3 r,vec4 form,inout float t,out vec3 N) {
  if (form.x==2.) {
    vec3 nearT;
    float depth;
    if (!dwBox(O,dwInverse(D),center-r,center+r,nearT,depth) || depth>=t) return false;
    t = depth;
    N = depth==nearT.z ? vec3(0.,0.,-sign(D.z)) :
        (depth==nearT.x ? vec3(-sign(D.x),0.,0.) : vec3(0.,-sign(D.y),0.));
    return true;
  }
  vec3 h = vec3(0.,r.y,0.);
  return dwRod(O,D,vec4(center-h,r.x),vec4(center+h,r.x*form.y),t,N);
}

float dwThroughLamp(int id,vec3 O,vec3 D,float limit) {
  vec3 c = dwRow(id,1).xyz;
  vec3 r = dwRow(id,2).xyz;
  vec4 style = dwRow(id,75);
  vec3 N;
  if (style.x==0.) return dwOval(O,D,c,r,limit,N) ? .237 : 1.;
  return dwHousing(O,D,c,r,style,limit,N) ? .048 : 1.;
}

void dwCord(vec3 offset,vec3 D,float t,float pixel,float eyeZ,vec3 ambient,inout vec3 color) {
  float rod = -dot(offset.xz,D.xz)/dot(D.xz,D.xz);
  float width = pixel*(1.+max(0.,rod)/max(.0001,eyeZ));
  vec3 cable = offset+rod*D;
  if (rod>0. && rod<t && cable.y>0.) {
    float amount = 1.-smoothstep(.003-.5*width,.003+.5*width,length(cable.xz));
    color = mix(color,.005*ambient,amount*min(.006/width,1.));
  }
}

void dwLamp(int id,vec3 O,vec3 D,float t,float pixel,float eyeZ,vec3 ambient,vec3 lamp,inout vec3 color) {
  vec4 source = dwRow(id,1);
  vec3 radius = dwRow(id,2).xyz;
  vec4 form = dwRow(id,75);
  vec3 offset = O-source.xyz;
  if (form.x==2.) {
    vec3 cableSpan = vec3(.68*radius.x,0.,0.);
    dwCord(offset+cableSpan,D,t,pixel,eyeZ,ambient,color);
    dwCord(offset-cableSpan,D,t,pixel,eyeZ,ambient,color);
  } else if (form.x!=3.) dwCord(offset,D,t,pixel,eyeZ,ambient,color);

  if (form.x!=0.) {
    vec3 n;
    if (!dwHousing(O,D,source.xyz,radius,form,t,n)) return;
    vec3 q = (offset+t*D)/radius;
    float panel = n.y<-.91 ? form.w : (n.y>.91 ? dwRow(id,74).y : form.z);
    float width = pixel*(1.+t/max(.001,eyeZ))/radius.y;
    float rim = smoothstep(.903-min(width,.75)*.5,.938+width*.5,abs(q.y));
    float edge = abs(n.y)>.91 ? 0. : rim;
    vec3 paper = form.z>.007 ? vec3(.664,.497,.318) : vec3(.142,.082,.043);
    vec3 paint = paper*ambient*(.079+.235*max(-n.z,0.));
    paint += lamp*source.w*panel;
    color = mix(paint,.009*ambient+.013*lamp,.93*edge);
    return;
  }

  // Filter a spherical paper light over its projected pixel footprint.
  vec3 A = offset/radius, B = D/radius;
  float b = dot(B,B);
  float mid = -dot(A,B)/b;
  vec3 nearSide = A+mid*B;
  float rho = length(nearSide);
  float edge = mid-sqrt(max(0.,1.-rho*rho)/b);
  if (edge<=0. || edge>=t) return;
  float equivalent = sqrt(radius.x*radius.y);
  float size = pixel*(1.+edge/max(.001,eyeZ))/equivalent;
  if (rho >= 1.+.5*size) return;
  float alpha = (1.-smoothstep(1.-.5*size,1.+.5*size,rho))*min(1.,5./(size*size));
  vec3 n = normalize(A+B*edge);
  float ribs = 1.-.079*cos(n.y*72.)*(1.-smoothstep(.028,.168,size));
  float diffusion = .67+.33*max(0.,-dot(n,normalize(B)));
  vec3 paper = vec3(.621,.563,.423)*ambient*(.085+.2*max(-n.z,0.));
  vec3 emitted = lamp*source.w*diffusion;
  color = mix(color,ribs*(paper+emitted),alpha);
}
`;
