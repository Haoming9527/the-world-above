// The panes follow the structural steel, including the overhang and the
// half courses either side of the ridge. The same pitch is used to set
// out the pressure bars and gable flashings in the close assembly.
export const atticLights=/*glsl*/`
#if PROFILE == -1
void roofGarden(vec2 uv,vec2 footprint,float width,float lengthwise,float key,
    out vec3 base,out float rough,out float glass,out vec3 film){
  vec2 gauge=vec2(width/ceil(width/1.064),lengthwise*.5);
  vec2 pitch=(uv+vec2(.5*width,.0))/gauge;
  vec2 px=footprint/gauge;
  float cap=leaseBand(pitch.x,.039/gauge.x,px.x);
  float bead=leaseBand(pitch.y,.028/gauge.y,px.y);
  float pane=(1.-cap)*(1.-bead);
  float wet=mottling(uv*vec2(.842,3.441));
  float tint=.73+.46*leaseRand(floor(pitch)+key*5.);
  tint=mix(tint,.97,smoothstep(.31,1.46,max(px.x,px.y)));
  base=mix(vec3(.236,.258,.242)*(.79+.331*wet),vec3(.038,.079,.068)*tint,pane);
  float drip=leaseFill(uv.y-.071,.067,footprint.y);
  rough=.459-.308*pane+.127*drip*wet;
  film=vec3(.087,.099,.093);
  glass=.823*pane;
}

// The bedding and the deep return in the circular window are measured
// on the masonry, with a second plane for the inset brass frame.
void maltings(vec2 st,vec2 px,float width,float height,float rise,vec2 slope,
    out vec3 base,out float rough,out float glass,out float occ){
  vec2 brick=st*vec2(4.389,12.2),course=px*vec2(4.389,12.2);
  brick.x+=.5*mod(floor(brick.y),2.);
  float joint=max(leaseBand(brick.x,.025,course.x),leaseBand(brick.y,.066,course.y));
  float local=1.-smoothstep(.36,1.26,course.y);
  float soot=mottling(st*vec2(1.731,.394));
  float clay=.897+.173*soot+.321*(leaseRand(floor(brick))-.5)*local;
  base=mix(vec3(.277,.113,.052)*clay,vec3(.423,.349,.274),.874*joint);
  float pitch=2.*rise/width;
  float apex=height+rise-abs(st.x)*pitch;
  float span=px.y+pitch*px.x;
  float band=leaseFill(apex-st.y-.795,.183,span);
  float shade=smoothstep(-.5*span,.5*span,apex-st.y-.61);
  base=mix(vec3(.028,.056,.064),base,shade);
  base=mix(base,vec3(.503,.409,.293),band);
  float brickTop=leaseBand(st.x/.087,.048,px.x/.087);
  base*=1.-.197*brickTop*band;
  vec2 hole=st-vec2(.0,height+2.06);
  float radius=length(hole),delta=max(.0002,length(px));
  float wheel=leaseFill(radius,1.573,delta);
  float well=leaseFill(radius,1.182,delta);
  float disk=leaseFill(length(hole-.213*slope),1.083,delta);
  float angle=atan(hole.y,hole.x+.00001)*6.36619772;
  float key=fract((floor(angle)+1.)*.618);
  float seam=leaseBand(angle,.037,delta*4.642);
  vec3 stone=mix(vec3(.407,.247,.152),vec3(.583,.483,.373),key);
  base=mix(base,stone*(1.-seam*.555),wheel);
  vec3 patina=vec3(.083,.057,.032);
  base=mix(base,mix(patina,vec3(.031,.058,.079),disk),well);
  glass=.883*max(1.-shade,well*disk);
  rough=.781-.587*glass;
  float lip=leaseFill(radius-1.591,.039,delta);
  occ=(.576+.424*smoothstep(.0,1.246,apex-st.y))*(1.-.341*lip-.507*well*(1.-disk));
}

// Young plants in six-cell strips. The shallow folded trays go dark
// behind the rim. Growth varies by batch as well as by individual plug.
vec3 seedlings(vec2 shelf,float tier,float key,float blur,vec3 shade){
  float bay=shelf.x/.117,row=floor((shelf.y-.538)/.74)+key*81.;
  vec4 batch=leaseRand4(vec2(floor(bay/6.),row));
  vec4 plug=leaseRand4(vec2(floor(bay),row+19.));
  float gap=leaseBand(bay/6.,.021,blur/.702);
  float pot=leaseFill(tier-.102,.064,blur)*(1.-gap);
  float lip=leaseFill(tier-.152,.012,blur);
  float fold=leaseBand(bay,.06,blur/.117);
  vec3 tray=vec3(.019,.026,.022)*(.619+.39*batch.z-.423*fold+2.34*lip);
  shade=mix(shade,tray,pot);
  float top=tier-.169,u=(fract(bay)-.5)*.117;
  float h=.094+.187*batch.x+.117*plug.y;
  float drift=top*(plug.x-.5)*.153;
  float stem=leaseFill(u-drift,.004,blur)*leaseFill(top-.5*h,.5*h,blur);
  vec2 swath=shelf*vec2(29.36,23.41)+key*63.;
  float cluster=mottling(swath*.39)+.59*mottling(swath);
  float edge=1.-smoothstep(.016,.087,top-h+.109*(.86-cluster));
  vec2 leaves=shelf*vec2(9.41,12.71);
  vec4 cut=leaseRand4(floor(leaves)+key*41.);
  vec2 v=fract(leaves)-.5+.18*(cut.xy-.5);
  v.y+=v.x*(cut.z-.5)*1.32;
  float tip=leaseFill(length(v*vec2(.813,1.323)),.371,blur*11.);
  float mass=smoothstep(.3,1.17,cluster)*(.69+.52*tip);
  vec3 green=mix(vec3(.038,.099,.029),vec3(.147,.231,.051),cut.w*.721+.274*batch.y);
  green*=.419+.183*plug.z+.471*tip+.284*smoothstep(.054,.251,top);
  float growth=max(stem,clamp(mass,0.,1.)*edge)*smoothstep(.14,.223,tier);
  return mix(shade,green,growth*step(.113,batch.w)*(1.-.466*gap));
}

// Half a metre inside the market glazing. The projected position of
// the racks follows the view. Integrate individual leaves before joints.
void nursery(vec2 st,vec2 px,float width,float height,float apex,float key,vec2 slope,
    out vec3 base,out float rough,out float glass,out float occ,out vec3 lamp){
  float span=width/ceil(width/1.154);
  float bar=leaseBand((st.x+.5*width)/span,.036/span,px.x/span);
  float latch=leaseFill(st.y-height+.098,.067,px.y);
  float joint=leaseFill(st.y-.61*height,.034,px.y);
  float shoe=leaseFill(st.y,.364,px.y);
  float border=leaseFill(.5*width-abs(st.x),.103,px.x);
  float edge=leaseFill(apex-st.y,.115,px.y+px.x);
  float frame=max(max(shoe,border),max(max(edge,bar),max(latch,joint)));
  vec2 shelf=st-.524*slope;
  float blur=max(px.x,px.y);
  float close=1.-smoothstep(.154,.611,blur);
  float tier=mod(shelf.y-.538,.74);
  float rack=leaseBand((shelf.y-.538)/.74,.074,px.y/.74);
  float upright=leaseBand(shelf.x/2.149,.026,px.x/2.149);
  float green=mottling(shelf*vec2(3.431,1.81)+key*17.);
  float foliage=(1.-smoothstep(.236,.583,tier-.214*green))*smoothstep(.096,.444,green);
  float plants=smoothstep(.217,.583,shelf.y)*(1.-smoothstep(1.684,2.08,shelf.y));
  vec3 bench=mix(vec3(.041,.063,.057),vec3(.052,.116,.049)*(.451+green),foliage);
  if(blur<.123&&plants>.0){
    vec3 tray=seedlings(shelf,tier,key,blur,bench);
    bench=mix(bench,tray,1.-smoothstep(.018,.123,blur));
  }
  bench=mix(bench,vec3(.041,.051,.049),max(upright,rack));
  bench=mix(vec3(.058,.096,.067),bench,close);
  plants*=1.-smoothstep(.5*width-.191,.5*width+.031,abs(shelf.x));
  float back=leaseBand((st.x-.981*slope.x)/2.149,.018,px.x/2.149);
  vec3 interior=mix(vec3(.051,.085,.083)*(1.-.43*back*close),bench,plants);
  float panel=leaseRand(vec2(floor((st.x+.5*width)/span),key));
  float stain=.882+.134*mottling(st*2.)+.102*panel;
  base=mix(interior,vec3(.151,.226,.211),frame)*stain;
  occ=.653+.211*smoothstep(.0,.716,apex-st.y);
  glass=.862*(1.-frame);
  rough=.431-.21*glass;
  lamp=vec3(.148,.114,.061)*glass*plants*(.16+.56*green)*uNight;
}
#endif
`;
