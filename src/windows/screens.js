// A separate occluding layer 16–20 cm behind the pane. Its projection changes
// with both the viewing angle and solar angle. All filter widths are explicit
// because the caller may run this code under a divergent material branch.
export const screens = /* glsl */`
float dwOpening(vec2 q,vec2 extent,vec2 px) {
  vec2 width = min(q,1.-q)*extent;
  vec2 mask = smoothstep(-.5*px,.5*px,width);
  return mask.x*mask.y;
}

// type, drop or gather, share drawn from the left, slat tilt
vec4 dwTreatment(vec4 decor,float split) {
  float length = .086+1.067*pow(decor.y,1.48);
  if (decor.x > .835) length = .45+decor.y*.70;
  return vec4(decor.x,min(length,1.05),.145+.71*split,mix(-.38,1.12,decor.z));
}
float dwClosed(vec4 c) {
  if (c.x<.31) return 0.;
  float density = c.x<.589 ? 1.-.184*smoothstep(.356,.544,c.x) : 1.;
  return density*min(1.,c.y)*(c.x>.835 ? clamp(.31+abs(c.w),.4,1.) : 1.);
}
float dwTooth(float x,float duty) {
  return floor(x)*duty+min(fract(x),duty);
}
vec2 dwScreen(vec2 uv,vec2 m,vec2 slope,vec2 px,vec4 c) {
  if (c.x<.31) return vec2(0.);
  vec2 q = uv+.169*slope/m;
  if (c.x<.589) {
    // The folded heading is tighter than the free lower edge. Displace the
    // second sample by the fold depth before evaluating self-shadow.
    float x = q.x*m.x, h = q.y*m.y;
    float freeEdge = 1.-smoothstep(.023,.337,h);
    float pitch = 56.4-19.*c.y+1.18*q.y;
    float f = pitch*x+1.252*sin(10.9*x+1.26*h)+1.357*sin(5.3*x-.798*h);
    f += .91*sin(2.68*h+3.87*x)*(1.-smoothstep(0.,1.,q.y));
    f += freeEdge*.637*sin(17.*h+27.*x);
    float keep = 1.-smoothstep(.017,.11,px.x);
    float corr = .022*cos(f)*keep*clamp(slope.x,-1.414,1.414);
    x += corr;
    float bow = .0091*sin(3.*h+13.*c.z)+.003*h;
    float left = m.x*c.y*c.z+bow-x;
    float right = x-m.x*(1.-c.y*(1.-c.z))+.47*bow;
    float gap = max(left,right);
    float border = 1.-smoothstep(.011,.018+px.x,gap);
    float phase = f+pitch*corr;
    float fold = .692+.219*cos(phase)+.096*sin(2.01*phase)-.126*smoothstep(.44,.933,-cos(phase));
    float lit = mix(.646,fold,keep);
    lit *= 1.-.182*border;
    lit *= .936+.069*sin(9.31*x-.791*h);
    lit *= 1.-.076*freeEdge*(1.+sin(69.*h+phase))*keep;
    float tape = min(h+.009*sin(phase),m.y-h);
    lit *= .69+.31*smoothstep(.037-px.y,.046+px.y,tape);
    float through = .184*smoothstep(.356,.544,c.x)*mix(.56,1.,lit);
    return vec2((1.-through)*smoothstep(-.5*px.x,.5*px.x,gap),lit);
  }
  float v = (q.y-1.+c.y)*m.y;
  float drawn = smoothstep(-.5*px.y,.5*px.y,v);
  float hem = 1.-smoothstep(.016,.024+px.y,v);
  if (c.x<.835) {
    // Roller, two lengths with a welded centre seam on wide bays.
    float seam = 1.-smoothstep(.003,.005+px.x,abs(q.x-.5)*m.x);
    float selvage = max(seam*step(1.97,m.x),hem);
    return vec2(drawn,.845-.324*selvage*(1.-smoothstep(.01,.063,max(px.x,px.y))));
  }
  // Integral of the projected opaque fraction of a tilted Venetian blind.
  float duty = clamp((.0028+.048*abs(c.w-slope.y))/.039,0.,1.);
  float t = v/.039+.5*duty;
  float width = max(px.y/.039,.01);
  float alpha = (dwTooth(t+.5*width,duty)-dwTooth(t-.5*width,duty))/width;
  alpha = mix(alpha,duty,smoothstep(.37,.76,width));
  float line = abs(fract(t+.5)-.5);
  float rib = .13*smoothstep(.29,.49,line)-.23*(1.-smoothstep(.024,.081,line));
  float strand = abs(min(q.x,1.-q.x)*m.x-.133);
  float cord = (1.-smoothstep(.0019,.003+px.x,strand))*(1.-smoothstep(.006,.019,px.x));
  float lit = .61+rib*(1.-smoothstep(.006,.019,px.y))-.21*cord;
  return vec2(drawn*clamp(mix(max(alpha,cord),1.,hem),0.,1.),mix(lit,.36,hem));
}
vec3 dwFabric(float shade,vec4 decor,vec3 sky,vec3 beam,vec3 lamp,
              vec2 uv,vec2 m,vec2 ray,vec2 px,vec2 sunSlope,float areaMix) {
  vec2 q = uv+.169*ray/m;
  vec2 edge = min(q,1.-q)*m;
  float access = .389+.611*smoothstep(-.106,.163,min(edge.x,edge.y));
  float path = dwOpening(q+.169*sunSlope/m,m,px+vec2(.011));
  vec2 towardLamp = (q-vec2(.38+.25*decor.z,.757))*m;
  float transmitted = .148/(1.66+dot(towardLamp,towardLamp));
  if (areaMix>0.) {
    vec2 overlap = max(vec2(0.),1.-.169*abs(sunSlope+ray)/m);
    access = mix(access,.934,areaMix);
    path = mix(path,.872*overlap.x*overlap.y,areaMix);
    transmitted = mix(transmitted,.056,areaMix);
  }
  vec3 cloth = mix(vec3(.745,.661,.502),vec3(.358,.475,.452),smoothstep(.56,.9,decor.w));
  cloth *= mix(.42,1.,smoothstep(.09,.39,decor.z));
  return cloth*shade*(.774*(.469*access*sky+.31831*beam*path)+transmitted*lamp);
}
`;
