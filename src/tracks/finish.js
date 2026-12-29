import { ShaderMaterial, Vector3, Vector4, DoubleSide } from 'three';
import { airGLSL } from '../land/haze.js';
import { shadowGLSL } from '../light/blocks.js';
import { localSunGLSL } from '../forest/ground.js';
import { cloudShadowGLSL } from '../clouds/index.js';
import { plates } from './hardware.js';
import { positionPoints } from './points.js';
import { probeField,boreLightGLSL } from './radiance.js';

const common=/*glsl*/`
varying vec3 vPoint;
varying vec3 vNorm;
varying vec3 vWay;
varying vec4 vFinish;
varying vec4 vAccess;
varying float vCloud;
varying float vForward;
`;
const vertex=/*glsl*/`
#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec3 way;
attribute vec4 surface;
attribute vec4 access;
uniform vec3 uAperture;
uniform vec2 tPoints;
uniform float uTime;
void main(){
  vec4 p = vec4(position,1.);
  vec3 n = normal;
  vWay=way;
  vec2 planar=2.*access.zw-1.;
  vec3 local=vec3(planar,1.-abs(planar.x)-abs(planar.y));
  local.xy-=sign(local.xy)*max(0.,-local.z);
  local=normalize(local);
  vAccess=vec4(access.xy,local.xy);
  vForward=local.z;
  #ifdef USE_INSTANCING
    p=instanceMatrix*p;
    n=mat3(instanceMatrix)*n;
    vWay.x+=instanceColor.x;
    vWay.z+=instanceColor.y;
    vAccess.y=instanceColor.z;
  #endif
  vPoint=p.xyz;
  vNorm=n;
  vec3 linear=mix(pow((surface.rgb+.055)/1.055,vec3(2.4)),surface.rgb/12.92,lessThanEqual(surface.rgb,vec3(.04045)));
  float code=floor(surface.w*255.+.5);
  vFinish=vec4(linear,mod(code,32.));
  vCloud=cloudVisibility(p.xyz,uAperture,uTime);
  gl_Position=projectionMatrix*viewMatrix*p;
  #include <logdepthbuf_vertex>
  #if TIER>0
    if(code>31.){
      float route=floor(code/32.)-1.;
      float activeRoute=route>=2.?tPoints.y:tPoints.x;
      if(activeRoute!=mod(route,2.))gl_Position=vec4(2.,2.,2.,1.);
    }
  #endif
}
`;

// Screen-space derivatives bound the contrast of small marks when seen
// obliquely from a fast train. All input dimensions to these functions use m.
const surface=/*glsl*/`
uniform sampler2D tStone,tStoneN,tStoneR,tMineral;
uniform sampler2D tMetal,tMetalN,tMetalR;
uniform sampler2D tAtlas,tLand;
uniform vec4 tVehicles[4];
uniform vec4 tObserver;
uniform float tCircuit;
float stainKey(vec2 p){
  vec3 v=fract(p.xyx*vec3(.11369,.13787,.14371));
  v+=dot(v,v.yzx+19.27);
  return fract((v.x+v.y)*v.z);
}
float axisDistance(float x,float pitch){
  return abs(mod(x+.5*pitch,pitch)-.5*pitch);
}
float stroke(float dist,float width,float pixel){
  float p=max(.00002,pixel);
  return clamp((width+.5*p-abs(dist))/p,0.,min(1.,2.*width/p));
}
float fifth(float x){return x*x*x*x*x;}
vec3 fresnel(vec3 f,float d){return f+(1.-f)*fifth(1.-clamp(d,0.,1.));}
vec3 glint(vec3 f,vec3 n,vec3 v,vec3 l,float rough){
  vec3 h=normalize(l+v);
  float nl=max(0.,dot(n,l)),nv=max(.002,dot(n,v)),nh=max(0.,dot(n,h));
  float aa=rough*rough;aa=aa*aa+.00002;
  float k=nh*nh*(aa-1.)+1.;
  float d=aa/(hPi*k*k);
  float g=nv*sqrt(aa+nl*nl*(1.-aa))+nl*sqrt(aa+nv*nv*(1.-aa));
  return min(vec3(24.),fresnel(f,dot(h,v))*(.5*d*nl/max(.0001,g)));
}
vec3 reflection(vec3 ray,vec3 up,float rough){
  vec3 sky=uSkylight*(.54+.3*dot(ray,up));
  #if TIER>0
    if(rough<.52){
      vec2 origin=vPoint.xy-vec2(0.,worldR);
      float a=max(1e-6,dot(ray.xy,ray.xy)),b=dot(ray.xy,origin);
      float h=max(0.,b*b-a*(dot(origin,origin)-worldR*worldR));
      float d=(sqrt(h)-b)/a;
      float end=(.5*worldL-sign(ray.z)*vPoint.z)/max(abs(ray.z),.00001);
      vec3 hit=vPoint+ray*min(end,d);
      vec2 uv=vec2(atan(hit.x,worldR-hit.y)/(2.*hPi),hit.z/worldL)+.5;
      vec3 reflected=textureLod(tLand,uv,clamp(rough*9.,1.,7.)).rgb;
      reflected*=uSkylight+uFlux*max(0.,dot(groundUp(hit),dirLight(hit)))/hPi;
      reflected=mix(reflected,.57*uSkylight,smoothstep(end-14.,end+14.,d));
      sky=mix(lightThroughAir(reflected,hit),sky,smoothstep(.22,.52,rough));
    }
  #endif
  return sky;
}

void finish(int kind,vec3 pt,inout vec3 base,inout vec3 n,inout float rough,inout float metal,inout float ao){
  float x=pt.x,y=pt.y,d=pt.z;
  vec2 local=vAccess.zw;
  bool top=abs(local.y)>.64;
  vec2 uv=top?pt.xz:(abs(local.x)>.6?pt.zy:pt.xy);
  if(kind==6)uv=vec2(d,5.11*atan(x/5.74,(y-2.11)/4.56));
  if(kind==29)uv=pt.xy;

  vec2 px=max(vec2(.00001),fwidth(uv));
  float ds=max(.00001,fwidth(d));
  float dx=max(.00001,fwidth(x));
  float offset=abs(x)-2.15;
  float rail=abs(offset)-.7525;
  float pitch=axisDistance(d-.325,.65);
  vec3 dpdx=dFdx(vPoint),dpdy=dFdy(vPoint);
  vec2 u=dFdx(uv),v=dFdy(uv);
  vec2 slope=vec2(0.);
  float area=u.x*v.y-u.y*v.x;
  bool mineral=(kind<=6||kind==18||kind==28);
  if(mineral){
    rough=.84;
    #if TIER>0
      vec2 q=uv/1.805;
      vec3 acid=texture2D(tMineral,uv*.16+vec2(.095,-.378)).rgb/vec3(.5665,.50,.4035);
      vec3 mineralTint=texture2D(tStone,q).rgb/vec3(.41395,.383656,.315962);
      base*=clamp(mineralTint*mix(vec3(1.),acid,.57),.39,1.52);
      float dirt=clamp(1.72-1.18*acid.r,.0,1.);
      vec3 raw=texture2D(tMineral,uv*vec2(.723,.087)).rgb/vec3(.5665,.50,.4035);
      float runoff=clamp((1.078-raw.r)*3.16,.0,1.);
      #if TIER>1
        rough=clamp(texture2D(tStoneR,q).g*.98,.48,.93);
        slope=(texture2D(tStoneN,q).rg-.5)*.94;
      #endif
      if(kind==1||kind==5||kind==2){
        // Darker lift joints, patched tie holes and streaks under them.
        float width=kind==1?1.22:kind==5?2.65:3.68;
        float lift=kind==1?2.4:1.2;
        vec2 r=vec2(axisDistance(uv.x,width),axisDistance(uv.y,lift));
        vec2 lock=abs(r-vec2(.223,.204));
        float bolt=stroke(length(lock),.018,max(px.x,px.y));
        float joint=max(stroke(r.x,.008,px.x),stroke(r.y,.0065,px.y));
        float drain=stroke(r.x,.137,px.x)*(.28+.72*runoff);
        float liftTone=stainKey(floor(uv/vec2(width,lift)));
        float weep=max(.0,1.-lock.x*21.)*max(.0,1.-lock.y*4.)*runoff;
        base*=.928+.102*liftTone-.331*joint-.45*bolt-.237*drain-.18*weep;
        if(!top) {
          float baseBand=kind==5?1.-smoothstep(.436,1.021,y):
            kind==1?1.-smoothstep(.795,.982,ao):1.-smoothstep(.73,.94,ao);
          float streak=clamp((1.089-raw.r)*3.64,0.,1.)*(.63*dirt+.37);
          float wet=.079*runoff+(.39+.37*streak)*baseBand;
          base*=mix(vec3(1.),vec3(.47,.441,.396),wet);
          base*=1.-.083*runoff-.132*drain;
          rough-=.167*wet;
        }
      }
      if(kind==6){
        float seam=stroke(axisDistance(d,1.56),.015,ds);
        float run=axisDistance(uv.y+1.12*mod(floor(d/1.56),2.),2.44);
        float ring=stroke(run,.006,px.y);
        float mark=stroke(axisDistance(d,1.56),.115,ds);
        float band=stroke(axisDistance(d,12.48),.041,ds);
        float soot=smoothstep(3.81,6.68,y);
        float leak=mark*(.21+.79*runoff)*smoothstep(4.19,6.69,y);
        base*=1.-.46*seam-.27*ring-.119*mark-.174*band-.188*leak;
        base*=1.-(.112+.251*dirt)*soot-.135*runoff;
        rough=clamp(rough-.194*soot-.221*leak,.33,.92);
      }
      if(kind==18){
        float groove=stroke(axisDistance(d,1.34),.011,ds);
        float split=stroke(abs(x)-4.75,.01,dx);
        float cap=stroke(axisDistance(d,1.34)-.11,.017,ds)*stroke(abs(x)-4.617,.019,dx);
        float edge=clamp(.72-dirt*.27,.32,1.);
        base*=1.-.51*groove-.41*split-.42*cap;
        base*=mix(vec3(.57,.526,.451),vec3(1.),.81+.16*edge);
        ao*=.94-.17*stroke(abs(x)-5.11,.152,dx);
        ao*=1.-.13*stroke(abs(x)-4.795,.105,dx)*runoff;
      }
      if(kind==28){
        float age=stainKey(vec2(floor(d/.65),floor(x+3.5)));
        float oil=stroke(rail,.198,dx)*stroke(pitch,.119,ds);
        float splash=exp(-max(.0,abs(rail)-.097)*8.3)*(.42+.43*dirt+.15*age);
        base*=.745+.298*age-.197*oil;
        base*=mix(vec3(1.),vec3(.449,.381,.33),splash);
        rough-=.16*splash;
      }
    #endif
    if(kind==4){
      ao*=1.-.44*stroke(rail,.133,dx)-.217*stroke(offset,.305,dx);
      ao*=1.-.27*stroke(pitch,.164,ds)*stroke(rail,.415,dx);
      float spray=exp(-abs(rail)*4.6);
      base*=mix(vec3(1.),vec3(.41,.35,.303),spray);
      float seal=stroke(axisDistance(d,5.2),.013,ds);
      base*=1.-.43*seal;
      #if TIER<2
        float bearer=stroke(pitch,.134,ds)*stroke(rail,.405,dx);
        base=mix(base,vec3(.249,.232,.205),bearer*.825);
        base*=1.-.52*stroke(pitch,.094,ds)*stroke(rail,.173,dx);
      #endif
      #if TIER==0
        base*=1.-.59*stroke(offset,.247,dx);
        base=mix(base,vec3(.31),stroke(rail,.045,dx));
      #endif
    }
    if(kind==3){
      float trough=min(abs(abs(x)-.742),abs(abs(x)-3.534));
      float channel=exp(-max(.0,abs(x)-.148)*7.9);
      base*=mix(vec3(1.),vec3(.412,.371,.292),channel*.78);
      float seam=stroke(axisDistance(d,5.2),.014,ds);
      base*=1.-.52*seam;
      ao*=1.-.38*stroke(trough,.173,dx);
    }
  } else if(kind==17) {
    base=texture2D(tAtlas,vWay.xy).rgb;rough=.474;
  } else {
    metal=kind==7||kind==13?.81:kind==8?.28:kind==10||kind==22||kind==25?.64:.045;
    rough=kind==7?.232:kind==8?.772:kind==13?.426:kind==11?.518:kind==12?.86:.626;
    if(kind==25){
      float slot=stroke(axisDistance(d,.038),.011,ds);
      float stiff=stroke(axisDistance(x,.117),.007,dx);
      base*=1.-.75*slot*(1.-stiff);
      ao*=1.-.69*slot*(1.-stiff);
    }
    if(kind==26){
      float hash=axisDistance((top?d:y)+x,.227);
      base=mix(base,vec3(.023,.021,.019),stroke(hash,.047,dx+(top?ds:px.y)));
      rough=.47;
    }
    #if TIER>0
      if(kind==7||kind==8||kind==10||kind==13||kind==22||kind==20){
        vec2 q=kind==7?vec2(x*5.9,d*.47):uv*1.34;
        vec3 pigment=texture2D(tMetal,q).rgb/vec3(.518,.53,.538);
        base*=clamp(pigment,.57,1.45);
        #if TIER>1
          float r=texture2D(tMetalR,q).g;
          rough*=clamp(.68+r*.62,.72,1.23);
          slope=(texture2D(tMetalN,q).rg-.5)*(kind==7?.21:.53);
        #endif
      }
      if(kind==7){
        float margin=stroke(abs(rail)-.029,.006,dx);
        rough+=.19*margin;
        base*=1.-.24*margin;
      }
      if(kind==11||kind==20){
        float paint=texture2D(tMineral,uv*vec2(.127,.341)).r;
        base*=clamp(.81+.336*paint,.82,1.15);
        if(kind==20)base*=1.-.213*stroke(axisDistance(d,5.2),.011,ds);
      }
      if(kind==29||kind==30){
        // The roll direction follows a pipe's circumference or the length
        // of a girder. Abrasion breaks up the coating below the drip edge.
        vec2 q=uv*vec2(.572,.816);
        vec3 enamel=texture2D(tMetal,q).rgb/vec3(.518,.53,.538);
        float run=clamp((.628-texture2D(tMineral,uv*vec2(.377,.055)).r)*5.6,0.,1.);
        float drip=kind==29?1.-smoothstep(.693,.908,ao):smoothstep(.83,1.405,-y);
        float splash=clamp((.294+.706*run)*drip,.0,1.);
        float weld=kind==29?stroke(axisDistance(y,3.64),.006,px.y):0.;
        base*=clamp(enamel,.718,1.32)*(.98-.118*run-.198*weld);
        base=mix(base,vec3(.152,.124,.081),.22*splash);
        rough=.467+.166*run+.16*splash;
        #if TIER>1
          rough+=.076*(texture2D(tMetalR,q).g-.5);
          slope=(texture2D(tMetalN,q).rg-.5)*.368;
        #endif
      }
      if(kind==9){
        float grout=stroke(axisDistance(d,2.6),.012,ds);
        float edge=stroke(abs(offset)-.192,.009,dx);
        float screw=stroke(length(vec2(abs(offset)-.213,axisDistance(d,2.6)-.061)),.013,max(dx,ds));
        base*=1.-.57*grout-.35*edge+1.12*screw;
        base*=.88+.105*stainKey(vec2(floor(d/2.6),sign(x)));
        ao*=1.-.193*stroke(abs(offset)-.252,.043,dx);
        base*=clamp(texture2D(tStone,vec2(x,d)*.37).rgb/vec3(.414,.384,.316),.78,1.17);
        rough=.54;
      }
    #endif
  }
  #if TIER>1
    vec3 tangent=dpdx*v.y-dpdy*u.y;
    vec3 bitangent=dpdy*u.x-dpdx*v.x;
    float scale=sign(area)*inversesqrt(max(1e-16,max(dot(tangent,tangent),dot(bitangent,bitangent))));
    n=normalize(n+scale*(tangent*slope.x+bitangent*slope.y));
  #endif
}

${boreLightGLSL}
vec3 pathLamps(vec3 p,vec2 n){
  float sx=sign(p.x);
  vec2 delta=vec2(4.972*sx,1.344)-p.xy;
  float along=axisDistance(p.z-(p.x<0.?6.:18.),24.);
  float r2=dot(delta,delta)+along*along+.147;
  float incidence=max(0.,dot(n,delta)*inversesqrt(r2));
  float hood=smoothstep(-.058,.413,delta.y)*smoothstep(-.097,.186,delta.x*sx);
  return vec3(.457,.324,.19)*hood*(incidence+.051)/r2;
}
vec3 trainLamps(vec3 p){
  vec3 light=vec3(0.);
  #if TIER>0
    for(int i=0;i<4;i++){
      vec4 train=tVehicles[i];
      float along=p.z-train.z;
      if(train.w<0.)along-=tCircuit*floor(along/tCircuit+.5);
      float d=along*train.y;
      if(d<=.0||d>106.)continue;
      vec2 delta=vec2(train.x,1.507-.049*d)-p.xy;
      float width=1.25+d*.147;
      float cone=dot(delta,delta)/(width*width);
      float strength=smoothstep(.0,4.,d)*(1.-smoothstep(48.,106.,d));
      light+=vec3(.635,.671,.697)*(strength*exp(-cone)/(1.+.0032*d*d));
    }
  #endif
  return light;
}

`;

const fragment=/*glsl*/`
#include <common>
#include <logdepthbuf_pars_fragment>
void main(){
  #include <logdepthbuf_fragment>
  vec3 normal=normalize(vNorm)*(gl_FrontFacing?1.:-1.);
  vec3 base=vFinish.rgb;
  float rough=.78,metal=0.,ambient=vAccess.x;
  int kind=int(vFinish.a+.5);
  finish(kind,vWay,base,normal,rough,metal,ambient);
  rough=clamp(rough,.134,.965);
  vec3 eye=normalize(cameraPosition-vPoint);
  vec3 up=groundUp(vPoint),sun=dirLight(vPoint);
  float cover=vAccess.y;
  float ndl=max(0.,dot(normal,sun));
  float nv=clamp(dot(normal,eye),.001,1.);
  float mask=(1.-cover)*vCloud;
  if(ndl>.0001&&mask>.001){
    #if TIER>0
      mask*=localSunVisibility(vPoint,normal);
    #else
      mask*=shadowVisibility(vPoint,normal);
    #endif
  }
  vec3 fromSky=uSkylight*(.651+.302*dot(up,normal));
  vec3 inBore=vec3(0.);
  vec3 local=normalize(vec3(vAccess.zw,vForward))*(gl_FrontFacing?1.:-1.);
  if(cover>.001)inBore=kind==17?vec3(.227):boreLighting(vWay,local,kind);
  vec3 field=mix(fromSky,inBore,cover);
  float range=distance(cameraPosition,vPoint);
  #if TIER>0
    // The deck masks both headlamps and emergency path lighting from below.
    // Lettering and the curved steel shafts use surface-space coordinates.
    bool onDeck=kind!=17&&kind!=29&&vWay.y>=-.441;
    if(onDeck&&uNight>.001&&cover<.999&&vWay.y<1.69)
      field+=pathLamps(vWay,vAccess.zw)*uNight*(1.-cover);
    if(onDeck&&range<175.&&(cover+uNight+.35*uTwilight)>.02)
      field+=trainLamps(vWay)*min(1.,cover+uNight+.35*uTwilight);
  #endif
  vec3 f0=mix(vec3(.04),base,metal);
  vec3 body=base*(1.-metal)*(1.-f0);
  vec3 direct=ndl*body/hPi;
  #if TIER>0
    direct+=glint(f0,normal,eye,sun,rough);
  #endif
  vec3 color=body*field*ambient+mask*uFlux*direct;
  vec3 mirror=reflect(-eye,normal);
  vec3 spec=vec3(0.);
  if(cover<.999)spec+=reflection(mirror,up,rough)*(1.-cover);
  if(cover>.001){
    vec3 luminance=inBore*.83;
    #if TIER>0
      if(rough<.52&&range<100.&&kind!=17&&dot(vAccess.zw,vAccess.zw)>.23)
        luminance=mix(luminance,tunnelMirror(vWay,local,rough),
          (1.-smoothstep(.25,.52,rough))*(1.-smoothstep(53.,100.,range)));
    #endif
    spec+=luminance*cover;
  }
  vec3 reflectance=fresnel(f0,nv);
  color+=spec*reflectance*ambient*(1.-rough*.78);
  if(kind==14)color=base*mix(2.94,vWay.y<1.55?24.5:111.,cover);
  if(kind==15)color+=base*(.21+uNight*2.21);
  if(kind==16)color+=base*.96;
  if(kind==17)color+=.113*base*cover;
  if(kind==23)color+=base*2.28;
  if(kind==24)color+=base*(uNight*2.05+.028*uTwilight);
  vec3 open=lightThroughAir(color,vPoint);
  vec3 mist=mix(color,vec3(.035,.04,.045),1.-exp(-range*.00056));
  gl_FragColor=vec4(mix(open,mist,cover),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export function finishes(app,railtime) {
  const palette=app.quay?.m;
  const stone=palette?.concrete||app.depot.surface('concrete');
  const metal=palette?.steel||app.depot.surface('steel');
  const craft=palette?.limestone||app.depot.field('limestone');
  const atlas=plates();
  const vehicles=[new Vector4(),new Vector4(),new Vector4(),new Vector4()];
  const points=new Float32Array([1,1]);
  const observer=new Vector4(),delta=new Vector3(),arc=new Vector3();
  const u=app.land.ground.uniforms;
  const uniforms={...u,
    tObserver:{value:observer},tCircuit:{value:railtime.lines.rim.length},tBounce:{value:probeField()},
    tPoints:{value:points},tVehicles:{value:vehicles},tAtlas:{value:atlas},tLand:u.uLand,
    tStone:{value:stone.map},tStoneN:{value:stone.normalMap},tStoneR:{value:stone.roughnessMap},
    tMetal:{value:metal.map},tMetalN:{value:metal.normalMap},tMetalR:{value:metal.roughnessMap},
    tMineral:{value:craft.map}
  };
  const materials=[0,1,2].map(tier=>new ShaderMaterial({
    name:['Guideway • remote','Guideway • engineering','Guideway • fittings'][tier],
    uniforms,defines:{TIER:tier},side:DoubleSide,
    vertexShader:common+cloudShadowGLSL+vertex,
    fragmentShader:common+airGLSL+shadowGLSL+localSunGLSL+surface+fragment
  }));
  const update=(camera,page)=>{
    let n=0;
    if(page?.course.line.closed){
      const point=camera.position,line=page.course.line;
      let d=page.a+(page.b-page.a)*delta.subVectors(point,page.left).dot(page.slope)*page.inverse;
      for(let i=0;i<2;i++){
        const f=line.frame(d);
        d+=delta.subVectors(point,f.p).dot(f.z);
      }
      arc.copy(line.frame(d+2.5).z).sub(line.frame(d-2.5).z);
      const f=line.frame(d);
      delta.subVectors(point,f.p);
      observer.set(delta.dot(f.x),delta.dot(f.y),d,arc.dot(f.x)/5);
    }
    for(const turn of railtime.lines.express?.crossovers??[]) {
      points[turn.id==='south'?1:0]=positionPoints(turn,railtime.states);
    }
    for (const state of railtime.states) {
      if(!state.route||state.position.distanceToSquared(camera.position)>280*280)continue;
      const rim=state.route==='rim';
      vehicles[n++].set(state.offset,state.dir,state.d+state.dir*(rim?26.5:44.5),rim?-1:1);
      if(n===4)break;
    }
    while(n<4)vehicles[n++].set(0,0,0,0);
    return observer;
  };
  return {materials,atlas,update};
}
