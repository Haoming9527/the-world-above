// All intersections use a +Z ray pointing into the plan. The ray parameter is
// actual depth from the pane, including when the fitted floor plan is scaled.
export const roomTrace = /* glsl */`
struct DwHit {
  float t;
  int slot;
  int face;
  vec3 N;
  vec3 lo;
  vec3 hi;
};
float dwMax(vec3 v) { return max(v.x,max(v.y,v.z)); }
float dwMin(vec3 v) { return min(v.x,min(v.y,v.z)); }

bool dwBox(vec3 O,vec3 invD,vec3 low,vec3 high,out vec3 nearT,out float t) {
  vec3 a = (low-O)*invD, b = (high-O)*invD;
  nearT = min(a,b);
  t = dwMax(nearT);
  return t>0. && dwMin(max(a,b))>=t;
}

DwHit dwTrace(int id,vec3 size,int count,vec3 O,vec3 D) {
  vec3 invD = dwInverse(D);
  vec3 limits = (step(vec3(0.),D)*size-O)*invD;
  float depth = dwMin(limits);
  DwHit hit = DwHit(depth,6,0,vec3(0.),vec3(0.),size);
  vec3 axis = limits;
  float bevel = 0.;
  for (int i=0;i<7;++i) {
    if (i>=count) break;
    int k = 11+i*7;
    vec4 a = dwRow(id,k);
    vec3 b = dwRow(id,k+1).xyz;
    vec3 entry;
    float t;
    if (!dwBox(O,invD,a.xyz,b,entry,t) || t>=hit.t) continue;
    if (a.w>0.) {
      // Advance a supporting plane on the rounded edge of a cushion.
      vec3 lo = a.xyz+a.w, hi = b-a.w;
      for (int iteration=0;iteration<4;++iteration) {
        vec3 P = O+D*t;
        vec3 v = P-clamp(P,lo,hi);
        float distanceToCore = length(v);
        if (distanceToCore<=a.w+.00012) break;
        t += (distanceToCore-a.w)*distanceToCore/max(-dot(v,D),.000001);
      }
      vec3 P = O+D*t;
      if (t>=hit.t || length(P-clamp(P,lo,hi))>a.w+.0009) continue;
    }
    depth = dwMax(entry);
    hit = DwHit(t,k+2,0,vec3(0.),a.xyz,b);
    axis = entry;
    bevel = a.w;
  }
  bool shell = hit.slot==6;
  if (depth==axis.z) {
    hit.N.z = -1.;
  } else if (depth==axis.x) {
    hit.face = ((D.x<0.)==shell) ? 1 : 2;
    hit.N.x = -sign(D.x);
  } else {
    hit.face = ((D.y<0.)==shell) ? 3 : 4;
    hit.N.y = -sign(D.y);
  }
  if (bevel>0.) {
    vec3 p = O+D*hit.t;
    hit.N = normalize(p-clamp(p,hit.lo+bevel,hit.hi-bevel));
  }
  return hit;
}

bool dwBlocked(int id,int count,vec3 O,vec3 D,float limit,int slot) {
  vec3 invD = dwInverse(D);
  for (int i=0;i<7;++i) {
    if (i>=count) break;
    int k = 11+i*7;
    if (k+2==slot) continue;
    vec3 nearT;
    float t;
    if (dwBox(O,invD,dwRow(id,k).xyz,dwRow(id,k+1).xyz,nearT,t) && t<limit) return true;
  }
  return false;
}

void dwPlates(int id,vec3 P,DwHit hit,float pixel,vec2 ray,out vec3 paint,out vec3 gains) {
  vec3 span = hit.hi-hit.lo;
  vec3 q = clamp((P-hit.lo)/span,vec3(0.),vec3(1.));
  vec2 uv = hit.face==0 ? q.xy : (hit.face<3 ? q.zy : q.xz);
  vec2 metric = hit.face==0 ? span.xy : (hit.face<3 ? span.zy : span.xz);
  vec4 rect = dwRow(id,hit.slot+hit.face);
  vec2 address = rect.xy+uv*rect.zw;
  float width = float(textureSize(uDwPaint,0).x);
  vec2 density = rect.zw*width/metric;
  float incidence = max(.133,-dot(normalize(vec3(ray,1.)),hit.N));
  // Chart gutters are eight pixels wide at 2048² and 3.75 in compact mode.
  float lod = clamp(log2(pixel*max(density.x,density.y)/incidence),0.,log2(width/256.)-.16);
  // The compact plate is resampled at a nonintegral ratio. Restrict both
  // trilinear taps to texels whose complete footprints stay in the gutter.
  float period = exp2(ceil(lod))/width;
  vec2 safeLo = (ceil((rect.xy-8./2048.)/period)+.5)*period;
  vec2 safeHi = (floor((rect.xy+rect.zw+8./2048.)/period)-.5)*period;
  address = clamp(address,safeLo,safeHi);
  paint = textureLod(uDwPaint,address,lod).rgb;
  paint *= paint;
  vec3 ramps = textureLod(uDwLight,address,lod).rgb;
  ramps *= ramps;
  gains = vec3(ramps.r,.28*ramps.g/max(.034,1.-ramps.g),.25*ramps.b);
}

bool dwPlant(int id,vec3 O,vec3 D,inout float limit,out vec3 paint,out vec3 normal) {
  vec4 planter = dwRow(id,3);
  if (planter.w==0.) return false;
  vec3 A = (O-planter.xyz)/planter.w;
  vec3 B = D/planter.w;
  vec3 invD = dwInverse(B);
  vec3 t0 = (vec3(-.47,0.,-.47)-A)*invD, t1 = (vec3(.47,1.30,.47)-A)*invD;
  float enter = max(0.,dwMax(min(t0,t1)));
  if (enter>limit || dwMin(max(t0,t1))<enter) return false;
  float previous = limit;
  float t;

  // Truncated earthenware cone and dark topsoil.
  float gradient = .061/.313;
  vec3 U = vec3(A.xz,.114+gradient*A.y);
  vec3 V = vec3(B.xz,gradient*B.y);
  float a = dot(V.xy,V.xy)-V.z*V.z;
  float b = dot(U.xy,V.xy)-U.z*V.z;
  float c = dot(U.xy,U.xy)-U.z*U.z;
  float disc = b*b-a*c;
  if (disc>0. && abs(a)>.00001) {
    t = (-b-sqrt(disc))/a;
    vec3 p = A+B*t;
    if (t>0. && t<limit && p.y>0. && p.y<.313) {
      limit = t;
      normal = normalize(vec3(p.x,-gradient*length(p.xz),p.z));
      paint = vec3(.284,.115,.056)*(p.y>.29 ? 1.14 : 1.);
    }
  }
  A.y -= .313;
  t = -A.y*dwInverse(B).y;
  if (t>0. && t<limit && length(A.xz+B.xz*t)<.175) {
    paint = vec3(.073,.044,.029);
    normal = vec3(0.,1.,0.);
    limit = t;
  }

  // Every leaf has its own 3D axis and azimuth. They share a basal rosette.
  for (int j=0;j<12;++j) {
    vec4 leaf = dwRow(id,60+j);
    vec3 side = normalize(vec3(-leaf.z,0.,leaf.x));
    vec3 N = cross(side,leaf.xyz);
    float denominator = dot(B,N);
    if (abs(denominator)<.000001) continue;
    t = -dot(A,N)/denominator;
    if (t<=0. || t>=limit) continue;
    vec3 p = A+t*B;
    float h = dot(p,leaf.xyz)/dot(leaf.xyz,leaf.xyz);
    if (h<=0. || h>=1.) continue;
    float width = 4.*h*(1.-h)*(.37+.66*h);
    float x = dot(p,side)/leaf.w;
    if (abs(x)>width) continue;
    normal = normalize(-sign(denominator)*normalize(N)+x*.37*side);
    float vein = 1.+.298*(1.-smoothstep(.028,.071,abs(x)))+.161*x;
    paint = vec3(.073,.142,.046)*vein*(.84+.53*h);
    limit = t;
  }
  return limit < previous;
}
`;
