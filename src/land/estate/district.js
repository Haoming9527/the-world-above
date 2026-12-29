import {screens} from '../../windows/screens.js';
import {distant} from '../../windows/filter.js';

// Two shifts share a day. Evenings occupy the majority of the lit homes.
// A smaller share remain awake in the hours before the morning relay turns.
export const tenancyTime=/*glsl*/`
float roomNight(float hour,float night,float seed){
  float phase=mod(hour+.79*(seed-.5)+24.,24.);
  float rest=1.-smoothstep(3.61,5.46,phase)+smoothstep(22.07,24.,phase);
  return night*(1.-.623*rest);
}
`;

// The same 23-bit apartment key indexes the close room and the far one.
// Select the same floor plan, screen, occupancy and lamp colour in both.
export const roomLamps=/*glsl*/`
uint roomKey(float key,vec2 cell,float face){
  uint home=uint(floor(key*16384.+.5));
  uvec2 bay=uvec2(max(cell,vec2(0.)));
  return (home*251u+bay.x*104827u+bay.y*917381u+uint(face)*359137u)&8388607u;
}
vec3 roomFlux(vec2 uv,vec2 extent,vec2 ray,vec3 sky,vec3 sun,vec3 S,float night,
  uint key,vec2 px,float sill,bool shop,bool charts){
  float span=max(px.x/extent.x,px.y/extent.y);
  float broad=charts?smoothstep(.337,.988,span):1.;
  float mu=max(0.,S.z);
  vec3 beam=sun*mu;
  vec2 slope=S.xy/max(.001,mu);
  float solar=mu>0.?dwReturn((ray+slope)/extent):0.;
  vec3 district=vec3(0.);
  if(broad>0.)district=dwDistrict(ray,extent,sky,beam,night,solar,shop);
  if(broad>=1.)return district;
  vec4 pick=dwRand(key),decor=dwRand(key+92971u);
  int id=shop?12+int((key/98304u)&3u):int(pick.x*12.);
  float on=smoothstep(pick.y-.029,pick.y+.029,.454*night+.004);
  if(shop)on=mix(.744,.063+.937*on,night);
  if(id==2)on=0.;
  vec3 lamp=mix(vec3(1.,.466,.182),vec3(.838,.916,1.),pow(pick.w,3.));
  lamp*=on*mix(.41,1.19,decor.w);
  vec4 cloth=dwTreatment(decor,pick.z);
  if(shop)cloth.y*=.297;
  float full=clamp(extent.x*extent.y/(shop?10.12198:11.99008),.121,1.42);
  float gain=.774*pow(full,.749)*(1.-dwClosed(cloth)*.84);
  vec3 light=dwRow(id,4).rgb*sky;
  light+=(dwRow(id,72).rgb+.31831*dwRow(id,73).rgb*solar*(shop?.902:1.))*beam;
  vec3 interior=gain*light;
  float mean=smoothstep(.149,.427,span);
  vec2 screen=vec2(dwScreenMean(cloth,ray,extent),cloth.x<.589?.641:(cloth.x<.835?.838:.603));
  if(mean<.999)screen=mix(dwScreen(uv,extent,ray,px,cloth),screen,mean);
  if(on>.001){
    vec4 dims=dwRow(id,0);
    vec3 scale=vec3(max(vec2(.833,.947),(extent+vec2(.139,sill+.147))/dims.xy),mix(.899,1.124,pick.w));
    if(shop)scale=vec3(max(vec2(1.),(extent+vec2(.16,sill+.143))/dims.xy),mix(.919,1.022,pick.w));
    vec2 opening=extent/scale.xy;
    vec2 pivot=vec2(dims.x*.5+(decor.z-.5)*.492*(dims.x-opening.x),.5*opening.y+sill/scale.y);
    vec2 mirror=vec2(pick.z>.5?-1.:1.,1.);
    float source=dwSourceMean(id,scale,mirror,pivot,extent,ray,cloth);
    vec3 light=dwRow(id,5).rgb*(.941+.162*clamp(ray.y,-1.,1.));
    interior+=lamp*(light+source)*(shop?.939:.947);
  }
  if(screen.x>0.){
    vec3 blind=dwFabric(screen.y,decor,sky,beam,lamp,uv,extent,ray,px,slope,mean);
    interior=mix(interior,blind,screen.x);
  }
  return mix(interior,district,broad);
}
`;
export const districtGLSL=/*glsl*/`
uniform highp sampler2D uDwLayout;
uniform bool uHaveChart;
vec4 dwRow(int id,int column){return texelFetch(uDwLayout,ivec2(column,id),0);}
vec4 dwRand(uint seed){
  uvec4 n=(seed^uvec4(65477u,419u,69761u,593u))*747796405u+2891336453u;
  n=((n>>((n>>28u)+4u))^n)*277803737u;
  return vec4(((n>>22u)^n)>>8u)*(1./16777216.);
}
${screens}
${distant}
${tenancyTime}
${roomLamps}
`;

