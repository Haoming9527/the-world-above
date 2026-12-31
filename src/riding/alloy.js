// The two halves of the drawn handlebar use the same tool path. U spans
// 254 mm from the centre of the stem. V starts on the crown, winding in
// opposite directions on the two halves. Work in metres, in bind space.
export const tubeWear=/*glsl*/`
      vec2 strip=(vMapUv*1024.-vec2(268.,780.))/232.;
      float arc=6.283185*strip.y;
      vec2 radial=vec2(cos(arc),-sign(p.x)*sin(arc));
      float run=.254*strip.x;
      // End faces of the 46 mm stem clamp and the thin brake ferrule.
      // A thin oxide film survives against the lips and under the bell.
      vec3 delta=vec3(x,p.yz)-vec3(.218,1.083,.223);
      float end=-.0196-dot(delta,normalize(vec3(.089,.020,.099)));
      float foot=p.x<0.?abs(run-.134)-.007:1.;
      float gap=min(min(x-.023,end),foot);
      // Fraction of the hemisphere hidden by the nearest projecting lip.
      // A 20 mm stem collar overhangs the tube by 8.3 mm, the bell clamp
      // by only 2.9 mm. This changes rapidly within the last millimetre.
      float ratio=max(.0,min(min((x-.023)/.0083,end/.0062),foot/.0029));
      float seat=.5*(1.-ratio*inversesqrt(ratio*ratio+1.));
      float edge=1.-smoothstep(.002,.026,gap+.0023*grit);
      // Use the etch swatch at a second scale. Exposure of the upper
      // face and pressure from a sleeve vary on a much longer scale than
      // the original lengthwise brushing. Keep the crown seam continuous.
      vec2 patchUV=vec2(.5+sign(p.x)*run*1.85,.43+.32*radial.y+.107*radial.x);
      float haze=clamp((textureLod(map,(780.+232.*patchUV)/1024.,1.8).r-.562)*8.,-1.,1.);
      float crown=smoothstep(-.24,.89,dot(radial,vec2(.86,.51))+.31*haze);
      float polish=crown*(1.-edge)*(.69+.31*uServiceAge);
      float seam=smoothstep(.0,.039,min(strip.y,1.-strip.y));
      float grain=clamp((sampledDiffuseColor.r-.761)*15.,-.64,.64)*seam;
      // Marks from adjusting the brake collar are short, inclined arcs.
      // The clamp rotated as it slid, scoring only the high spots.
      float shift=end-(p.x<0.?.0158:.0114)-.0032*radial.y;
      float wipe=smoothstep(.43,1.,dot(radial,vec2(.81,.586))+.42*grit-.41*haze);
      float aa=clamp(.254*footprint.x,.00015,.003);
      float cut=1.-smoothstep(.00013,.00061+aa,abs(shift+.00018*grit));
      float rub=wipe*(cut+.29*(1.-smoothstep(.0006,.004,abs(shift))))*closeUp;
      stain*=1.-.88*seat-.082*edge+.052*polish+
        closeUp*(.12*grit+.084*haze+.21*grain)+.154*rub;
      rough*=.83-.18*polish+.16*edge;
      rough+=closeUp*(.046*haze+.036*grit+.084*grain)-.116*rub;
      // Across a brush mark the slope changes more abruptly than along
      // it. Axial distortion is strongest where the collar slipped.
      tubeSlope=vec2(.057*grain+.019*grit+.013*haze,.014*grit+.027*sign(shift)*rub)
        *closeUp*uWear;
`;

// The tube sees the dark end faces of the two collars at grazing angles.
// Rays through the swept bend can also see the brake boss, grip or hose.
// The road probe intentionally omits all four.
export const tubeHardware=/*glsl*/`
float collarHit(vec3 offset,vec3 axis,float radius,vec3 v,float spread){
  float c=dot(v,axis);
  float travel=dot(offset,axis)/max(.001,c);
  float width=.00038+max(0.,travel)*spread;
  float r=length(travel*v-offset);
  float cover=smoothstep(-width,width,radius-r)-smoothstep(-width,width,-radius-r);
  return cover*smoothstep(-.0004,.0004,travel)*smoothstep(0.,.05,c);
}
vec4 handleReflection(vec3 p,vec3 v,float spread){
  // Mirror the assembly so both sides use the actual grip and pivot
  // dimensions. The reflection ray remains in steering coordinates.
  v.x*=sign(p.x);
  p.x=abs(p.x);
  const vec3 start=vec3(.218,1.083,.223);
  const vec3 grip=vec3(.307,1.103,.322);
  const vec3 pin=vec3(.2271,1.0679,.17655);
  vec3 axis=normalize(grip-start);
  float outer=collarHit(start-axis*.0196-p,axis,.0179,v,spread);
  float inner=collarHit(vec3(.023,1.056,.164)-p,vec3(-1.,0.,0.),.020,v,spread);
  float boss=localHit(p,v,pin,start-axis*.0074,.0105,spread);
  float hose=localHit(p,v,pin,vec3(.1981,1.0439,.13355),.0036,spread);
  float wrap=localHit(p,v,start,grip,.016,spread)*(1.-uRingMotion.x);
  vec4 hit=vec4(uSkylight*vec3(.139,.071,.034),1.)*wrap;
  hit=mix(hit,vec4(uSkylight*vec3(.037,.043,.042),1.),max(max(boss,hose),inner));
  return mix(hit,vec4(uSkylight*vec3(.142,.137,.125),1.),outer);
}
`;
