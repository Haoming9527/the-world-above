import {SUN_RADIUS} from '../base/space.js';

// Two inclined families of 4.3 mm wire. Use their projected solid angle
// for both the silhouette and the light admitted to the deck.
export const net={pitch:.101,slope:.725,diameter:.0043,gap:.0046,
  foot:2.871,lean:.068,low:.175,high:1.151};

export const weaveGLSL=/*glsl*/`
const float pitchNet=${net.pitch};
const float halfGap=${.5*net.gap};
const vec2 winding=vec2(${net.slope},-${net.slope});
vec2 wireSpan(vec2 advance){
  return sqrt(1.+winding*winding+advance*advance);
}
vec2 wireCoverage(vec2 at,vec2 span,vec2 footprint){
  vec2 width=${net.diameter}*span;
  return vec2(grating(at.x,pitchNet,width.x,footprint.x),grating(at.y,pitchNet,width.y,footprint.y));
}
`;

// Intersect the central solar ray with the leaning guard. Convolve each
// wire's projected width with the pixel and a box of the same variance
// as the solar disc. The solid rail and posts use the ordinary shadow map.
export const shadeOak=/*glsl*/`
float netTransmission(vec2 grid,vec3 up,vec3 deck,vec3 sun){
  float along=-sun.z;
  float lateral=dot(vec2(up.y,-up.x),sun.xy);
  float rise=dot(sun,up)-along*deck.z/max(.9,dot(deck,up));
  float across=abs(lateral)-${net.lean}*rise;
  float rate=max(.008,across);
  float drop=.011*abs(grid.y)/2.82;
  float reach=max(0.,${net.foot}-sign(lateral)*grid.y-${net.lean}*drop)/rate;
  float t=grid.x+along*reach;
  float h=rise*reach-drop;
  vec2 advance=(along+winding*rise)*sign(lateral)/rate;
  vec2 at=t+winding*(h-${net.low})+halfGap*vec2(1.,-1.)*advance;
  vec2 span=wireSpan(advance);
  vec2 pixel=fwidth(at);
  float blur=1.73205*${SUN_RADIUS}*reach;
  vec2 footprint=sqrt(pixel*pixel+span*span*(blur*blur));
  vec2 hits=wireCoverage(at,span,footprint);
  float edge=.5*max(.001,length(vec2(fwidth(h),blur*length(vec2(1.,rise/rate)))));
  float gate=smoothstep(-edge,edge,min(h-${net.low},${net.high}-h));
  gate*=step(0.,min(t,200.-t))*smoothstep(.008,.026,across);
  return mix(1.,(1.-hits.x)*(1.-hits.y),gate);
}
`;
