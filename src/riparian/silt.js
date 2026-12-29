// Dark organic material catches behind the toe stones. Wetter channels
// carry the fine fraction farther up into the irrigated terrace.
export const bankGLSL=/* glsl */`
float bankGrain(vec2 p){
  vec2 cell=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  vec4 x=vec4(cell.x,cell.x+1.,cell.x,cell.x+1.);
  vec4 y=vec4(cell.y,cell.y,cell.y+1.,cell.y+1.);
  x=fract(x*.1031);y=fract(y*.0973);
  vec4 n=fract((x+x*y+17.27)*(y+y*x+11.59));
  return mix(mix(n.x,n.y,f.x),mix(n.z,n.w,f.x),f.y);
}
vec3 bankTint(vec2 p,float h,vec3 base){
  if(h>=-.005||h< -3.75||p.y>237.||p.y< -260.)return base;
  vec4 b=p.x<0.?vec4(-495.,-260.,-190.28,-84.):vec4(110.5,-165.,240.,237.);
  vec2 margin=min(p-b.xy,b.zw-p);
  if(min(margin.x,margin.y)<=0.)return base;
  float broad=bankGrain(p*.085+12.6);
  float spring=bankGrain(p*.452+15.3);
  float small=bankGrain(p*1.55+81.);
  float low=.55*broad+.32*spring+.13*small;
  float damp=1.-smoothstep(-.49-.38*low,-.014,h);
  float toe=1.-smoothstep(-2.04,-1.46,h+.79*(low-.5));
  vec3 turf=mix(vec3(.253,.412,.291),vec3(.657,.793,.498),low);
  vec3 mineral=mix(vec3(.496,.518,.567),vec3(.884,.903,.83),low);
  vec3 pigment=mix(turf,mineral,toe);
  float weight=smoothstep(.08,13.6,min(margin.x,margin.y))*damp*smoothstep(-3.75,-2.74,h);
  return base*mix(vec3(1.),pigment,weight);
}`
