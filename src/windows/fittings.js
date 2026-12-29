// Secondary groups are culled in plan space before testing their components.
// A rod may be tapered at either end. Negative radius denotes an ellipsoid.
export const roundFittings = /* glsl */`
bool dwOval(vec3 O,vec3 D,vec3 center,vec3 radii,inout float t,out vec3 N) {
  vec3 A = (O-center)/radii;
  vec3 B = D/radii;
  float a = dot(B,B);
  float mid = -dot(A,B)/a;
  vec3 arm = A+B*mid;
  float d = 1.-dot(arm,arm);
  if (d<0.) return false;
  float nextT = mid-sqrt(d/a);
  if (nextT<=.00001 || nextT>=t) return false;
  N = normalize((A+B*nextT)/radii);
  t = nextT;
  return true;
}

bool dwBlossom(vec3 O,vec3 D,vec3 center,vec4 flower,inout float t,out vec3 N) {
  float nearSide = t;
  vec3 normal;
  if (!dwOval(O,D,center,1.12*flower.xyz,nearSide,normal)) return false;
  bool found = dwOval(O,D,center+vec3(0.,flower.y*.364,0.),flower.xyz*.579,t,N);
  vec2 span = vec2(cos(flower.w),sin(flower.w));
  for (int i=0;i<7;++i) {
    vec3 c = center+flower.xyz*vec3(.537*span.x,.196*span.x*span.y,.537*span.y);
    if (dwOval(O,D,c,flower.xyz*vec3(.436,.661,.436),t,normal)) {
      found = true;
      N = normal;
    }
    span = mat2(.62349,.781831,-.781831,.62349)*span;
  }
  return found;
}

// Adjacent frusta share a tangent along the wheel-thrown body. The foot
// and rolled lip deliberately break that tangent and keep their own normals.
vec3 dwProfileNormal(int id,int pigment,vec3 P,vec3 N) {
  vec4 before = dwRow(id,pigment-5), start = dwRow(id,pigment-2);
  vec4 end = dwRow(id,pigment-1), after = dwRow(id,pigment+2);
  float a = (before.w-end.w)/(end.y-before.y);
  float b = (start.w-after.w)/(after.y-start.y);
  float q = clamp((P.y-start.y)/(end.y-start.y),0.,1.);
  vec2 radial = normalize(P.xz-start.xz);
  return normalize(vec3(radial.x,mix(a,b,q),radial.y));
}

bool dwRod(vec3 O,vec3 D,vec4 a,vec4 b,inout float t,out vec3 N) {
  if (a.w< -1.5) return dwBlossom(O,D,a.xyz,b,t,N);
  if (a.w<0.) return dwOval(O,D,a.xyz,b.xyz,t,N);
  vec3 axis = b.xyz-a.xyz;
  float h = length(axis);
  axis /= h;
  vec3 A = O-a.xyz;
  float u = dot(A,axis), v = dot(D,axis);
  vec3 R = A-u*axis, S = D-v*axis;
  if (abs(v)>.00001) {
    float cap = v>0. ? 0. : h;
    float s = (cap-u)/v;
    float radius = v>0. ? a.w : b.w;
    if (s>.00001 && s<t && length(R+s*S)<radius) {
      t = s;
      N = -sign(v)*axis;
      return true;
    }
  }
  float slope = (b.w-a.w)/h;
  float r = a.w+u*slope;
  float dr = v*slope;
  float aa = dot(S,S)-dr*dr;
  float bb = dot(R,S)-r*dr;
  float cc = dot(R,R)-r*r;
  float d = bb*bb-aa*cc;
  if (d<=0. || abs(aa)<.0000001) return false;
  float side = (-bb-sqrt(d))/aa;
  float y = u+v*side;
  if (side<=.00001 || side>=t || y<0. || y>h) return false;
  t = side;
  N = normalize(R+S*side-slope*(r+dr*side)*axis);
  return true;
}

int dwFittings(int id,vec3 O,vec3 D,inout float limit,out vec3 normal) {
  int result = -1;
  vec3 invD = dwInverse(D);
  int count = int(dwRow(id,74).x);
  int stride = (textureSize(uDwLayout,0).x-76)/3;
  for (int group=0;group<3;++group) {
    if (group>=count) break;
    int start = 76+stride*group;
    vec4 low = dwRow(id,start);
    vec3 a = (low.xyz-O)*invD;
    vec3 b = (dwRow(id,start+1).xyz-O)*invD;
    float enter = max(0.,dwMax(min(a,b)));
    if (enter>=limit || dwMin(max(a,b))<enter) continue;
    for (int i=0;i<24;++i) {
      if (i>=int(low.w)) break;
      int k = start+2+3*i;
      vec3 N;
      if (dwRod(O,D,dwRow(id,k),dwRow(id,k+1),limit,N)) {
        normal = N;
        result = k+2;
      }
    }
  }
  return result;
}

vec3 dwCornerLight(int id,vec3 P,vec3 N,vec3 scale,vec2 pivot) {
  vec4 source = dwRow(id,1);
  vec3 toLight = (source.xyz-P)*scale;
  vec3 toFront = (vec3(pivot,0.)-P)*scale;
  vec3 r = dwRow(id,2).xyz;
  float area = pow(r.x*r.y*r.z,.666667);
  float ambient = .037+.16*max(0.,dot(N,normalize(toFront)))/(1.+.217*dot(toFront,toFront));
  float illumination = .043+source.w*area*max(0.,dot(N,normalize(toLight)))/(area+dot(toLight,toLight));
  return vec3(ambient,illumination,.0046);
}
`;
