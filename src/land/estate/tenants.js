// Each tenant fits whole mullion-width panels into an existing shell.
// A group of bays can be a sealed service manifold or a shared study.
// Inputs are addresses in the local lease. They match at both distances.
export const fitOutGLSL=/*glsl*/`
vec4 fitOut(float x,float row,float face,float key,int kind){
  if(kind!=2&&kind!=15)return vec4(-1.);
  bool office=kind==2;
  float at=x,wall=face;
  if(face>=4.){
    at=2.*(face-4.)+x;
    wall=0.;
  }
  vec4 landlord=leaseRand4(vec2(key+wall,68.127));
  // Air changes and pipework are grouped in risers crossing several floors.
  float stride=office?9.:11.;
  float shaft=at+floor(stride*landlord.y);
  float course=floor((row+floor(9.*landlord.w))/9.);
  vec4 rack=leaseRand4(vec2(floor(shaft/stride)+key*57.,course+28.561));
  float vent=(mod(shaft,stride)<.5&&rack.x>(office?.196:.582))?1.:0.;
  // The first person on a shift lights a suite, including adjacent desks.
  float bank=floor((at+floor(4.*landlord.x))/(office?4.:2.));
  vec4 shift=leaseRand4(vec2(bank+key*13.,row+57.031+7.*wall));
  float early=1.-smoothstep(5.86,8.21,uHour);
  float rounds=smoothstep(4.91,6.32,uHour)*(1.-smoothstep(21.81,23.81,uHour));
  float working=mix(.013,office?.157:.096,rounds);
  float lights=1.-smoothstep(working-.02,working+.02,shift.y);
  lights*=.242+.758*max(early,uNight);
  float drop=smoothstep(.376,.869,shift.x);
  return vec4(vent,drop,lights,vent>.5?rack.z:shift.z);
}
vec3 servicePanel(float height,float pixel,vec4 plan,vec3 beam){
  float slot=leaseBand(height/.162,.184,pixel/.162);
  vec3 main=mix(vec3(.187,.206,.193),vec3(.257,.165,.101),step(.651,plan.w));
  float seam=leaseBand(height/.784,.021,pixel/.784);
  return main*(.927-.74*slot-.261*seam)*(uSkylight*.49+beam*.211);
}
vec3 lampRow(vec4 plan,float height,float y,float pixel,float slope){
  float fraction=leaseFill(y-.253*height-slope*1.219,.047*height,pixel);
  vec3 colour=mix(vec3(.792,.418,.161),vec3(.493,.531,.557),smoothstep(.319,.942,plan.w));
  return plan.z*colour*(.326+.952*fraction);
}
`;
