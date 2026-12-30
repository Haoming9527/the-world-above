import {setback} from './housing.js';

// A horizontal slab of depth d removes 1 - y/hypot(y,d) of the
// cosine-weighted upper hemisphere at a vertical surface y below it.
// Integrate the unblocked part over the local vertical pixel footprint.
export const galleryGLSL=/*glsl*/`
bool behindGallery(int kind,float style){
  return kind==1&&(style==10.||style==11.);
}
float galleryDepth(float style){return style==10.?${setback[10]}:${setback[11]};}
float gallerySky(float style,float gap,float py){
  float d=galleryDepth(style)+(style==10.?.072:.139);
  float y=gap-(style==10.?.157:.245);
  vec2 t=max(vec2(.0),y+vec2(-.5,.5)*py);
  return (t.x+t.y)/(length(vec2(d,t.x))+length(vec2(d,t.y)));
}
vec3 galleryReturn(vec3 open,vec3 sky,float style,float y,float slope,float height,float py){
  float edge=y+galleryDepth(style)*slope;
  float top=smoothstep(height-.253-py,height-.171+py,edge);
  float bottom=1.-smoothstep(1.129-py,1.196+py,edge);
  vec3 parapet=style==10.?vec3(.042,.051,.048):vec3(.147,.146,.139);
  return mix(mix(open,sky*parapet,bottom),sky*vec3(.132,.123,.109),top);
}
`;

// A common material schedule for the opaque envelope and the individual
// milled frames. All dimensions below are in metres on the wall plane.
export const finishGLSL=/*glsl*/`
${galleryGLSL}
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
  float stretch=sin(xy.x*8.36+xy.y*.34+dye*22.)*(1.-smoothstep(.103,.216,px.x));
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
  // A keyed finish erodes over a broad area. Water drains in narrower
  // runs. The oldest mortar picks up the most dirt at the splash course.
  float porous=kind==14?.94:kind==0?.68:.34;
  float wear=porous*(.38+.62*rust);
  float runoff=clamp(.63-age+.62*(.5-soak),.0,1.);
  float wet=exp(-max(0.,y-.25)*.57)*(.34+1.29*runoff);
  vec3 weather=vec3(.93,.921,.907)+(.186+.399*wear)*(age-.41)
              +(.167+.228*wear)*(soak-.452)-vec3(.32,.26,.22)*wear*wet;
  float render=kind==14?.193:kind==1?.329:.487;
  float plinth=render*(.738+.43*rust)*band;
  vec3 course=part>.58?vec3(.196,.19,.178):vec3(.282,.237,.187);
  vec3 foundation=course*(.894+.261*age)*(1.-.418*alignment);
  if(behindGallery(kind,style)){
    base=mix(base,style==10.?vec3(.126,.077,.048):vec3(.06,.072,.069),.86);
    base*=1.-.176*leaseBand(st.x/.154,.031,px.x/.154);
    return base*weather;
  }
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
  // Limit the exposed grains on a freshly whitewashed wall.
  return min(base*weather,vec3(.89));
}
`;
