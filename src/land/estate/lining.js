import * as T from 'three';
import {cloudShadowGLSL} from '../../clouds/index.js';
import {shadowGLSL} from '../../light/blocks.js';
import {localSunGLSL} from '../../forest/ground.js';
import {windowGLSL} from '../../windows/index.js';
import {airGLSL} from '../haze.js';
import {reliefShadow} from '../relief.js';
import {finishGLSL,galleryGLSL} from './paint.js';
import {dropGLSL} from './openings.js';
import {coreGLSL} from './cores.js';
import {longViewGLSL} from './longview.js';
import {fitOutGLSL} from './tenants.js';
import {finishes} from './finish.js';
import {tenancyTime} from './district.js';
import {profileVertex} from './joinery.js';
import {neighbourGLSL} from './reflection.js';

export const outdoor=/*glsl*/`
#include <common>
#include <logdepthbuf_pars_fragment>
${airGLSL}
${cloudShadowGLSL}
${shadowGLSL}
${localSunGLSL}
${reliefShadow}
uniform sampler2D uLand;
${finishes}
${fitOutGLSL}
`;
const common=/*glsl*/`
${outdoor}
varying vec3 vP;
varying vec3 vOffset;
flat varying vec4 vAxes;
flat varying vec3 vN;
flat varying vec4 vBase;
flat varying vec4 vMode;
flat varying vec4 vOpening;
flat varying vec4 vBody;
mat3 orientation(){
  return mat3(
    vec3(vAxes.x*vAxes.z,vAxes.y*vAxes.z,-vAxes.w),
    vec3(-vAxes.y,vAxes.x,0.),
    vec3(vAxes.x*vAxes.w,vAxes.y*vAxes.w,vAxes.z)
  );
}
`;

const solid=/*glsl*/`
${common}
uniform sampler2D lStucco;
uniform sampler2D lStuccoN;
uniform sampler2D lStuccoR;
uniform sampler2D lBrick;
uniform sampler2D lBrickN;
uniform sampler2D lBrickR;
uniform sampler2D lStone;
uniform sampler2D lStoneN;
uniform sampler2D lStoneR;
uniform sampler2D lPatina;
uniform sampler2D lPatinaN;
${finishGLSL}
${dropGLSL}
void main(){
  #include <logdepthbuf_fragment>
  mat3 basis=orientation();
  vec3 T=basis[0],U=basis[1],B=basis[2];
  vec3 L=dirLight(vP);
  vec3 V=cameraPosition-vP;
  float dist=length(V);V/=max(.001,dist);
  float sun=solarAccess(estateCoords(vP),U,L)*cloudVisibility(vP,uAperture,uTime);
  vec3 N0=normalize(vN);
  float incidence=dot(N0,L);
  float shadow=incidence>-.16?localSunVisibility(vP,N0):0.;
  int id=int(vMode.x+.5),flags=int(vMode.y+.5);
  int kind=(flags>>5)&31;
  bool top=(flags&1024)!=0,entry=(flags&1)!=0;
  bool slide=kind==0&&(flags&16)!=0;
  float style=float((flags>>1)&15)-(slide?8.:0.),key=vMode.w;
  float age=leaseRand(vec2(key,56.));
  vec2 cut=vOpening.xy;
  vec2 pos=vec2(vOffset.x,vOffset.y-vOpening.z);
  vec2 st=vBase.xy+vOffset.xy;
  vec2 uv=st+vec2(77.*key,93.*key);
  vec2 px=max(fwidth(st),vec2(.0001));
  float height=st.y;
  float floorGap=vOpening.w-vOffset.y;
  float sideGap=vBody.w*.5-abs(pos.x);
  float contour=abs(pos.x)-.5*cut.x;
  vec2 offset=vec2(contour,abs(pos.y-cut.y*.5)-.5*cut.y);
  float reveal=max(offset.x,offset.y);
  bool blocked=(flags&4096)!=0;
  if(blocked)reveal=100.;
  float directness=max(dot(B,N0),0.);
  vec3 Tm=abs(dot(N0,T))>.8?cross(U,N0):T;
  vec3 Um=cross(N0,Tm);
  vec2 mapUV=vec2(dot(Tm,T)*st.x+dot(Tm,B)*vOffset.z,dot(Um,U)*st.y+dot(Um,B)*vOffset.z)+key*17.;
  vec3 base=vBody.rgb,F0=vec3(.038);
  vec3 dye=liningTint(style,key);
  vec3 timber=mix(vec3(.067,.037,.023),vec3(.232,.118,.059),age);
  vec3 metal=mix(vec3(.076,.058,.042),vec3(.233,.174,.108),age);
  vec3 green=mix(vec3(.041,.047,.042),vec3(.161,.117,.077),age);
  vec3 normal=vec3(0.,0.,1.);
  vec3 emission=vec3(.0);
  float ao=1.,rough=.661,metallic=0.;
  float close=1.-smoothstep(53.,95.,dist);
  vec3 limestone=vec3(.566503,.500013,.403541);
  float marks=mottling(uv*vec2(6.7,.838));
  float runs=mottling(uv*vec2(1.17,.321));
  float mottled=mottling(uv*vec2(19.31,1.1));
  float grit=smoothstep(.106,.944,mottled);
  bool foundation=id==11||(id==0&&height<.368);
  if(id==0&&!foundation){
    if(kind==14){
      vec2 a=uv*.25;
      vec3 fired=texture2D(lBrick,a).rgb;
      base=clamp(base*(.31+.69*fired/vec3(.245108,.104833,.05571)),.017,.801);
      normal=texture2D(lBrickN,a).xyz*2.-1.;
      normal.xy*=1.14;
      rough=texture2D(lBrickR,a).g;
    }else if(kind==2||kind==3||kind==17||kind==24){
      vec2 a=uv/2.2;
      float copper=texture2D(lPatina,a).g;
      normal=texture2D(lPatinaN,a).xyz*2.-1.;
      if(kind==3){
        bool horizontal=style==10.;
        vec2 run=horizontal?st.yx:st;
        vec2 dp=horizontal?px.yx:px;
        float rate=horizontal?6.981:5.152;
        float rib=run.x*rate;
        float gap=leaseBand(rib,.042,dp.x*rate);
        float apex=leaseBand(rib-.56,.026,dp.x*rate);
        float cover=1.-smoothstep(.19,.86,rate*dp.x);
        float pitch=6.2831853*rib;
        float fold=sin(pitch)*.517+sin(pitch*2.)*.129;
        float lip=1.-smoothstep(.015,.122,min(abs(sideGap),floorGap));
        float sheet=leaseBand(run.y*.4,.0034,dp.y*.4);
        float shade=leaseRand(floor(run*vec2(1.386,.4))+key*13.);
        float salt=texture2D(lStone,a*.497).g/.5;
        base*=.573+.261*salt+.209*copper/.077;
        base*=1.+.131*(shade-.5)-.249*sheet-.164*gap+.056*apex;
        base*=.941-.081*cover*cos(pitch)-.176*lip;
        float screw=leaseBand(run.x*rate/4.,.014,dp.x*rate*.25)*leaseBand(run.y*.4-.006,.0041,dp.y*.4);
        base*=1.-.713*screw;
        normal.xy*=.234;
        normal.xy+=(horizontal?vec2(.0,-fold):vec2(-fold,.0))*cover;
        rough=.407+.156*grit+.092*gap;
        metallic=.337;
      }else{
        float tile=kind==17?2.68:.821;
        float seam=leaseBand(st.x*tile,.068,px.x*tile);
        base*=kind==2?.216:.81;
        base*=.817+.251*copper/.077-.334*seam;
        float edge=leaseBand(st.x*tile-.083,.036,px.x*tile);
        normal.x+=.425*(seam-edge);
        rough=.418+.135*grit;metallic=.29;
      }
    }else if(kind==0){
      vec2 a=uv/1.8;
      vec3 plaster=texture2D(lStucco,a).rgb;
      base*=.04+.96*plaster/vec3(.660285,.619341,.528954);
      normal=texture2D(lStuccoN,a).xyz*2.-1.;
      rough=texture2D(lStuccoR,a).g;
      normal.xy*=1.37;
    }else{
      vec2 a=uv*.25;
      vec3 ceramic=texture2D(lStone,a).rgb;
      rough=texture2D(lStoneR,a).g;
      base*=.372+.628*ceramic/limestone;
      normal=texture2D(lStoneN,a).xyz*2.-1.;
      float strip=leaseFill(sideGap,.063,px.x);
      float band=leaseBand(vOffset.y/vOpening.w,.028,px.y/vOpening.w);
      float joint=leaseFill(sideGap,.012,px.x);
      base=mix(base,mix(limestone,metal,.17),.879*max(strip,band));
      base*=1.-.51*joint;
      normal.x+=sign(pos.x)*.29*leaseFill(sideGap-.011,.007,px.x);
    }
    // Mineral deposits start at the two drip notches. An open run of
    // plaster dries more rapidly than the splash band by the footway.
    if(kind==0||kind==1||kind==14){
      base=wallSkin(base,st,vec2(vBody.w,vOpening.w),offset,px,kind,style,key);
      float shade=exp(-max(.0,floorGap-.173)*1.972);
      if(top)ao*=1.-.393*shade;
    }
    float below=max(0.,-pos.y);
    float stain=(.21+.79*grit)*exp(-below*1.699)*step(pos.y,0.)*exp(-abs(contour-.051)*8.73);
    float drip=.205*(.31+.69*marks)*exp(-below*.672)*step(pos.y,0.)*step(contour,.045);
    float eave=top?exp(-max(0.,floorGap)*2.46):.0;
    float seam=leaseFill(height-.377,.009,px.y);
    base*=.911+.108*runs+.083*marks-.326*seam-(blocked?.0:.253*stain+drip)-.144*eave;
    ao*=1.-.34*exp(-max(.0,reveal)*10.14)-.163*eave;
    ao*=1.-.12*exp(-max(.0,floorGap)*4.62);
    if(kind==24){
      // Folded drip edge 119 mm out from the panel, 113 mm below the
      // cap. Projecting that ledge onto a cosine-weighted sky dome
      // gives 1/2 (1 - d / sqrt(d^2 + l^2)) for an unbounded strip.
      float d=max(.0,floorGap-.113);
      float shelter=1.-d*inversesqrt(d*d+.119*.119);
      float lower=max(0.,vOffset.y-.227);
      float foot=exp(-13.86*lower);
      float damp=.222*marks+.288*runs+.49*grit;
      float tarnish=foot*(.216+.677*damp);
      float bleed=.378*damp*exp(-d*3.873);
      base*=1.-.192*tarnish-.166*bleed;
      base=mix(base,vec3(.088,.118,.083),.074*tarnish);
      rough=clamp(rough+.213*bleed-.121*tarnish,.294,.783);
      ao*=1.-.452*shelter-.229*foot;
    }
    if(kind==0&&style<4.5&&!entry&&!blocked){
      float reach=.922;
      if(slide){
        vec2 centre=leafCentres(uint(round(vMode.z*16384.)));
        reach=.245+abs(pos.x<.0?centre.x:centre.y);
      }
      vec2 q=vec2(abs(pos.x)-reach*cut.x,offset.y);
      ao*=1.-.367*exp(-max(.0,max(q.x,q.y))*18.57);
    }
  }else if(foundation||id==1||id==5||id==6||id==13){
    vec2 a=mapUV*.25;
    vec3 grain=texture2D(lStone,a).rgb;
    rough=texture2D(lStoneR,a).g;
    normal=texture2D(lStoneN,a).xyz*2.-1.;
    if(foundation){
      float paver=leaseBand((st.x+mod(floor(st.y/.326),2.)*.481)/.974,.005,px.x/.974);
      float course=leaseBand((.368-height)/.326,.012,px.y/.326);
      float chip=leaseRand(floor(st/vec2(.974,.326)));
      base=(grain*.84+.16*limestone)*mix(vec3(.42,.49,.516),vec3(.714,.713,.698),age);
      base*=.779+.147*chip+.106*marks-.46*max(paver,course);
      float wash=exp(-max(0.,height-.102)*7.);
      base*=1.-wash*(.151+.226*grit);
    }else{
      base=grain*(.652+.292*age);
      if(id==1){
        float gap=clamp((vOffset.z-.026)*7.81,.0,1.);
        ao*=.186+.69*gap;
        base=mix(base,vBody.rgb,.397);
      }else{
        float bed=leaseBand(st.x/1.193,.004,px.x/1.193);
        float down=max(0.,-dot(N0,U));
        ao*=.98-.324*down-.14*exp(-max(0.,vOffset.z-.154)*28.);
        base*=.944+.11*runs-.147*bed-.126*marks;
        if(id==13)base*=.627+.111*grit;
      }
    }
  }else if(id==2||id==4||id==8||id==16){
    bool painted=id==16||(id==8&&!entry);
    bool brass=kind==2||kind==16||kind==17||kind==3;
    if(painted){
      base=dye;
      float gap=leaseBand(pos.y*17.,.074,px.y*17.);
      float rib=leaseBand((pos.y-.009)*17.,.108,px.y*17.);
      if(id==16){base*=1.-.646*gap+.112*rib;normal.y+=.721*gap-.465*rib;}
      float fade=exp(-min(max(.0,pos.y),max(.0,cut.y-pos.y))*5.7);
      base+=.037*fade*grit;
      rough=.566;
    }else if(brass){
      base=metal*.619;rough=.331;metallic=.531;
    }else{
      base=entry?mix(timber,dye,.373):kind==0&&style<4.?mix(limestone,timber,.32):mix(green,timber,.318);
      rough=.423;
      float panel=leaseBand(pos.x/.146,.013,px.x/.146);
      if(id==8)base*=1.-.46*panel;
    }
    float grain=mottling(uv*vec2(134.,2.63));
    base*=.864+.137*grit+.271*(grain-.5)*(1.-smoothstep(.002,.018,px.x));
    ao*=painted?.855:.646;
  }else if(id==17){
    float dye=fract(vMode.w*71.379);
    float depth=cut.y-pos.y;
    float lengthwise=vBase.z*cut.y-depth;
    float rim=exp(-max(.0,cut.x*.5-abs(pos.x)-.038)*52.);
    float stitch=leaseFill(lengthwise-.029,.0021,px.y);
    float tail=1.-smoothstep(.027,.038,lengthwise);
    float wet=exp(-max(.0,lengthwise)*13.397);
    base=sunCloth(dye)*clothWeave(pos,px,dye);
    base*=.936+.098*grit-.179*tail-.216*wet-.471*stitch;
    ao*=.952-.317*rim-.461*exp(-max(.0,depth-.026)*8.141);
    normal.x+=.073*cos(pos.x*8.36+pos.y*.34+dye*22.);
    rough=.804;
    emission=base*uNight*.009;
  }else if(id==18){
    base=mix(vec3(.096,.084,.071),vec3(.478,.428,.342),age);
    base*=.936+.094*grit-.371*exp(-max(.0,cut.y-pos.y)*31.);
    rough=.411;metallic=.369;
  }else if(id==3){
    base=vec3(.013,.014,.013);rough=.383;ao=.79;
  }else if(id==15){
    base=vec3(.838,.733,.584);emission=vec3(8.6,4.86,2.65)*(.051+.949*uNight);
  }else{
    vec2 a=mapUV/2.2;
    vec3 oxidised=texture2D(lPatina,a).rgb;
    normal=texture2D(lPatinaN,a).xyz*2.-1.;
    float bronze=id==12||id==9?1.:.0;
    base=mix(green,metal*1.452,bronze);
    base*=.684+.316*oxidised.g/.076845;
    rough=.331+.133*grit-.113*bronze;
    metallic=.337+.425*bronze;
    normal.xy*=.414;
  }
  rough=clamp(rough,.182,.871);
  vec3 N=normalize(N0*max(.24,normal.z)+close*(Tm*normal.x+Um*normal.y));
  float nl=max(.0,dot(N,L)),nv=max(.002,dot(N,V));
  float ns=max(.0,dot(U,L));
  float horizon=float(flags>>14)/255.;
  if(behindGallery(kind,style))horizon=mix(1.,horizon,gallerySky(style,floorGap,px.y));
  float sky=(.463+.386*dot(U,N))*(1.-horizon*.81);
  float ground=.369-.248*dot(U,N);
  float fade=exp(-max(0.,height-.05)*1.815);
  ao*=1.-.463*fade;
  vec3 ambient=uSkylight*sky;
  ambient+=uFlux*ground*(.036*ns*sun)*(1.-horizon*.742);
  ambient+=vec3(.143,.103,.071)*ground*uSkylight;
  // Under a hood, both the timber and the threshold face the warm
  // low-voltage tube. Its apron contribution is sampled on the terrain.
  if((flags&2048)!=0){
    float tube=min(.882*vOpening.w,kind==16?3.49:kind==3?3.79:2.428)+.17;
    vec3 path=vec3(-st.x,tube-st.y,.35-vOffset.z);
    float r=max(.001,length(path));
    float down=max(0.,path.y/r);
    float beam=down*(max(0.,dot(N,basis*path)/r)+.063);
    float shield=1.-smoothstep(1.27,2.08,abs(st.x)/(path.y+.58*step(.0,path.y)+.001));
    ambient+=vec3(.76,.419,.193)*uNight*shield*beam/(.283+r*r);
  }
  vec3 diff=base*(1.-metallic);
  F0=mix(F0,base,metallic);
  vec3 col=diff*(ambient*ao+uFlux*nl*sun*shadow/hPi)+emission;
  if(incidence>0.)col+=uFlux*sun*shadow*estimateSpecular(nl,nv,N,V,L,rough,F0);
  if(metallic>.0||rough<.55){
    vec3 R=reflect(-V,N);
    vec3 env=surveyReflection(vP,R,rough);
    vec3 f=F0+(max(vec3(1.-rough),F0)-F0)*fifth(1.-nv);
    col+=ao*mix(env,ambient,.29+rough*.67)*f*(1.-.66*rough);
  }
  gl_FragColor=vec4(lightThroughAir(max(vec3(0.),col),vP),1.);
}
`;

const glazing=/*glsl*/`
${common}
${windowGLSL}
${galleryGLSL}
${tenancyTime}
${neighbourGLSL}
${coreGLSL}
${longViewGLSL}
void main(){
  #include <logdepthbuf_fragment>
  mat3 basis=orientation();
  vec3 N=normalize(vN),U=basis[1],L=dirLight(vP);
  vec3 eye=cameraPosition-vP;
  float dist=length(eye);
  vec3 V=eye/max(.0001,dist);
  vec3 inside=transpose(basis)*eye;
  vec3 S=transpose(basis)*L;
  vec2 metres=vOpening.xy;
  vec2 aperture=vec2(.5+vOffset.x/metres.x,(vOffset.y-vOpening.z)/metres.y);
  vec2 pixel=max(vec2(.0001),fwidth(vOffset.xy));
  float seed=vMode.z;
  int flags=int(vMode.y+.5),kind=(flags>>5)&31;
  bool shop=(flags&8192)!=0;
  float available=solarAccess(estateCoords(vP),U,L)*cloudVisibility(vP,uAperture,uTime);
  float beam=available;
  if(S.z>0.)beam*=localSunVisibility(vP,N);
  float horizon=float(flags>>14)/255.;
  float style=float((flags>>1)&15);
  if(behindGallery(kind,style))horizon=mix(1.,horizon,gallerySky(style,vOpening.w-vOffset.y,pixel.y));
  vec3 behind=behindWindow(aperture,metres,inside,uSkylight*(1.-.71*horizon),uFlux*beam,S,roomNight(uHour,uNight,vMode.w),seed,pixel,
    vec2(vOpening.z,shop?2.+mod(floor(seed/6.),4.):0.));
  bool works=kind==3&&(flags&1)==0;
  vec2 panel=vec2(fract(aperture.x*(works?4.:2.)),aperture.y);
  if(works){
    // The assembly hall uses rolled safety glass. A perforated service
    // screen and the roof truss uprights sit behind the diffuser.
    vec2 ray=inside.xy/max(inside.z,.316);
    vec2 screen=vOffset.xy-ray*.741;
    float beams=leaseBand(screen.x/.914,.044,pixel.x/.914);
    float plate=leaseBand(screen.y*.565,.039,pixel.y*.565);
    float shadow=.911-.386*beams-.213*plate;
    float glow=smoothstep(.129,.675,leaseRand(vec2(vMode.w,9.)));
    vec3 fill=(vec3(.071,.102,.091)*uSkylight+
      vec3(.033,.051,.046)*uFlux*max(.0,S.z)*beam)*shadow;
    fill+=vec3(.193,.185,.126)*glow*uNight*shadow;
    behind=mix(fill,behind,.136);
  }
  vec2 st=vOffset.xy+vec2(21.,44.)*vMode.w;
  float down=1.-smoothstep(.022,.119,max(pixel.x,pixel.y));
  float rain=mottling(st*vec2(11.7,1.636));
  float salt=mottling(st*vec2(84.1,6.632));
  vec2 edge=min(panel,1.-panel)*metres*vec2(.5,1.);
  float seam=min(edge.x,edge.y)-.037;
  float deposit=exp(-max(0.,seam)*36.)*(.76+.23*salt);
  float dust=.728*rain+.261*salt;
  float rough=.106+.129*deposit+.034*dust+(works?.131:.0);
  vec2 bend=(panel-.5)*(1.-abs(panel-.5));
  vec3 warped=normalize(N+basis*vec3(.021*bend+vec2(.002*rain,.0021*salt)*down,0.));
  if(works){
    float drawn=sin(vOffset.x*397.67)*.017*(1.-smoothstep(.004,.019,pixel.x));
    warped=normalize(warped+basis[0]*drawn);
  }
  vec2 wing=vec2(vBase.x,heightAt(vP)-vOffset.y);
  vec4 film=pressurePlate(wing,vMode.w,seed,kind,.0,vBase.w);
  vec3 filmNormal=batchFilm(warped,basis[0],U,film.a,seed,.0);
  warped=kind==2||kind==15?normalize(mix(warped,filmNormal,.319)):filmNormal;
  int address=int(max(.0,-vBase.z)+.5);
  vec4 plan=fitOut(float(address&255),float(address>>14),float((address>>8)&63),vMode.w,kind);
  if(plan.x>.5){
    vec3 panel=servicePanel((aperture.y-.5)*metres.y,pixel.y,plan,uFlux*beam*max(.0,dot(N,L)));
    gl_FragColor=vec4(lightThroughAir(panel,vP),1.);
    return;
  }
  if(kind==2||kind==15||kind==17||kind==20){
    if(plan.x>=.0)behind+=lampRow(plan,metres.y,(aperture.y-.5)*metres.y,pixel.y,inside.y/max(.046,inside.z));
    float clothY=(aperture.y-.5)*metres.y-.076*inside.y/max(.046,inside.z);
    behind=solarVeil(behind,wing,metres.y,vMode.w,1.,uFlux*beam*max(0.,S.z),vec2(clothY,pixel.y),plan);
  }
  vec3 ray=reflect(-V,warped);
  vec3 reflected=(kind==2||kind==15||kind==20)?terrainReflection(vP,ray,rough):surveyReflection(vP,ray,rough);
  int court=(kind==2||kind==15||kind==20)?courtOf(int(vBase.w)):0;
  float closest;
  reflected=reflectQuarter(vP,ray,reflected,uFlux*available,81920+3*int(vBase.w),rough,court>0,closest);
  if(court>0)reflected=courtReflection(vP,ray,reflected,court,closest,dist);
  if(behindGallery(kind,style)){
    float slope=dot(ray,U)/max(.031,dot(ray,N));
    reflected=galleryReturn(reflected,uSkylight,style,vOffset.y,slope,vOpening.w,pixel.y);
  }
  float nv=clamp(dot(warped,V),.001,1.);
  float nl=max(.0,dot(warped,L));
  vec3 tint=liteTransmission(kind,film.rgb);
  vec3 cover=film.rgb+(.936-film.rgb)*fifth(1.-nv);
  vec3 col=mix(tint*behind,reflected,cover);
  col+=vec3(.234,.207,.164)*(.014+.034*dust+.24*deposit)*uSkylight;
  if(nl>0.)col+=uFlux*beam*estimateSpecular(nl,nv,warped,V,L,rough,vec3(.052));
  gl_FragColor=vec4(lightThroughAir(max(vec3(0.),col),vP),1.);
}
`;

export function linings(uniforms,depot,windows){
  const surface={};
  for(const [mat,name] of [['stucco','Stucco'],['brick','Brick'],['limestone','Stone'],['corten','Patina']]){
    for(const channel of mat==='corten'?['c','n']:['c','n','r']){
      const suffix=channel==='c'?'':channel.toUpperCase();
      surface['l'+name+suffix]={value:depot.field.texture(mat,channel)};
    }
  }
  const paint=new T.ShaderMaterial({
    name:'Lease · linings',uniforms:{...uniforms,...surface},
    vertexShader:profileVertex,fragmentShader:solid,shadowSide:T.FrontSide
  });
  const glass=new T.ShaderMaterial({
    name:'Lease · glazing',uniforms:{...uniforms,...windows},
    vertexShader:profileVertex,fragmentShader:glazing,shadowSide:T.FrontSide
  });
  return {paint,glass};
}

