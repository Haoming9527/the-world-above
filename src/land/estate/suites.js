// Estimate the area of the suites in an unresolved camera footprint.
// A single lease can span several adjacent lights. Mix their drop, vent
// and weekday schedule before resolving the film and its reflected ray.
export const suites=/*glsl*/`
vec4 neighbouringSuites(vec2 coordinate,vec2 pixel,vec2 size,float side,float key,int kind,float spread){
  vec2 cell=clamp(floor(coordinate),vec2(.0),size-1.);
  vec4 centre=fitOut(cell.x,cell.y,side,key,kind);
  vec2 offset=coordinate-cell-.5;
  // A resolved floor still uses its own schedule, even at a grazing
  // angle. As floors merge, cross-fade to a box footprint, capped at
  // two sample centres in each direction. Beyond that use the mean.
  vec2 amount=clamp(.5+(abs(offset)-.5)/clamp(pixel,vec2(.0001),vec2(1.)),.0,.5);
  amount*=spread;
  vec2 delta=clamp(cell+sign(offset),vec2(.0),size-1.);
  vec4 left=fitOut(delta.x,cell.y,side,key,kind);
  vec4 below=fitOut(cell.x,delta.y,side,key,kind);
  vec4 corner=fitOut(delta.x,delta.y,side,key,kind);
  return mix(mix(centre,left,amount.x),mix(below,corner,amount.x),amount.y);
}
vec3 integratedSuite(vec3 room,vec4 plan,vec3 sky,vec3 beam){
  // Integrate the strip light over .094 of the opening. Blind fabric
  // intercepts the same share of the lit room as in the near fitting.
  vec3 lamp=mix(vec3(.792,.418,.161),vec3(.493,.531,.557),smoothstep(.319,.942,plan.w));
  vec3 lit=room+lamp*((.326+.952*.094)*plan.z);
  vec3 cloth=vec3(.569,.499,.403)*mix(.348,1.103,plan.w);
  return mix(lit,cloth*(sky*.563+beam*.175),.743*plan.y);
}
`;
