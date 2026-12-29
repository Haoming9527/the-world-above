// Preserve integrated light as projected room features become subpixel.
export const distant = /* glsl */`
float dwOverlap(vec2 shift) {
  vec2 area = max(vec2(0.),1.-abs(shift));
  return area.x*area.y;
}

float dwScreenMean(vec4 c,vec2 ray,vec2 extent) {
  if (c.x<.31) return 0.;
  vec2 shift = .169*ray/extent;
  if (c.x<.589) {
    float gathered = max(0.,c.y*c.z-shift.x)+max(0.,c.y*(1.-c.z)+shift.x);
    return (1.-.15*smoothstep(.356,.544,c.x))*min(1.,gathered);
  }
  float drawn = clamp(c.y+shift.y,0.,1.);
  if (c.x>.835) drawn *= clamp((.0028+.048*abs(c.w-ray.y))/.039,0.,1.);
  return drawn;
}

// Fraction of the opening occupied by the source, times its emitted radiance.
// The lower faces of suspended fittings are visible when looking upwards.
float dwSourceMean(int id,vec3 scale,vec2 mirror,vec2 pivot,vec2 m,vec2 ray,vec4 cloth) {
  vec4 source = dwRow(id,1);
  vec3 r = dwRow(id,2).xyz*scale;
  vec4 style = dwRow(id,75);
  vec2 through = mirror*(source.xy-pivot)*scale.xy-ray*(source.z*scale.z);
  vec2 width = 2.*sqrt(r.xy*r.xy+ray*ray*r.z*r.z);
  float visible = dwOpening(.5+through/m,m,width);
  if (visible<=0.) return 0.;
  if (cloth.x>.31) {
    // A roller usually covers a high light before it covers the room.
    float transmitted = 1.-dwScreen(.5+through/m,m,ray,width,cloth).x;
    float clear = 1.-dwScreenMean(cloth,ray,m);
    visible *= min(1.37,transmitted/max(.019,clear));
  }
  float area;
  if (style.x==0.) {
    area = .861*3.14159265*r.x*r.y*length(vec3(ray*r.z/r.xy,1.));
  } else {
    float slope = max(0.,ray.y)*style.w;
    bool blade = style.x==2.;
    float top = blade ? 1. : style.y*style.y;
    slope += max(0.,-ray.y)*dwRow(id,74).y*top;
    float side = blade ? 4.*r.y*(r.x+abs(ray.x)*r.z)
                       : 2.*r.y*(1.+style.y)*length(vec2(r.x,ray.x*r.z));
    area = (blade ? 4. : 3.14159265)*r.x*r.z*slope+style.z*side;
  }
  return source.w*visible*area/(m.x*m.y);
}

// The fitted room has a near layer of seats and counters and a deeper layer
// of walls. Approximate visible direct return from overlap of the solar and
// observer projections at those depths. The baked plate holds bounce only.
float dwReturn(vec2 difference) {
  return .029+.072*dwOverlap(.91*difference)+.492*dwOverlap(3.91*difference);
}

// Below one opening per pixel the stochastic occupancy itself aliases.
// Coefficients are the mean response of a fixed 256-home radiometry sweep.
vec3 dwDistrict(vec2 ray,vec2 extent,vec3 sky,vec3 beam,float night,float solarReturn,bool street) {
  float visible = dwOverlap(.094*ray/extent);
  float up = smoothstep(-.367,.063,ray.y)*(1.-smoothstep(.59,1.98,ray.y));
  up *= 1.-smoothstep(.85,1.85,abs(ray.x));
  float full = smoothstep(5.43,11.99,extent.x*extent.y);
  vec3 bounce = vec3(.066,.059,.051)*sky;
  vec3 solar = (vec3(.030,.026,.020)+vec3(.073,.064,.052)*solarReturn)*beam;
  vec3 diffuse = bounce*(street ? .915 : .966+.19*full)+solar*(street ? .65 : .939+.054*full);
  float domestic = night*mix(.0083+.0156*up,.0091+.0052*up,full);
  float shop = mix(.058,.045,night)*(1.+.77*min(.327,abs(ray.y)));
  vec3 warm = vec3(1.34,.932,.613)*(street ? shop : domestic);
  return mix(vec3(.301,.266,.219)*(.26*sky+.043*beam),diffuse+warm,visible);
}


`;
