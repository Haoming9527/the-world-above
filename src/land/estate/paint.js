// A common material schedule for the opaque envelope and the individual
// milled frames. All dimensions below are in metres on the wall plane.
export const finishGLSL=/*glsl*/`
vec3 liningTint(float style,float seed){
  vec3 colour=style<.9?vec3(.054,.113,.093):style<1.9?vec3(.067,.115,.149):
              style<2.9?vec3(.167,.067,.043):style<3.9?vec3(.186,.141,.093):
              style<4.9?vec3(.153,.199,.119):vec3(.162,.101,.053);
  return mix(colour,vec3(.326,.298,.221),.236*smoothstep(.589,.892,seed));
}

vec3 sunCloth(float dye){
  return dye<.145?vec3(.354,.173,.087):dye<.314?vec3(.302,.373,.279):
         dye<.461?vec3(.189,.263,.285):dye<.817?vec3(.642,.528,.362):vec3(.678,.644,.556);
}
float clothWeave(vec2 xy,vec2 px,float dye){
  if(px.x>.216)return .967;
  float stripe=leaseBand(xy.x/.223,.143,px.x/.223);
  float range=1.-smoothstep(.001,.026,px.x);
  float cotton=.5;
  if(range>.0)cotton=mottling(xy*vec2(182.,261.));
  float stretch=sin(xy.x*8.36+xy.y*.34+dye*22.);
  return .967+.046*stretch+.268*range*(cotton-.5)+(dye<.39?.286:.052)*(stripe-.286);
}

// The ground storey sees the most wear on the old leases. Above the
// damp course, timber galleries and ceramic vent panels run in vertical
// stacks, while the older brick apartments retain light mortar reveals.
vec3 wallSkin(vec3 base,vec2 st,vec2 unit,vec2 gap,vec2 px,int kind,float style,float key){
  float part=fract(key*37.377+.283);
  float y=st.y;
  float band=1.-smoothstep(unit.y-.094-px.y*.53,unit.y+.034+px.y*.53,y);
  float alignment=leaseBand(y/.276,.009,px.y/.276);
  float stripe=leaseFill(y-unit.y+.084,.036,px.y);
  float rust=1.-smoothstep(.273,.964,fract(part*4.317+key));
  // Beyond the projected half metre integrate facade staining and
  // grain to their mean reflectance. Cross-fade below the Nyquist limit.
  float detail=1.-smoothstep(.321,1.2,min(px.x,px.y));
  float age=.5,soak=.5;
  if(detail>.0){
    age=mix(.5,mottling(.146*st+key*24.),detail);
    soak=mix(.5,mottling(st*vec2(.654,.193)+key*36.),detail);
  }
  vec3 weather=vec3(.787,.769,.734)+.189*age+.235*soak;
  float render=kind==14?.193:kind==1?.329:.487;
  float plinth=render*(.738+.43*rust)*band;
  vec3 course=part>.58?vec3(.196,.19,.178):vec3(.282,.237,.187);
  vec3 foundation=course*(.894+.261*age)*(1.-.418*alignment);
  base=mix(base,foundation,plinth);
  float face=step(.427,part)*step(.001,y)*(1.-step(14.,style));
  float grating=kind==1?.741:kind==14?.301:style>3.9?.622:.117;
  float panel=1.-smoothstep(-px.x*.66-.056,px.x*.66+.047,gap.x);
  float upper=1.-smoothstep(.015,.149,gap.y);
  float board=leaseBand(st.x/.119,.042,px.x/.119);
  vec3 slat=mix(vec3(.084,.087,.076),vec3(.197,.096,.047),step(.76,part));
  slat*=.815+.316*soak-.351*board;
  float wood=grating*panel*face*(1.-.648*band)*(1.-.541*upper);
  base=mix(base,slat,wood);
  base*=1.-.162*stripe;
  return base*weather;
}
`;
