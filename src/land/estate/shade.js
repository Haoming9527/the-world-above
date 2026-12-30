import * as T from 'three';
import {HOME,SUN_RADIUS} from '../../base/space.js';
import {airGLSL} from '../haze.js';
import {cloudShadowGLSL} from '../../clouds/index.js';
import {shadowGLSL} from '../../light/blocks.js';
import {localSunGLSL} from '../../forest/ground.js';
import {reliefShadow} from '../relief.js';
import {structureVertex} from './blocks.js';
import {atticLights} from './wharf/glazing.js';
import {apertureGLSL} from './folds.js';
import {openingGLSL,dropGLSL} from './openings.js';
import {roofFinish} from './pottery.js';
import {districtGLSL} from './district.js';
import {finishGLSL} from './paint.js';
import {coreGLSL} from './cores.js';
import {longViewGLSL} from './longview.js';
import {suites} from './suites.js';
import {fitOutGLSL} from './tenants.js';
import {finishes} from './finish.js';
import {neighbourGLSL,mirrorGLSL} from './reflection.js';

// The packed weights at the corners of each removable plate describe
// how much irradiance can arrive from the two opposing gallery walls.
// The remaining lower hemisphere sees the plinth and district below.
const ceiling=/*glsl*/`
#if TRIM
// Cosine-weighted view from the underside of a gallery to the district
// through its open front. Integrate g*y/(pi*r^4) over the rectangle
// between the rail and soffit, split at the projected sample position.
float soffitForm(vec2 ends,float g,float h){
  float k=length(vec2(g,h));
  vec2 view=atan(ends/g)-g/k*atan(ends/k);
  return .5*(view.x+view.y)/hPi;
}
vec3 linkPlate(vec2 uv,vec2 px,vec3 N,vec3 U,vec3 V,vec3 L,float daylight,float incident){
  vec2 size=vInfo.yw;
  vec2 address=clamp(uv/size+.5,.0,1.);
  vec4 north=floor(vGrid*.000244140625);
  vec4 south=vGrid-4096.*north;
  vec4 filter4=vec4(1.-address.x,address.x,1.-address.x,address.x)*
               vec4(1.-address.y,1.-address.y,address.y,address.y);
  float S=dot(south,filter4)/8190.,D=dot(north,filter4)/8190.;
  float ground=max(.0,1.-S-D);
  float ca=vInfo2.z,sa=vInfo2.w;
  vec3 T=vec3(U.y,-U.x,0.);
  vec3 A=vec3(ca*T.xy,-sa),B=vec3(sa*T.xy,ca);
  float longitudinal=dot(B,L);
  float incidentWall=max(.0,longitudinal)*S+max(.0,-longitudinal)*D;
  vec3 lawn=textureLod(uLand,estateCoords(vP),2.256).rgb;
  vec3 yard=mix(vec3(.217,.209,.172),lawn,.33);
  vec3 source=uFlux*daylight/hPi;
  vec3 groundLight=yard*(uSkylight*.794+source*max(.0,dot(U,L))*(.241+.407*ground));
  vec3 walls=vec3(.25,.235,.206)*(uSkylight*(.513+.204*ground)*(S+D)+
             source*incidentWall*(.108+.526*ground));
  vec3 returnLight=groundLight*ground+walls;
  // The upper edge can see the lit wall above the joint as well.
  float facing=smoothstep(.1,.99,1.-abs(dot(U,N)));
  returnLight+=facing*(uSkylight*.226+uFlux*incident/hPi);
  vec2 edge=size*.5-abs(uv);
  float d=min(edge.x,edge.y);
  float style=vInfo2.y;
  vec3 base=vTint.rgb;
  vec3 lamp=vec3(1.,.629,.343);
  float access=1.-smoothstep(.134,.947,max(px.x,px.y));
  float density=.941;
  float rough=.417;
  float glow=.0;
  if(style>2.5){
    float lip=leaseFill(uv.x,.027,px.x);
    float lens=style>3.5?abs(dot(N,A)):lip*smoothstep(.66,.96,-dot(N,U));
    glow=(style>3.5?.218:.34)*lens;
    base*=.47+.25*lens;
  }else if(style>1.5){
    // Projected irradiance from a narrow diffusing strip set in
    // the inside of the beam. Cut off at the ends of the lens.
    if(style>2.05){
      float gap=size.x*.5+uv.x*(style<2.15?1.:-1.)+.018;
      float rise=.054;
      float radius=sqrt(gap*gap+rise*rise);
      float falloff=gap*rise*.051/(2.*radius*radius*radius);
      glow+=.218*smoothstep(.056,.239,edge.y)*falloff*base.g;
    }
    float toe=exp(-max(.0,edge.y)*16.01);
    float gasket=exp(-max(.0,d)*118.);
    float rim=exp(-max(.0,edge.x)*26.6);
    float roll=mottling(uv*vec2(1.914,38.174)+vP.y*25.13);
    float plate=textureLod(uOxide,uv*.397,clamp(log2(max(px.x,px.y)*447.),0.,8.)).g/.077;
    float damp=clamp(.337*plate+.671*roll,.0,1.);
    float rivet=length(edge-vec2(.073,.069));
    float p=.57*max(px.x,px.y);
    float head=1.-smoothstep(.014-p,.014+p,rivet);
    float crush=exp(-max(.0,rivet-.015)*71.3);
    base*=.89+.136*plate-.24*gasket-.129*toe*damp-.086*rim*damp;
    base*=1.-.49*crush+.321*head;
    density=.983-access*(.412*toe+.137*rim+.283*gasket);
    rough=.362+.094*roll+.088*toe;
    float warp=.035*(roll-.5)+.011*cos(uv.x*9.)*cos(uv.y*3.);
    N=normalize(N+access*(A*warp+B*warp*.63));
  }else{
    vec2 p=vec2(uv.x+uv.y,vLocal.y);
    float wear=mottling(p*vec2(1.31,65.71));
    float joint=leaseBand(uv.y*.333,.0029,px.y*.333);
    base*=.835+.23*wear-.344*joint;
    rough=.491;
    density=.91;
  }
  vec3 bounce=surveyReflection(vP,reflect(-V,N),rough);
  float f=.041+.362*fifth(1.-max(.0,dot(N,V)));
  vec3 reflected=mix(returnLight,bounce,.367+ground*.42);
  vec3 col=(base*returnLight+reflected*f)*max(.21,density);
  col+=lamp*uNight*(glow+.00053*max(.0,density));
  return col;
}
#endif
`;

const facade=/* glsl */`
// Rectilinear fittings and the walls they cover use separate packets.
// The rounded stock carries both. The two pitched profiles have just
// their own roof, residential or workshop wall and roof light.
#define SHAPE_TRIM (TRIM || PROFILE > 0)
#define SHAPE_WALL (!TRIM)
#include <common>
#include <logdepthbuf_pars_fragment>
${airGLSL}
${cloudShadowGLSL}
${shadowGLSL}
${localSunGLSL}
${reliefShadow}
varying vec3 vP;
varying vec3 vN;
varying vec3 vLocal;
varying vec2 vSide;
flat varying vec4 vTint;
flat varying vec4 vInfo;
flat varying vec4 vGrid;
flat varying vec4 vInfo2;
uniform sampler2D uLand;
#if PROFILE < 0
  flat varying vec4 vEave;
#endif
uniform sampler2D uGrit;
uniform sampler2D uGritN;
uniform sampler2D uOxide;
${finishes}
${fitOutGLSL}
#if PROFILE >= 0 && SHAPE_WALL
${suites}
#endif
${longViewGLSL}
${neighbourGLSL}
${coreGLSL}
${mirrorGLSL}
${finishGLSL}
#if PROFILE < 0
${roofFinish}
${atticLights}
#endif
${openingGLSL}
${apertureGLSL}
${dropGLSL}
${districtGLSL}
${ceiling}

void main(){
  #include <logdepthbuf_fragment>
  vec3 N=normalize(vN);
  vec3 V=cameraPosition-vP;
  float dist=length(V);
  V/=max(.0001,dist);
  vec3 U=groundUp(vP);
  vec3 L=dirLight(vP);
  vec3 T=cross(U,N);
  float nl=max(.0,dot(N,L)),nv=max(.001,dot(N,V));
  float fwd=dot(T,V),elev=dot(V,U);
  vec3 dims=vInfo.yzw;
  int kind=int(vInfo.x+.5);
  float key=vTint.a;
  float plane=vInfo2.x,style=vInfo2.y;
  vec2 st=vSide;
  vec2 dxPixel=dFdx(st),dyPixel=dFdy(st);
  vec2 square=max(sqrt(dxPixel*dxPixel+dyPixel*dyPixel),vec2(.0002));
  vec2 px=max(fwidth(st),vec2(.0002));
  vec2 roofUV=vLocal.xz,rpx=max(vec2(.001),fwidth(roofUV));
  vec3 base=vTint.rgb;
  float glass=0.,rough=.716;
  float plateNV=nv,sunWindow=1.;

  float alpha=leaseRand(vec2(key,56.));
  float occ=1.,direct=1.,cutSky=.0;
  vec3 emissive=vec3(.0),through=vec3(0.);
  vec3 eyeRay=reflect(-V,N);
  float height=vLocal.y,roof=dims.y;
  vec3 film=vec3(.069);
  float broad=1.-smoothstep(180.,569.,dist);
  float daylight=solarAccess(estateCoords(vP),U,L)*cloudVisibility(vP,uAperture,uTime);
  if(daylight>.0&&nl>.0)daylight*=plane>.5?localSunVisibility(vP,N):shadowVisibility(vP,N);
  float incident=daylight*nl;

  #if TRIM
  if(kind==28){
    vec3 underneath=linkPlate(roofUV,rpx,N,U,V,L,daylight,incident);
    gl_FragColor=vec4(lightThroughAir(max(vec3(.0),underneath),vP),1.);
    return;
  }
  #endif
  if(plane>1.5){
    base=mix(vec3(.057,.041,.029),vec3(.175,.151,.107),alpha);
  }else if(plane<-.5){
    // Other horizontal returns receive a soft bounce from the
    // district below, filtered by the surrounding occupied volumes.
    occ=.714;
    #if TRIM
    if(kind==5&&style>=40.&&style<48.){
      bool turn=mod(style,2.)>.5;
      float signOut=mod(style,4.)<2.?1.:-1.;
      vec2 coord=turn?roofUV.yx:roofUV;
      vec2 size=turn?dims.zx:dims.xz;
      vec2 dp=turn?rpx.yx:rpx;
      float back=.5*size.y+coord.y*signOut;
      float g=max(.041,size.y-back-(style<44.?.145:.212));
      vec2 ends=max(vec2(.0),.5*size.x+vec2(coord.x,-coord.x)-.138);
      float outside=soffitForm(ends,g,style<44.?1.848:1.76);
      float joint=leaseBand(coord.x/.747,.007,dp.x/.747);
      float grain=texture2D(uGrit,roofUV*.623+key*53.).g;
      float seam=leaseFill(g-.153,.013,dp.y);
      base*=.834+.232*grain-.421*joint-.376*seam;
      occ=.236+.947*outside;
    }
    #endif
  }else if(plane>.5){
    vec2 margin=.5*dims.xz-abs(roofUV);
    float border=min(margin.x,margin.y),blur=max(.001,max(rpx.x,rpx.y));
    float finish=leaseRand(vec2(key,19.));
    #if SHAPE_WALL
    if(kind<=3||kind==14||kind==15||kind==16||kind==17||kind==25){
      #if PROFILE < 0
        finish=vInfo2.w;
        bool shoulder=mod(vInfo2.z,2.)>.5;
        vec3 X=normalize(vEave.xyz);
        float direction=(vInfo2.z==1.||vInfo2.z==2.)?-1.:1.;
        vec3 A=direction*(shoulder?normalize(cross(X,U)):X);
        vec3 B=normalize(cross(N,A));
        float drop=min(.364*dims.x,.534*dims.z);
        float extent=shoulder?.263+drop:.5*dims.z+.296;
        float slope=vEave.w*(1.+.592/dims.z)/extent;
        float stretch=sqrt(1.+slope*slope);
        vec2 board=shoulder?roofUV.yx:roofUV;
        float halfRun=shoulder?.5*dims.x+.263:.5*dims.z+.296;
        vec2 uv=vec2(direction*board.x,(halfRun-abs(board.y))*stretch);
        vec2 dx=dFdx(uv),dy=dFdy(uv);
        vec3 fine=vec3(0.,0.,1.);
        #if PROFILE == -1
        if(kind==25&&finish==6.){
          roofGarden(uv,abs(dx)+abs(dy),dims.x+.526,stretch*extent,key,base,rough,glass,film);
        }else
        #endif
        {
          vec2 pitch=panSize(finish,stretch*extent);
          panFinish(uv,dx,dy,pitch,finish,key,vec3(0.,0.,1.),.0,base,fine,rough,occ);
        }
        N=normalize(A*fine.x+B*fine.y+N*fine.z);
        incident=daylight*max(.0,dot(N,L));
        nl=max(.0,dot(N,L));nv=max(.001,dot(N,V));
        eyeRay=reflect(-V,N);
        if(!shoulder){
          float ridge=leaseFill(board.y,.087,rpx.y);
          #if PROFILE == -2
            ridge*=leaseFill(board.x,dims.x*.5-drop,rpx.x);
          #endif
          base*=1.+.314*ridge;
        }
      #else
        base=mix(vec3(.087,.088,.078),vec3(.323,.308,.284),finish);
        if(finish<.28)base=vec3(.088,.125,.051)*(.57+.94*mottling(roofUV*.55));
        base*=.925+.075*leaseRand(floor(roofUV/vec2(3.,1.4)));
        if(kind==3){
          vec2 uv=roofUV+key*vec2(67.,83.);
          float metal=texture2D(uOxide,uv*.326).g/.077;
          float grit=texture2D(uGrit,uv*.183).g/.5;
          float streaks=mottling(uv*vec2(.204,1.07));
          float rib=leaseBand(roofUV.y*1.537,.022,rpx.y*1.537);
          float hem=leaseBand(roofUV.y*1.537+.023,.013,rpx.y*1.537);
          float joint=leaseBand(roofUV.x/7.188,.0038,rpx.x/7.188);
          base=mix(base,vec3(.167,.163,.151),.413);
          base*=.486+.271*grit+.168*metal+.154*streaks-.347*rib+.176*hem-.217*joint;
          rough=.537+.126*streaks-.063*hem;
        }else if(finish>.53&&min(dims.x,dims.z)>8.){
          vec2 pv=(roofUV+.5*dims.xz)*vec2(.298,.185);
          vec2 dp=rpx*vec2(.298,.185);
          float bank=leaseBand(pv.x,.37,dp.x)*leaseBand(pv.y,.31,dp.y)*smoothstep(.149,1.464,border);
          base=mix(base,vec3(.024,.039,.051),bank);
          base+=bank*.018*max(leaseBand(pv.x*3.,.043,dp.x*3.),leaseBand(pv.y*4.,.049,dp.y*4.));
          glass=.37*bank;
        }
        float kerb=leaseFill(border,.186,blur);
        base=mix(base,vec3(.265,.237,.201)*(.831+.318*alpha),kerb);
        occ=.68+.32*smoothstep(.0,.72,border);
      #endif
    }
    #endif
    #if SHAPE_TRIM
    if(kind==23||kind==19||kind==13||kind==8||kind==5){
      float programme=vInfo2.w;
      vec2 metre=roofUV+key*vec2(37.1,89.6);
      vec2 dp=max(vec2(.0002),rpx);
      float pigment=texture2D(uGrit,metre*.318).g/.5;
      float oxide=texture2D(uOxide,metre*.587).g/.077;
      float trail=mottling(metre*vec2(.94,3.457));
      float influence=1.-smoothstep(61.,214.,dist);
      if(programme==12.){
        // The upper storey contributes a smooth horizon term on its own
        // terrace. This remains aligned with its offset through orbit.
        vec2 delta=abs(roofUV-vGrid.zw)-.5*vGrid.xy-.157;
        float clearance=length(max(delta,vec2(.0)));
        float rail=max(.0,border-.129);
        occ=.86-.52*exp(-clearance*2.42)-.287*exp(-rail*4.143);
        vec2 paving=(roofUV+dims.xz*.5)/vec2(.614,.418);
        vec2 pixel=dp/vec2(.614,.418);
        paving.x+=.5*mod(floor(paving.y),2.);
        float joint=max(leaseBand(paving.x,.0047,pixel.x),leaseBand(paving.y,.006,pixel.y));
        float gap=leaseRand(floor(paving)+key*16.);
        base*=.916+.172*(gap-.5)+.087*(trail-.5);
        base*=.251+.749*pigment;
        base*=1.-.612*joint-.167*exp(-rail*5.26);
        rough=.796;
        if(style>=1.&&influence>.0){
          // The planter widths come from the same punched stock as their
          // real sides. Residue spreads into porous grout at the scuppers.
          float space=dims.x-2.151;
          float n=clamp(floor(space/4.328+.5),1.,4.);
          float pitch=space/n;
          float m=clamp(floor(roofUV.x/pitch+.5*n),0.,n-1.);
          float panel=mod(floor(style/exp2(6.*m)),64.);
          if(panel>0.){
            float W=pitch*(.661+.00527*panel);
            float x=abs(roofUV.x-(m+.5-.5*n)*pitch);
            float y=-roofUV.y*sign(vGrid.w)-.5*dims.z+.703;
            vec2 edge=vec2(x-.5*W-.013,abs(y)-.3335);
            float d=length(max(edge,vec2(.0)));
            float shadow=exp(-5.175*d),contact=exp(-34.16*d);
            float leak=exp(-length(vec2(x-.393*W,y+.393)*vec2(8.7,5.3)));
            float dirt=clamp(.523*trail+.288*oxide+.294*pigment,.0,1.);
            float wash=max(.86*leak,(.371*shadow+.062*contact)*(1.+.63*joint));
            base*=1.-influence*(dirt*wash*.748+.341*contact);
            base+=influence*vec3(.016,.014,.007)*leak;
            occ*=1.-influence*(.293*shadow+.293*contact);
            rough-=.281*influence*wash;
          }
        }
      }else if(programme==14.){
        vec2 boundary=abs(roofUV-vGrid.zw)-.5*vGrid.xy;
        float curb=max(.0,border-.124);
        float gap=length(max(boundary,vec2(.0)));
        float corner=exp(-gap*2.14);
        float seal=exp(-curb*4.323);
        float damp=max(0.,trail-.193)*max(seal,corner);
        occ=.892-.572*corner-.311*seal;
        vec2 lap=metre/vec2(1.165,3.972);
        float tuck=leaseBand(lap.y,.00243,dp.y/3.972);
        float rib=leaseBand(lap.x,.012,dp.x/1.165);
        float seam=leaseBand(lap.x-.013,.008,dp.x/1.165);
        float weather=.492+.11*oxide+.092*pigment+.19*trail-.18*damp;
        base=mix(base,vec3(.14,.158,.154),.511)*weather;
        base*=1.-.279*rib+.126*seam-.127*tuck;
        base*=.92+.117*leaseRand(floor(lap));
        rough=.686-.293*damp;
      }else if(programme==13.){
        vec2 uv=metre/vec2(1.048,2.491);
        float overlap=leaseBand(uv.x,.014,dp.x/1.048);
        float flashing=1.-smoothstep(.03,.173,border);
        float edge=1.-smoothstep(.075,.58,border);
        float wet=max(.0,trail-.467)*edge;
        base*=.456+.109*pigment+.08*oxide-.197*overlap-.39*wet;
        base*=.949+.086*leaseRand(floor(uv));
        base=mix(base,vec3(.079,.087,.083),flashing);
        rough=.725-.379*wet;
        occ=.74+.211*(1.-edge);
        if(style>=1.&&influence>.0){
          float side=mod(style-1.,4.);
          float count=floor((style-1.)*.25);
          vec2 p=roofUV-vGrid.zw;
          float axis=side>=2.?-1.:1.;
          if(mod(side,2.)>.5)p=p.yx;
          p.y*=axis;
          float len=.648*count;
          vec2 border=abs(roofUV-vGrid.zw)-.5*vGrid.xy-.076;
          float d=length(max(border,vec2(.0)));
          if(count>.5){
            float vent=length(max(abs(p-vec2(.0,1.684+len))-vec2(.556,.388),vec2(.0)));
            d=min(d,vent);
            float pad=length(max(abs(p-vec2(.0,1.037+len*.5))-vec2(.377,len*.5),vec2(.0)));
            occ*=1.-.254*influence*exp(-pad*73.34);
            base*=1.-.173*influence*exp(-pad*10.37)*trail;
          }
          float toe=exp(-d*29.86),horizon=exp(-d*3.905);
          float leak=(.191+.73*trail+.121*pigment)*horizon;
          float seam=leaseBand(uv.x+.018,.013,dp.x/1.048);
          float ripple=leaseBand(uv.y,.005,dp.y/2.491);
          base*=1.+influence*(.061*seam-.151*ripple+.224*(oxide-1.)+.144*(pigment-1.)-.254*leak-.352*toe);
          occ*=1.-influence*(.284*horizon+.423*toe);
          rough=clamp(rough-.247*influence*leak,.312,.836);
        }
      #if PROFILE == 3
      }else if(programme==17.){
        // The folded head of each malt bin drains radially from a dark
        // flange. Bands at the perimeter follow the return on the shell.
        float r=length(roofUV),blur=length(dp);
        float angle=atan(roofUV.y,roofUV.x+.0001)*1.9098593;
        float seam=leaseBand(angle,.011,1.91*blur/max(.52,r));
        float lip=leaseFill(r-2.401,.019,blur);
        float dark=exp(-max(.0,r-.891)*8.162);
        float leak=mottling(vec2(49.3*angle,r*.694));
        base*=.692+.161*oxide+.139*pigment+.134*leak-.216*seam-.226*lip-.234*dark;
        occ=.897-.408*dark;
        rough=.372+.186*trail;
      #endif
      }else if(programme==16.){
        // The soil is recessed behind the rolled rim. Ground bark and
        // pale fines sit over the damp capillary band at the perimeter.
        float husk=texture2D(uGrit,metre*2.694).g/.5;
        float bark=texture2D(uOxide,metre*5.691).g/.077;
        float dust=mottling(metre*vec2(41.24,65.34));
        float grit=clamp(.291*oxide+.176*husk+.323*bark+.391*dust,.28,1.969);
        float rim=exp(-border*9.84);
        vec2 axis=dims.x>dims.z?roofUV:roofUV.yx;
        float stems=style>7.?1.:max(1.,style);
        float gap=(max(dims.x,dims.z)+.14)/stems;
        axis.x-=gap*(floor(axis.x/gap+.5*stems)+.5-.5*stems);
        float root=exp(-max(.0,length(axis)-.087-.048*dust)*8.84);
        base*=grit*(.282+.51*trail+.357*husk)*(1.-.428*root-.221*rim);
        vec2 chip=metre*vec2(16.233,19.127);
        vec4 batch=leaseRand4(floor(chip));
        vec2 sub=fract(chip)-.5+.342*(batch.xy-.5);
        sub.x+=.573*sub.y*(batch.z-.5);
        float range=length(dp);
        float fleck=leaseFill(length(sub*vec2(.733,1.524)),.123+.111*batch.z,range*16.);
        float local=1.-smoothstep(.013,.036,range);
        base=max(vec3(.001),base+local*(fleck-.067)*(batch.w-.249)*vec3(.089,.052,.029));
        occ=.834-.273*rim-.427*root;
        rough=.837-.186*rim-.132*root;
      }else if(programme==15.){
        vec2 uv=mod(style,2.)>.5?vec2(-roofUV.y,roofUV.x):roofUV;
        if(style>=2.)uv=-uv;
        float lead=(mod(style,2.)>.5?.841:.816)+.044;
        vec2 grip=abs(vec2(abs(uv.x)-.218,uv.y-lead+.161))-vec2(.045,.068);
        float palm=length(max(grip,vec2(.0)));
        float gear=exp(-46.5*palm);
        float hinge=exp(-length(vec2(abs(uv.x)-.512,uv.y+lead)*vec2(7.1,9.7)));
        float rim=exp(-38.1*max(.0,border-.065));
        float rib=exp(-34.32*max(.0,abs(abs(uv.x)-.571)-.0195));
        float tag=length(max(abs(uv+vec2(.0,.33))-vec2(.127,.073),vec2(.0)));
        float polish=(.414+.491*trail)*exp(-max(0.,palm-.012)*7.72);
        float line=mottling(uv*vec2(1.29,94.11)+key*83.);
        float age=clamp(.263*oxide+.349*trail+.411*pigment,.29,1.94);
        base*=.565+.539*(age-.691)+.086*(line-.5);
        base*=1.-.183*rim-.146*rib-.218*hinge;
        base+=vec3(.026,.018,.009)*polish;
        rough=clamp(.439+.239*(line-.49)-.194*polish+.103*hinge,.254,.614);
        occ=clamp(.926-.528*gear-.372*rim-.365*rib-.222*hinge-.346*exp(-tag*52.),.191,.986);
      }else{
        float cut=programme==11.?.539:1.245;
        float joint=leaseBand(metre.x/cut,.012,dp.x/cut);
        float ridge=programme==11.?0.:leaseBand(metre.y*.481,.008,dp.y*.481);
        float hazard=1.-smoothstep(.0,.17,border);
        base*=.418+.237*pigment+.282*oxide+.134*trail;
        base*=1.-.289*joint-.311*ridge-.107*hazard;
        rough=clamp(.336+.198*pigment-.12*hazard,.31,.813);
      }
      if(influence>.0){
        vec2 grain=texture2D(uGritN,metre*(programme==16.?2.694:.318)).xy*2.-1.;
        vec3 Tx=dFdx(vP),Ty=dFdy(vP);
        vec2 dx=dFdx(roofUV),dy=dFdy(roofUV);
        float handed=sign(dx.x*dy.y-dx.y*dy.x);
        vec3 A=normalize((Tx*dy.y-Ty*dx.y)*handed+vec3(1.e-9));
        vec3 B=normalize(cross(A,N));
        float normalScale=programme==16.?2.48:programme==12.?.96:.341;
        N=normalize(N+influence*(A*grain.x+B*grain.y)*normalScale);
        nl=max(.0,dot(N,L));incident=daylight*nl;nv=max(.001,dot(N,V));
        eyeRay=reflect(-V,N);
      }
    }else if(kind==7){
      float tint=mottling(roofUV*1.618);
      float leaves=mottling(roofUV*17.9);
      base*=.481+.642*tint+.351*leaves;
      occ=.811;
    }else if(kind==12){
      vec2 panel=vec2((roofUV.x+.5*dims.x)/dims.x,(roofUV.y+.5*dims.z)*.493);
      vec2 dw=rpx*vec2(1./dims.x,.493);
      float outer=max(leaseBand(panel.x,.019,dw.x),leaseBand(panel.y,.016,dw.y));
      float grid=max(leaseBand(panel.x*6.,.034,dw.x*6.),leaseBand(panel.y*12.,.036,dw.y*12.));
      float strip=leaseBand(panel.y*36.,.111,dw.y*36.);
      float tray=smoothstep(.0,.081,border);
      float cover=tray*(1.-outer);
      vec3 silicon=vec3(.021,.047,.065)*(.773+.416*leaseRand(floor(panel*vec2(6.,12.))));
      silicon+=.027*strip+.057*grid;
      base=mix(vec3(.284,.257,.208),silicon,cover);
      glass=.72*cover;rough=.183;
    }else if(kind==27){
      vec2 uv=2.*roofUV/dims.xz;
      float radius=length(uv);
      float dr=2.*length(rpx/dims.xz);
      float angle=atan(uv.y,uv.x)/6.2831853;
      float grille=max(leaseBand(angle*8.,.021,dr*1.27/max(.05,radius)),leaseBand(radius*10.,.097,dr*10.));
      float blade=leaseBand((angle+.1*radius)*5.,.197,dr*.79/max(.05,radius));
      float frame=max(1.-smoothstep(.147,.173,radius),smoothstep(.84,.891,radius));
      base*=.136+.632*blade+.946*grille;
      base=mix(base,vec3(.185,.189,.193),frame);
      occ=.424+.525*max(frame,grille);
      rough=.496;
    }
    #endif
  #if TRIM
  }else if(kind==26&&style>=8.){
    if(vInfo2.z==style-8.){
      // The steel channels are separate volumes. Integrate mortar beds
      // over the pixel before dropping the curved glass relief.
      vec2 p=(vec2(abs(st.x),st.y)-vec2(.05,.2))*5.;
      vec2 cell=fract(p)-.5;
      vec2 stepPx=px*5.;
      float mortar=max(leaseBand(p.x,.031,stepPx.x),leaseBand(p.y,.031,stepPx.y));
      float resolved=1.-smoothstep(.186,.924,max(stepPx.x,stepPx.y));
      vec2 batch=floor(p)+key*75.+vec2(sign(st.x)*17.,.0);
      vec2 draw=leaseRand4(batch).xy-.5;
      vec2 form=cell*vec2(sign(st.x),1.);
      vec2 bevel=smoothstep(vec2(.358),vec2(.469),abs(cell));
      float edge=max(bevel.x,bevel.y);
      vec2 mould=st*vec2(13.67,16.2)+draw*7.;
      vec2 wave=vec2(mottling(mould),mottling(mould.yx+4.27))-.5;
      vec2 slope=sign(form)*bevel*.368+form*(.25-form*form)*1.074+.108*draw+.193*wave;
      float landing=exp(-abs(fract(st.y/3.2+.5)-.5)*6.52);
      float clean=1.-mortar;
      float relief=resolved*clean;
      N=normalize(N+relief*(T*slope.x+U*slope.y));
      incident=daylight*max(.0,dot(N,L));
      nl=max(.0,dot(N,L));nv=max(.001,dot(N,V));plateNV=nv;
      eyeRay=reflect(-V,N);
      float scatter=resolved*(.68*wave.x+.36*wave.y+.39*draw.y+.372*edge);
      vec3 block=vec3(.055,.079,.074)*(.928-.584*landing+scatter);
      base=mix(block,vec3(.346,.342,.291)*(1.+.24*wave.x*resolved),mortar);
      glass=.918*clean;
      film=vec3(.119,.122,.117);
      rough=.369-.102*resolved+.246*mortar;
      // Obscured light from a landing luminaire behind the pressed
      // glass. Falloff broadens as successive blocks share a pixel.
      vec2 lamp=vec2(st.x-.462,mod(st.y,3.2)-2.31);
      float blur=clamp(stepPx.y*.086,.0,.87);
      float pool=1.33/(1.31+dot(lamp,lamp)+blur);
      emissive=vec3(.074,.06,.039)*uNight*clean*pool*(1.-.72*landing+.59*scatter);
    }else base*=.563;
  #endif
  #if SHAPE_TRIM || PROFILE < 0
  #if PROFILE == -1
  }else if(kind==25&&style==5.&&mod(vInfo2.z,2.)>.5){
    maltings(st,px,vGrid.x,dims.y,vEave.w,vec2(fwd,elev)/max(.12,nv),base,rough,glass,occ);
  }else if(kind==25&&style==6.){
    float apex=dims.y;
    if(mod(vInfo2.z,2.)>.5)apex+=vEave.w*(1.-2.*abs(st.x)/vGrid.x);
    nursery(st,px,vGrid.x,dims.y,apex,key,vec2(fwd,elev)/max(.16,nv),base,rough,glass,occ,emissive);
  #endif
  }else if(kind==25||kind==26){
    vec2 unit=vec2(vGrid.x/max(1.,vGrid.y),dims.y);
    vec2 p=st/unit;
    vec2 q=px/unit;
    float frame=leaseBand(p.x,.037,q.x);
    float mask=(1.-frame)*leaseFill(st.y-.521*dims.y,.341*dims.y,px.y);
    mask*=1.-smoothstep(.5*vGrid.x-.265,.5*vGrid.x-.165,abs(st.x));
    base*=.549+.419*frame;
    base=mix(base,vec3(.037,.063,.064),mask);
    glass=mask*.725;
    rough=.237;
    emissive=vec3(.126,.121,.091)*mask*uNight*smoothstep(.337,.596,key);
  #endif
  #if SHAPE_WALL
  }else if(kind==24&&vInfo2.z!=style){
    float metal=texture2D(uOxide,st*.517+key*41.).g/.077;
    float panel=leaseBand(st.x*2.83,.026,px.x*2.83);
    float run=mottling(st*vec2(16.41,.879)+key*97.);
    float drip=exp(-max(.0,dims.y-height-.038)*8.46);
    base*=.418+.163*alpha+.231*metal-.242*panel+.123*(run-.5);
    base*=1.-.234*drip*run;
    occ=.84-.367*drip;
    rough=.381+.185*run;
  }else if(kind<=3||kind==14||kind==15||kind==16||kind==17||kind==20||kind==24){
    float width=vGrid.x,columns=vGrid.y,stories=vGrid.z;
    vec2 unit=vec2(width/columns,roof/stories);
    float datum=(kind==1||kind==24)&&vInfo2.w==-2.?3.2:.0;
    bool gallery=behindGallery(kind,style);
    bool slide=kind==0&&vInfo2.w==-3.;
    float building=roof+datum;
    #if PROFILE == 0
    if(vInfo2.w<-4.){
      float plan=floor(-.5*vInfo2.w);
      float total=mod(plan,16.);
      building=plan>=48.?roof+3.48*(total-stories):3.2*total;
      datum=plan>=32.&&plan<48.?building-roof:.0;
      slide=mod(-vInfo2.w,2.)>.5;
    }
    #endif
    vec2 probe=clamp(vec2(.5+st.x/(.726*width),(height+datum-.77)/max(.1,.84*building-.77)),.0,1.);
    uint packedFace=uint(vGrid.w)>>1u;
    vec4 horizon=vec4((uvec4(packedFace)>>uvec4(0u,3u,6u,9u))&7u)/7.;
    vec2 cuts=mix(horizon.xy,horizon.zw,probe.x);
    cutSky=mix(cuts.x,cuts.y,probe.y);
    vec2 coordinate=(st+vec2(width*.5,0.))/unit;
    vec2 cell=floor(coordinate);
    if(gallery){
      float y=unit.y*fract(coordinate.y);
      cutSky=mix(1.,cutSky,gallerySky(style,unit.y-y,px.y));
    }
    bool entry=(uint(vGrid.w)&1u)>0u&&cell.x==float(uint(vGrid.w)>>13u)&&abs(cell.y)<.5;
    vec4 cut=leaseOpening(kind,style,unit,entry);
    vec2 opening=cut.xy*.5;
    vec2 p=(fract(coordinate)-.5)*unit;
    p.y+=unit.y*.5-opening.y-cut.z;
    bool curtain=PROFILE>=0&&(kind==2||kind==15||kind==17||kind==20);
    if(curtain)px=square;
    vec2 run=PROFILE>=0&&kind==2?plateSlope(cut.xy,vInfo2.z>=4.):vec2(.0);
    // At grazing incidence the jamb can completely cover the glass,
    // even when the canted unit itself faces the lamp.
    if(PROFILE>=0&&kind==2&&incident>.001){
      vec2 beam=vec2(dot(L,T),dot(L,U))/nl;
      sunWindow=exposedLite(beam,cut.xy,run);
    }
    vec2 q=abs(p),b=px/unit;
    vec2 seed=cell+vec2(key*35.7,key*231.);
    float mixFar=smoothstep(.253,.882,max(b.x,b.y));
    float mean=cut.x*cut.y/(unit.x*unit.y);
    // As a bay falls below one pixel, integrate the whole finish.
    // The shutter contribution uses the measured occupied fraction
    // and mean drop. Isolated window lights must not alias into a skyline.
    float coarse=smoothstep(.82,1.26,min(max(b.x,b.y),1.87*min(b.x,b.y)));
    float footprint=max(b.x,b.y);
    vec3 substrate=base;
    vec4 office=vec4(-1.);
    float lights=.0;
    float veil=1.-smoothstep(.594,1.1,footprint);
    #if PROFILE >= 0
    // Smaller houses share the terrace material. Skip the index lookup on
    // their short roof additions and require a tower plan for longer banks.
    float spread=smoothstep(.385,.724,b.y);
    bool suiteBank=spread>.0&&(kind==2||(kind==15&&stories>2.5&&courtOf(int(vReflect.z+.5)-1)>0));
    if(suiteBank){
      // Keep the fitting and its shade on resolved floors. The office
      // leases cover four adjoining bays, the apartments cover two.
      float distant=1.-smoothstep(1.02,3.27,max(b.y,b.x*(kind==2?.42:.67)));
      lights=mix(1.-smoothstep(.57,1.017,footprint),distant,spread);
      veil=mix(veil,distant,spread);
      if(veil>.0)office=neighbouringSuites(coordinate,b,vec2(columns,stories),vInfo2.z,key,kind,spread);
    }else if(kind==2||kind==15){
      lights=1.-smoothstep(.57,1.017,footprint);
      if(veil>.0)office=fitOut(cell.x,cell.y,vInfo2.z,key,kind);
    }
    #endif
    vec2 wing=vec2((cell.x+.5)*unit.x-.5*width,heightAt(vP)-fract(coordinate.y)*unit.y);
    float lease=float(roomKey(key,cell,vInfo2.z))/16384.;
    if(coarse<1.||curtain){
      vec4 coating=pressurePlate(wing,key,lease,curtain?kind:0,footprint,round(vReflect.z)-1.);
      film=curtain?coating.rgb:mix(coating.rgb,vec3(.069),coarse);
      vec3 paneN=normalize(N-T*run.x-U*run.y);
      vec3 glassN=batchFilm(paneN,T,U,coating.a,lease,footprint);
      if(kind==2||kind==15)glassN=normalize(mix(paneN,glassN,.319));
      if(curtain)plateNV=clamp(dot(glassN,V),.001,1.);
      eyeRay=reflect(-V,glassN);
    }
    if(coarse<1.){
      vec4 family=leaseRand4(seed);
      float mask=leaseRect(p,opening,px);
      float floorMask=smoothstep(-px.y,.013+px.y,height)*(1.-smoothstep(roof-.02-px.y,roof+px.y,height));
      if(curtain){
        vec2 blend=smoothstep(vec2(.392),vec2(.938),b);
        float x=mix(leaseFill(p.x,opening.x,px.x),cut.x/unit.x,blend.x);
        float y=mix(leaseFill(p.y,opening.y,px.y),cut.y/unit.y,blend.y);
        mask=x*y*floorMask;
      }else mask=mix(mask,mean,mixFar)*floorMask;
      float skirt=1.-smoothstep(-.05,.55,height+datum);
      float soot=exp(-max(0.,height+datum)*.842);
      float above=1.-smoothstep(.0,1.1,roof-height);
      float cap=leaseBand(coordinate.y,.043,b.y);
      float trim=leaseBand(coordinate.x,.067,b.x);
      float line=leaseBand(coordinate.y,.012,b.y);
      vec3 metal=mix(vec3(.056,.056,.046),vec3(.222,.171,.113),alpha);
      vec3 edge=mix(vec3(.294,.256,.228),vec3(.719,.659,.533),alpha);
      vec3 ink=mix(vec3(.017,.024,.025),vec3(.074,.079,.066),alpha);
      if(kind==0||kind==14){
        base*=.948+.079*leaseRand(vec2(floor(height*1.843),key*12.));
        if(kind==14){
          vec2 brick=st*vec2(4.389,12.2),course=px*vec2(4.389,12.2);
          brick.x+=.5*mod(floor(brick.y),2.);
          float gap=max(leaseBand(brick.x,.025,course.x),leaseBand(brick.y,.066,course.y));
          base*=.96+.117*(leaseRand(floor(brick)+key)-.5)*(1.-smoothstep(.35,1.7,course.y));
          base=mix(base,vec3(.359,.31,.258),.681*gap);
        }
        if(kind==0&&style<4.5&&!slide){
          float outer=leaseRect(p,opening*vec2(1.88,1.01),px);
          float leaf=max(.0,mix(outer,mean*1.877,mixFar)*floorMask-mask);
          vec3 shutter=liningTint(style,key);
          shutter*=1.-.48*leaseBand(st.y*17.,.191,px.y*17.);
          if(!entry)base=mix(base,shutter,leaf);
        }
        base=mix(base,edge,.513*cap*(1.-step(roof,height)));
        base*=1.-.246*above;
      }else if(kind==3){
        float rib=style==10.?leaseBand(st.y*6.981,.168,px.y*6.981):leaseBand(st.x*5.152,.163,px.x*5.152);
        base*=.591+.264*rib;
        base=mix(base,metal,.68*leaseBand(coordinate.x,.016,b.x));
        base=mix(base,ink,.537*leaseBand(coordinate.y-.111,.034,b.y));
        base*=1.-.111*mottling(st*vec2(.717,.227));
        rough=.478;
      }else if(kind==2||kind==20){
        base=mix(ink,metal,.51*cap+.16*family.z);
        base=mix(base,ink,.76*leaseBand(coordinate.x,.022,b.x));
        glass=kind==2?.245:.36;
        rough=.255;
      }else if(kind==17){
        base*=.86+.172*trim-.324*leaseBand(coordinate.x*3.,.068,b.x*3.);
        base=mix(base,edge,.421*line);
        rough=.418;
      }else{
        base=mix(base,mix(edge,metal,step(.68,alpha)),trim);
        base=mix(base,edge,.84*cap);
        base*=1.-.4*line;
        if(kind==15){
          float cover=leaseBand(coordinate.y-.123,.081,b.y);
          base*=1.-.42*cover;
        }
      }
      if(kind==0||kind==1||kind==14){
        base=wallSkin(base,st+vec2(.0,datum),unit,q-opening,px,kind,style,key);
        float slope=.153+alpha*.043;
        float leaf=exp(-max(.0,roof-height-slope)*1.972);
        float sillJet=exp(-max(.0,-p.y-opening.y)*3.73)*step(p.y,-opening.y);
        float drip=1.-smoothstep(.0,.163+px.x,q.x-opening.x);
        float reveal=exp(-max(.0,max(q.x-opening.x,q.y-opening.y))*5.667);
        occ*=1.-.373*leaf-.164*sillJet*drip-.245*reveal*(1.-mask);
        base*=1.-.136*leaf-.239*sillJet*drip;
      }
      base=mix(base,vec3(.151,.145,.124),skirt*.92);
      base*=1.-.19*soot;
      float lintel=leaseRect(p-vec2(0.,opening.y+.081),vec2(opening.x+.122,.077),px);
      float sill=leaseRect(p+vec2(.0,opening.y+.045),vec2(opening.x+.104,.061),px);
      if(kind!=2)base=mix(base,edge,.77*max(lintel,sill)*floorMask*(1.-mixFar));
      occ*=1.-.513*soot-.117*above;
      occ*=mix(1.-.122*smoothstep(.5,.91,fract(coordinate.y)),.948,mixFar);

      if(mask>.001){
        vec2 rays=vec2(fwd,elev)/max(.023,nv);
        vec2 panePixel=px;
        vec2 pane=glazingAt(p,rays,cut.xy,run,panePixel);
        vec2 gasket=opening-.064;
        float seeing=leaseRect(pane,gasket,panePixel);
        float centre=entry?.097:.022;
        float sash=leaseFill(pane.x,centre,panePixel.x);
        float transom=leaseFill(pane.y-(entry?.353:.212)*cut.y,.019,panePixel.y);
        float frame=max(sash,transom);
        if(kind==3&&!entry)frame=max(frame,leaseFill(abs(pane.x)-cut.x*.25,.021,px.x));
        if(entry)frame=max(frame,1.-smoothstep(-.249-px.y/cut.y,-.249+px.y/cut.y,pane.y/cut.y));
        if(kind==15){
          float lip=leaseFill(p.y+cut.y*.153,.033,px.y);
          float rail=lip+leaseBand(p.x*8.,.076,px.x*8.)*(1.-smoothstep(-.159,-.122,p.y/cut.y));
          frame=max(frame,min(1.,rail));
        }
        float viewMask=seeing*(1.-frame);
        float averaged=mix(.86,.631,smoothstep(.35,1.4,length(rays)));
        if(PROFILE>=0&&kind==2)averaged=exposedLite(rays,cut.xy,run);
        float done=mix(viewMask,averaged,smoothstep(.117,.608,max(b.x,b.y)));
        vec3 border=mix(ink,metal,.497);
        if(kind==0&&style<4.)border=mix(edge,ink,.392);
        float blend=mix(1.-seeing,1.-averaged,mixFar);
        vec3 paneEdge=mix(border,base*.543,.61*blend);
        base=mix(base,paneEdge*(1.-done),mask);
        occ*=1.-.107*mask;
        rough=mix(rough,.124+.049*family.x,mask*done);
        glass=mix(glass,done,mask);
        vec2 shape=vec2(family.z,family.w)-.5;
        eyeRay=normalize(eyeRay+(curtain?.003:.013)*(T*shape.x+U*shape.y)*(1.-mixFar));
        if(done>.001){
          uint tenant=roomKey(key,cell,vInfo2.z);
          float night=roomNight(uHour,uNight,key);
          bool shop=kind==16&&vInfo2.w>=0.&&cell.y==0.&&
            (vInfo2.z==vInfo2.w||(key>.44&&vInfo2.z==mod(vInfo2.w+1.,4.)))&&
            abs(cell.x-floor(columns*.5))<=min(3.,ceil(columns*.22));
          vec3 sunLocal=vec3(dot(L,T),dot(L,U),dot(L,N));
          vec3 textureLight=roomFlux(clamp(.5+pane/cut.xy,.0,1.),cut.xy,-rays,uSkylight*(1.-.71*cutSky),
            uFlux*(daylight*sunWindow),sunLocal,night,tenant,px,cut.z,shop,uHaveChart);
          if(kind==3&&!entry){
            float working=smoothstep(.129,.675,leaseRand(vec2(key,9.)));
            vec3 diffuse=(vec3(.071,.102,.091)*uSkylight+
              vec3(.033,.051,.046)*uFlux*max(.0,sunLocal.z)*daylight)*.85;
            diffuse+=vec3(.193,.185,.126)*working*uNight*.85;
            textureLight=mix(diffuse,textureLight,.136);
          }
          if(lights>.0)textureLight+=lights*lampRow(office,cut.y,pane.y,px.y,rays.y);
          if(curtain)textureLight=solarVeil(textureLight,wing,cut.y,key,veil,
            uFlux*(incident*sunWindow),vec2(pane.y-.076*rays.y,px.y),office);
          vec3 tint=liteTransmission(kind,film);
          float transmission=(1.-film.g)*(1.-.928*fifth(1.-plateNV));
          vec3 visibleRoom=textureLight*tint*transmission+.0061*uSkylight;
          if(office.x>.0){
            float vent=lights*office.x;
            glass*=1.-vent;
            visibleRoom=mix(visibleRoom,servicePanel(pane.y,px.y,office,uFlux*incident),vent);
            rough=mix(rough,.63,vent);
          }
          through+=mask*done*visibleRoom;
        }
      }
      if(slide&&!entry&&cell.y>=.0&&cell.y<stories){
        vec2 panel=p+.047*vec2(fwd,elev)/max(.051,nv);
        vec2 centres=leafCentres(roomKey(key,cell,vInfo2.z))*cut.x;
        vec2 span=vec2(.245*cut.x,opening.y);
        float left=leaseRect(panel-vec2(centres.x,.0),span,px);
        float right=leaseRect(panel-vec2(centres.y,.0),span,px);
        float rail=leaseFill(abs(panel.y)-opening.y,.018,px.y)*leaseFill(panel.x,cut.x,px.x);
        float area=clamp(mix(left+right,mean*.98,mixFar)+rail,.0,1.);
        vec3 leaf=liningTint(style,key)*(1.-.48*leaseBand(st.y*17.,.191,px.y*17.));
        base=mix(base,mix(leaf,vec3(.062,.071,.061),rail),area);
        glass*=1.-area;
        through*=1.-area;
        rough=mix(rough,.566,area);
      }
      if(!entry&&!gallery&&cell.y>=0.&&cell.y<stories&&((kind==0&&style>=5.)||kind==1||kind==14)){
        float drop=screenDrop(roomKey(key,cell,vInfo2.z));
        if(drop>.0){
          vec2 viewPlane=vec2(fwd,elev)/max(.051,nv);
          vec2 panel=p+.07*viewPlane;
          float dye=fract(key*71.379);
          float cover=leaseRect(panel-vec2(.0,opening.y*(1.-drop)),vec2(opening.x-.023,opening.y*drop),px);
          float hem=leaseRect(panel-vec2(.0,opening.y-cut.y*drop),vec2(opening.x-.023,.017),px);
          float head=leaseRect(panel-vec2(.0,opening.y+.025),vec2(opening.x,.052),px);
          float roll=max(hem,head);
          float area=clamp(mix(cover,drop*mean,mixFar)+roll,.0,1.);
          vec3 cloth=sunCloth(dye)*clothWeave(panel,px,dye);
          cloth*=.976-.247*roll-.214*exp(-max(.0,opening.y-panel.y)*6.842);
          base=mix(base,mix(cloth,vec3(.192,.157,.127),roll),area);
          glass*=1.-area;
          through*=1.-.951*area;
          rough=mix(rough,.799,area);
          occ*=1.-.036*area;
        }
      }
    }
    if(coarse>.0){
      vec3 finish=substrate;
      bool shut=kind==0&&style<5.;
      if(kind==0||kind==1||kind==14){
        finish*=kind==1?.934:.889;
        if(shut)finish=mix(finish,.834*liningTint(style,key),mean*.886);
        else if(!gallery)finish=mix(finish,sunCloth(fract(key*71.379)),mean*.168);
      }else if(kind==2||kind==20)finish=mix(vec3(.031,.037,.037),vec3(.099,.116,.095),alpha);
      else if(kind==3)finish*=.64;
      vec2 ray=-vec2(fwd,elev)/max(.023,nv);
      float visible=kind==2?exposedLite(-ray,cut.xy,run):mix(.86,.631,smoothstep(.35,1.4,length(ray)));
      vec3 sky=uSkylight*(1.-.71*cutSky),beam=uFlux*incident;
      bool shop=kind==16&&cell.y==.0&&vInfo2.w>=.0;
      float night=roomNight(uHour,uNight,key);
      vec3 room=dwDistrict(ray,cut.xy,sky,beam,night,.037,shop);
      float transmission=(1.-film.g)*(1.-.928*fifth(1.-plateNV));
      float uncovered=slide?.778:(!shut&&!gallery&&(kind==0||kind==1||kind==14))?.832:1.;
      float pane=mean*uncovered*visible;
      vec3 dye=liteTransmission(kind,film);
      vec3 inside=pane*(dye*room*transmission+.0061*uSkylight);
      #if PROFILE >= 0
      if(suiteBank&&lights>.0){
        vec3 housed=integratedSuite(room,office,sky,beam*sunWindow);
        vec3 screened=dye*housed*transmission+.0061*uSkylight;
        vec3 panel=servicePanel(.0,cut.y,office,beam);
        inside=mix(inside,pane*mix(screened,panel,office.x),lights);
        pane*=1.-lights*office.x;
      }
      #endif
      vec3 aggregate=mix(finish,vec3(.026,.029,.026),mean*uncovered);
      base=mix(base,aggregate,coarse);
      occ=mix(occ,.877-.112*mean,coarse);
      through=mix(through,inside,coarse);
      rough=mix(rough,.716-.542*pane,coarse);
      glass=mix(glass,pane,coarse);
    }
  #endif
  #if SHAPE_TRIM
  #if TRIM
  }else if(kind==30){
    // Outdoor blinds hang from the underside of the balcony above.
    float top=dims.y-st.y;
    float detail=1.-smoothstep(.083,.427,max(px.x,px.y*.13));
    float dust=mix(.5,mottling(st*vec2(3.72,.46)+key*18.),detail);
    float fold=sin(st.x*21.53+st.y*.379+key*18.)*(1.-smoothstep(.047,.144,px.x));
    float seam=leaseBand(st.x/.632,.005,px.x/.632);
    float wear=exp(-max(.0,st.y-.031)*8.41);
    base*=clothWeave(st,px,.66)*(.841+.226*dust+.061*fold-.189*seam-.177*wear);
    if(style>.0){
      float rib=leaseBand(st.y/.013,.208,px.y/.013);
      float welt=leaseFill(st.y-.051,.005,px.y)+leaseFill(st.y-.068,.003,px.y);
      float thread=leaseBand(st.x/.112,.163,px.x/.112);
      float curl=sin(st.x*53.4+1.72*st.y)*(1.-smoothstep(.029,.071,px.x));
      base*=.991+.106*curl-.139*rib-.42*welt+(style>1.?.292:.0)*(thread-.326);
      occ=.874-.268*exp(-max(.0,top-.002)*33.);
    }else occ=.832-.468*exp(-max(.0,top-.04)*3.51);
    rough=.849;
  #endif
  }else if(kind==29){
    vec2 stPanel=st/vec2(.142,3.48);
    vec2 wide=px/vec2(.142,3.48);
    float rib=leaseBand(stPanel.x,.196,wide.x);
    float mask=leaseBand(stPanel.y,.007,wide.y);
    float bend=leaseBand(stPanel.x+.091,.073,wide.x);
    vec2 drain=vec2(.587,7.681);
    vec2 address=st/drain+key*58.;
    float oxide=mottling(address);
    float strip=.75+.32*oxide;
    float pitch=vGrid.x/max(1.,ceil(vGrid.x/1.436));
    float course=(st.x+.5*vGrid.x)/pitch;
    float joint=leaseBand(course,.012/pitch,px.x/pitch);
    float rivet=leaseBand(course+.061/pitch,.012/pitch,px.x/pitch);
    float seal=leaseFill(abs(height-.5*dims.y)-(.5*dims.y-.047),.012,px.y);
    float wash=exp(-max(.0,dims.y-height)*5.24);
    base*=strip*(.893-.233*rib+.211*bend-.641*mask);
    base*=1.-.489*joint-.234*wash*oxide;
    base+=vec3(.184,.159,.126)*rivet*seal;
    rough=.429+.154*oxide;
    occ*=.831+.136*smoothstep(.0,.184,height);
  }else if(kind==4||kind==13||kind==19){
    float stripe=kind==4?leaseBand(st.x*1.54,.271,px.x*1.54):leaseBand(st.y*5.115,.32,px.y*5.115);
    base*=.513+.716*stripe;
    rough=.422;
  }else if(kind==5||kind==23){
    vec2 uv=st*.247+key*54.;
    vec2 gauge=vec2(vGrid.x/max(1.,floor(vGrid.x/3.431+.5)),max(.617,dims.y));
    float joint=leaseBand((st.x+.5*vGrid.x)/gauge.x,.008/gauge.x,px.x/gauge.x);
    float run=mottling(uv*vec2(16.1,.413));
    float splash=1.-smoothstep(.0,.256,dims.y-height);
    float dust=texture2D(uGrit,uv).g/.5;
    base*=.681+.171*dust+.184*run-.377*joint;
    base*=1.-.219*splash*run;
    rough=.671;
    occ=.817+.158*smoothstep(.0,.063,height);
  #if TRIM
  }else if(kind==6&&style==3.){
    float lip=min(height,dims.y-height);
    float run=mottling(st*vec2(6.289,1.121)+key*87.);
    float oil=texture2D(uOxide,st*vec2(1.982,.416)+key*22.).g/.077;
    float edge=leaseFill(lip-.027,.006,px.y);
    float wear=exp(-max(.0,lip-.024)*13.13);
    base*=.65+.311*oil+.348*(run-.5)-.276*edge-.221*wear;
    occ=.91-.285*wear;
    rough=.391+.096*run;
  #endif
  }else if(kind==6){
    float chase=leaseBand(st.x*2.3,.19,px.x*2.3);
    float grade=texture2D(uOxide,st*vec2(.489,.282)+key*17.).g/.077;
    float joint=leaseBand(st.y/3.48,.005,px.y/3.48);
    base*=.543+.226*grade+.132*chase-.363*joint;rough=.346+.091*grade;
  }else if(kind==7){
    float v=mottling(st*vec2(1.11,1.61)+key*23.);
    base*=(.491+v*1.01)*(.59+.41*smoothstep(0.,dims.y,height));
    occ=.64;
  }else if(kind==18&&dims.y>.26){
    // Laminated ceramic frit. The bead is trapped beneath a metal channel,
    // with paired pressure clips near the corner of each pane.
    float pitch=vGrid.x/max(1.,ceil(vGrid.x/1.38));
    float rail=(st.x+.5*vGrid.x)/pitch;
    float dx=abs(fract(rail+.5)-.5)*pitch;
    float dy=min(st.y,dims.y-st.y);
    float line=leaseBand(rail,.027/pitch,px.x/pitch);
    float stripe=leaseBand(st.y*16.,.203,px.y*16.);
    float bead=1.-smoothstep(.022,.068,dy);
    float clampBar=leaseRect(vec2(dx,dy)-vec2(.042,.094),vec2(.061,.019),px);
    float cover=(1.-max(line,bead))*(1.-clampBar);
    bool gallery=style==1.;
    float opacity=1.-smoothstep(.284,.937,st.y);
    vec3 panel=gallery?mix(base,vec3(.133,.174,.161),.251):mix(base,vec3(.032,.047,.039),.73);
    panel*=.531+.293*stripe+.123*mottling(st*vec2(5.461,.821)+key*45.);
    if(gallery)panel*=.597+.513*opacity;
    base=mix(vec3(.157,.136,.101)+clampBar*.146,panel,cover);
    glass=cover*(gallery?.683-.329*opacity:.776);
    rough=.247+.17*bead;occ=.58+.42*smoothstep(0.,.216,st.y);
  }else if(kind==22){
    float copper=texture2D(uOxide,st*.493+key*7.).g/.077;
    float strip=leaseBand(st.x/.176,.022,px.x/.176);
    float pitch=max(.061,(dims.x-.051)/max(1.,ceil(dims.x/1.494)));
    float run=mottling(st*vec2(8.683,1.963)+key*91.);
    float salt=mottling(st*vec2(54.77,2.917)+key*21.);
    float level=max(.0,height-.1385);
    float bed=exp(-level*9.146);
    float lip=exp(-max(.0,dims.y-height-.034)*9.553);
    float corner=exp(-max(.0,.5*vGrid.x-abs(st.x)-.029)*16.461);
    float seam=mod(vInfo2.z,2.)<.5?
      abs(fract((st.x+.5*dims.x-.0255)/pitch+.5)-.5)*pitch:1.;
    float clampShade=exp(-max(.0,seam-.029)*32.62);
    float seamWash=exp(-max(.0,seam-.029)*8.82);
    float damp=(.216+.52*salt+.319*run)*max(bed,max(lip,.678*max(seamWash,corner)));
    float efflorescence=bed*smoothstep(.362,.742,salt)*smoothstep(.371,.798,run);
    base*=.648+.229*copper+.179*(run-.5)+.168*(salt-.5)-.412*strip;
    base*=1.-.413*damp-.149*corner;
    base+=vec3(.083,.076,.052)*efflorescence;
    occ=.933-.243*bed-.321*lip-.234*clampShade-.117*corner;
    rough=.566+.161*salt-.164*damp;
  #if PROFILE == 3
  }else if(kind==8&&style==7.){
    // Galvanised jacket. The horizontal rolls end in a double row of
    // fasteners where the sheets meet. Fade the normal before moiré.
    vec2 pitch=vec2(vGrid.x/8.,dims.y/8.);
    vec2 sheet=st/pitch,dq=px/pitch;
    float joint=leaseBand(sheet.x,.012,dq.x);
    float overlap=leaseBand(sheet.y,.013,dq.y);
    float stitch=leaseBand(sheet.x-.022,.006,dq.x)*leaseBand(sheet.y*9.,.051,dq.y*9.);
    float scale=1.-smoothstep(.188,.756,dq.y*12.);
    float phase=sheet.y*75.398224;
    float grain=texture2D(uOxide,st*.863+key*13.).g/.077;
    float wash=mottling(st*vec2(14.11,1.53));
    float toe=exp(-min(st.y,dims.y-st.y)*3.61);
    base*=.634+.116*grain+.093*wash+.092*scale*sin(phase)-.173*toe;
    base*=1.+.371*stitch-.322*overlap-.476*joint;
    N=normalize(N+U*(.488*scale*cos(phase)));
    nl=max(.0,dot(N,L));incident=daylight*nl;nv=max(.001,dot(N,V));
    eyeRay=reflect(-V,N);
    rough=.394+.123*wash-.103*scale;
    film=vec3(.157,.159,.149);
    glass=.194;
    occ=.923-.297*toe;
  #endif
  }else if(kind==8){
    float plate=leaseBand(st.x*.834,.022,px.x*.834);
    float wear=mottling(st*vec2(14.68,1.941)+key*17.);
    float edge=exp(-max(.0,dims.y-height-.036)*9.83);
    float toe=exp(-max(.0,height-.173)*9.76);
    float oxide=texture2D(uOxide,st*.479+key*76.).g/.077;
    base*=.788+.162*oxide+.182*(wear-.5)-.38*plate;
    base*=1.-.188*(edge+toe)*wear;
    rough=.414+.127*wear;
    occ=.932-.326*edge-.244*toe;
  }else if(kind==11){
    emissive+=base*(uNight*1.256+.014);
  #endif
  }
  #if TRIM
  if((kind==5||kind==29)&&style>=48.&&plane==.0){
    // A party wall has two sheltered faces, an end wall just one.
    float face=mod(vInfo2.z-style,4.);
    if((face==1.&&style<56.)||(face==3.&&(style<52.||style>=56.))){
      float back=.5*vGrid.x+(face==1.?-st.x:st.x);
      float y=mod(height-.064,3.2);
      float wall=exp(-max(.0,back-.257)*3.18);
      float slab=exp(-max(.0,min(y-.032,2.99-y))*4.287);
      float shelter=smoothstep(.021,1.786,vGrid.x-back);
      float damp=exp(-max(.0,y-.032)*4.87);
      base*=1.-.133*damp-.065*slab;
      occ*=1.-.247*wall-.218*slab-.298*shelter;
    }
  }
  #endif
  float skyUse=clamp(.464+.465*dot(N,U),.148,1.);
  vec3 sky=uSkylight*skyUse*(1.-.81*cutSky);
  sky+=uFlux*max(0.,dot(U,L))*.021*(1.-skyUse)*(1.-.742*cutSky);
  if(plane<-.5){
    vec3 ground=mix(vec3(.211,.183,.151),textureLod(uLand,estateCoords(vP),2.74).rgb,.286);
    sky=ground*(uSkylight+.49*uFlux*max(.0,dot(U,L))*daylight/hPi);
  }
  vec3 col=base*(occ*sky+incident*uFlux/hPi)+through+emissive;
  // A shallow ray crossing standing seams or coping runs cannot see the
  // entire sheet. Integrate that loss over the unresolved pitch and keep
  // the reflected lobe continuous as its footprint broadens.
  float glint=1.;
  if(plane>.5){
    float spread=smoothstep(.065,.721,max(rpx.x,rpx.y));
    float slope=(kind==12?.067:kind==23||kind==5?.169:.218)*spread;
    float a2=rough*rough;
    rough=sqrt(sqrt(a2*a2+slope*slope*.484));
    glint=nl*nv*inversesqrt(max(.000000001,
      (nl*nl+(1.-nl*nl)*slope*slope)*(nv*nv+(1.-nv*nv)*slope*slope)));
  }
  if(glass>.002||rough<.631||plane>.5){
    vec3 fr=film+(.936-film)*fifth(1.-(plane>.5?nv:plateNV));
    if(glass>.002){
      #if PROFILE >= 0 && SHAPE_WALL
      bool curtainWall=plane==.0&&(kind==2||kind==15||kind==20);
      #else
      const bool curtainWall=false;
      #endif
      vec3 reflected;
      if(curtainWall)reflected=terrainReflection(vP,eyeRay,rough);
      else reflected=surveyReflection(vP,eyeRay,rough);
      int court=curtainWall&&dist<2130.?courtOf(int(vReflect.z+.5)-1):0;
      float closest=240.;
      if(plane<.5&&dist<1280.&&glass>.12){
        vec3 nearby=mirrorDistrict(vP,U,eyeRay,reflected,uFlux*daylight,dist,court>0,closest);
        // A pressed light retains little of the sharp neighbour image
        // through its irregular inner wall. The wider lobe sees the sky.
        float sharpWeight=TRIM==1&&kind==26&&style>=8.?.364:1.;
        reflected=mix(reflected,nearby,sharpWeight*smoothstep(.12,.31,glass));
      }
      if(court>0)reflected=courtReflection(vP,eyeRay,reflected,court,closest,dist);
      #if PROFILE == 0 && SHAPE_WALL
      if(plane==.0&&behindGallery(kind,style)){
        float slope=dot(eyeRay,U)/max(.031,dot(eyeRay,N));
        float interval=dims.y/vGrid.z;
        reflected=galleryReturn(reflected,uSkylight,style,mod(height,interval),slope,interval,px.y);
      }
      #endif
      col+=glass*fr*reflected;
    }
    if(incident>.001){
      float wide=plane>.5?glint:max(glass,1.-smoothstep(.397,.63,rough));
      // The sun disk follows the canted daylight reflection, including repairs.
      bool tilted=PROFILE>=0&&TRIM==0&&kind==2&&plane==.0;
      vec3 specN=normalize(V+eyeRay+N*1.e-6);
      float l=tilted?max(.0,dot(specN,L)):nl;
      float v=tilted?plateNV:nv;
      vec3 rr=mix(vec3(.033),vec3(.056),glass);
      vec3 shine=estimateSpecular(l,v,tilted?specN:N,V,L,rough,rr);
      if(tilted){
        // Limit the direct image to the cone reflected by the front
        // glass. Add the projected variance of the finite solar disk
        // to the same .0117 radian spread used for the end collector.
        vec3 source=uAperture-vP,origin=uAperture-vec3(.0,${HOME+1.6},.0);
        float disk2=${SUN_RADIUS*SUN_RADIUS}*dot(origin,origin)/max(1.,dot(source,source));
        float cone=2.*.0117*.0117+.5*disk2;
        vec3 off=L-eyeRay;
        float coating=.041+.959*fifth(1.-v);
        float beam=coating*exp(-dot(off,off)/cone)/(hPi*cone);
        shine=min(shine,vec3(beam));
      }
      col+=uFlux*daylight*(tilted?glass*sunWindow:wide)*shine;
    }
  }
  gl_FragColor=vec4(lightThroughAir(max(vec3(0.),col),vP),1.);
}
`;

export function palette(uniforms){
  const gauge={...uniforms,uDwLayout:{value:null},uHaveChart:{value:false},
    uGrit:{value:null},uGritN:{value:null},uOxide:{value:null}};
  const create=(profile,trim=false)=>new T.ShaderMaterial({
    name:'Housing | '+(trim?'fittings':profile),defines:{PROFILE:profile},vertexShader:structureVertex,
    // The municipal depth pass still shares a single cuboid program.
    fragmentShader:'#define TRIM '+Number(trim)+'\n'+facade,uniforms:gauge
  });
  create.bind=(depot,windows)=>{
    gauge.uDwLayout.value=windows?.uDwLayout?.value??null;
    gauge.uHaveChart.value=!!gauge.uDwLayout.value;
    if(depot.field){
      gauge.uGrit.value=depot.field.texture('limestone');
      gauge.uGritN.value=depot.field.texture('limestone','n');
      gauge.uOxide.value=depot.field.texture('corten');
    }
  };
  return create;
}

