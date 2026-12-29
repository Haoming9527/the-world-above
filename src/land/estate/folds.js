// The outer frame is plumb. A sealed unit set into it turns in plan in
// a rectangular office. On an oval gallery it leans back at the head.
// The 128 mm minimum setback and the deeper return are measured from
// the pressure rail. The crest stays behind the 470 mm bronze screen.
export const depth=.312;
export const pitch=.153;
export const seatGLSL=/*glsl*/`
float rebate(float span){return min(${depth},span*${pitch});}
`;
export const seat=span=>Math.min(depth,span*pitch);

export const apertureGLSL=/*glsl*/`
${seatGLSL}
vec2 plateSlope(vec2 cut,bool drum){
  return drum?vec2(.0,-rebate(cut.y)/cut.y):vec2(rebate(cut.x)/cut.x,.0);
}
// Intersect the view through the outer jamb with the canted plate.
// The ray is expressed in transverse metres per metre into the façade.
vec2 glazingAt(vec2 p,vec2 ray,vec2 cut,vec2 slope,inout vec2 pixel){
  float fraction=max(.003,1.-dot(slope,ray));
  float depth=.128+.5*dot(abs(slope),cut)-dot(slope,p);
  vec2 span=slope*pixel/fraction;
  pixel=abs(pixel+ray*span)+abs(ray*span.yx);
  return p-ray*(depth/fraction);
}
// Area visible through both the outer rectangle and the inset glazing.
// Sample the two centre lines including stop, sash and centre transom.
float exposedLite(vec2 ray,vec2 cut,vec2 slope){
  vec2 gasket=cut*.5-.057;
  float depth=.128+.5*dot(abs(slope),cut);
  vec2 lo=-gasket+ray*(depth+slope*gasket);
  vec2 hi= gasket+ray*(depth-slope*gasket);
  vec2 clear=max(vec2(.0),min(cut*.5,hi)-max(-cut*.5,lo));
  return clear.x*clear.y*.964/(cut.x*cut.y);
}
`;
