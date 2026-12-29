import * as T from 'three';
import {transfer,loadTransfer} from './transfer.js';
import {outdoor} from '../lining.js';

export const fields=['iCentre','iRotate','iExtent','iFinish'];
const transforms=/*glsl*/`
attribute vec4 iCentre;
attribute vec4 iRotate;
attribute vec4 iExtent;
attribute vec4 iFinish;
#ifdef SHOOTS
  uniform float uTime;
  attribute vec4 aRoot;
  attribute vec4 aShoot;
#endif
vec3 swing(vec4 q,vec3 p){return p+2.*cross(q.xyz,cross(q.xyz,p)+q.w*p);}
vec3 trimmed(vec3 p,vec3 steer){
  vec3 world=iCentre.xyz+swing(iRotate,p);
  float x=dot(world,vec3(.731,.592,1.019));
  float b=dot(world,vec3(-1.817,1.071,.613));
  float h=.029*sin(x*4.34)+.016*cos(b*5.76)+.017*sin(x*11.97-b);
  return p+h*steer;
}
`;
const local=/*glsl*/`
vec3 sub=position*iExtent.xyz;
if(iCentre.w==7.){
  // Coincident vertices on the pruning face and the cut end have
  // different normals. Deform by position so that both stay attached.
  vec2 unit=position.yz;
  vec2 outDir=vec2(smoothstep(.337,.495,unit.x),
    sign(unit.y)*smoothstep(.251,.497,abs(unit.y)));
  float tip=.014*smoothstep(.417,.5,abs(position.x));
  sub=trimmed(sub,vec3(0.,outDir))-vec3(0.,tip*outDir);
}
`;
const vertex=/*glsl*/`
#include <common>
#include <logdepthbuf_pars_vertex>
${transforms}
varying vec3 vP;
varying vec3 vSub;
varying vec3 vDir;
flat varying vec4 vRotate;
flat varying vec4 vSize;
flat varying vec4 vDye;
flat varying float vCoat;
#ifdef SHOOTS
varying vec4 vPetal;
#endif
void main(){
  #ifdef SHOOTS
    float seed=fract(aRoot.w*21.938+iFinish.a*107.396);
    float width=fract(aRoot.w*17.447-iFinish.a*14.027);
    vec3 root=aRoot.xyz;
    bool end=abs(aShoot.y)>1.5;
    if(!end)root.x=fract(root.x+.5+.237*(seed-.5))-.5;
    if(aShoot.y==0.)root.z+=.063*(width-.5);
    else if(!end)root.y+=.087*(width-.5);
    vec3 axis=end?vec3(sign(aShoot.y),0.,0.):
      aShoot.y==0.?vec3(0.,1.,0.):vec3(0.,0.,aShoot.y);
    vec3 stem=end?root*iExtent.xyz:trimmed(root*iExtent.xyz,axis);
    float d=length(iCentre.xyz-cameraPosition);
    float growth=1.-smoothstep(iExtent.w*.715,iExtent.w,d);
    float phase=dot(iCentre.xyz,vec3(1.7,1.5,2.3))+stem.x*1.29;
    float wind=sin(uTime*3.83+phase)*.42+sin(uTime*5.097-phase*.394+aRoot.w*6.)*.34;
    float flex=smoothstep(-.084,.086,dot(axis,position));
    float flutter=aShoot.x<0.?.0:.242*aShoot.z*aShoot.z;
    vec3 drift=vec3(wind,-.378*wind,.486*wind)*.014*(flex+flutter);
    float a=6.2831853*fract(seed+width);
    vec4 spin=vec4(axis*sin(.5*a),cos(.5*a));
    vec3 sub=stem+(swing(spin,position)+drift)*growth;
    vPetal=vec4(aShoot.x,aShoot.zw,seed);
  #else
    ${local}
  #endif
  vec3 off=swing(iRotate,sub);
  vP=iCentre.xyz+off;
  vSub=sub;vDir=normal;
  #ifdef SHOOTS
    vDir=swing(spin,normal);
  #endif
  vRotate=iRotate;vSize=iExtent;vDye=iFinish;vCoat=iCentre.w;
  gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*((iCentre.xyz-cameraPosition)+off),1.);
  #include <logdepthbuf_vertex>
}
`;

const frag=/*glsl*/`
${outdoor}
varying vec3 vP;
varying vec3 vSub;
varying vec3 vDir;
flat varying vec4 vRotate;
flat varying vec4 vSize;
flat varying vec4 vDye;
flat varying float vCoat;
#ifdef SHOOTS
varying vec4 vPetal;
#else
${transfer}
uniform sampler2D aStone;
uniform sampler2D aStoneN;
uniform sampler2D aGrain;
uniform sampler2D aIron;
uniform sampler2D aAlloy;
uniform sampler2D aLoam;
uniform sampler2D aPrivet;
uniform sampler2D aOak;
#endif
vec3 turn(vec3 p){return p+2.*cross(vRotate.xyz,cross(vRotate.xyz,p)+vRotate.w*p);}
void main(){
  #include <logdepthbuf_fragment>
  int id=int(vCoat+.5);
  float phase=vDye.a;
  vec3 p=vP;
  vec3 U=groundUp(p),L=dirLight(p);
  vec3 view=cameraPosition-p;
  float dist=length(view);
  vec3 V=view/max(.001,dist);
  float sun=solarAccess(estateCoords(p),U,L)*cloudVisibility(p,uAperture,uTime);
  vec3 local=normalize(vDir);
  vec3 N0=turn(local);
  vec3 N=N0;
  vec3 base=vDye.rgb,emission=vec3(0.);
  float rough=.627,metal=.0,ao=1.,transmission=.0;
  float alt=clamp(vSub.y/vSize.y+.5,.0,1.);
  #ifdef SHOOTS
    if(!gl_FrontFacing)N0=-N0;
    N=N0;
    if(vPetal.x<.0){
      base=vec3(.051,.042,.012)*(.711+.477*vPetal.y);
      rough=.729;ao=.594;
    }else{
      // Wax is smoother near the vein and the back of the blade is
      // comparatively pale. Small side veins leave the midrib obliquely.
      vec2 blade=vPetal.yz;
      float u=blade.x,v=blade.y,a=abs(v),age=vPetal.x;
      vec2 scale=max(fwidth(blade),vec2(.002));
      float taper=pow(max(.0,sin(hPi*u)),.69)*(.926+.163*u);
      float edge=1.-smoothstep(.0,.049+scale.y*.29,taper-a);
      float mid=leaseFill(v,.014+.018*(1.-u),scale.y);
      float groove=7.418*u-1.39*a-.362*vPetal.w;
      float vein=leaseBand(groove,.049,7.418*scale.x+1.39*scale.y);
      float young=smoothstep(.331,.824,age);
      float speckle=mottling(vec2(31.71*u,9.32*v)+vPetal.w*39.);
      base=mix(base*vec3(.61,.957,.739),base*vec3(1.063,1.417,.736),young);
      if(!gl_FrontFacing)base*=vec3(1.28,1.113,1.22);
      base*=.684+.299*age+.138*vPetal.w+.097*u+.148*speckle;
      base*=.813+.222*smoothstep(.0,.638,u)+.108*vein;
      base+=vec3(.082,.078,.016)*mid+vec3(.017,.022,.006)*edge;
      ao=(.291+.632*smoothstep(.016,.917,u))*(.5+.5*alt);
      rough=.463+.067*age-.073*mid+.051*speckle;
      transmission=.297+.077*young;
    }
  #else
    vec3 gap=vSize.xyz*.5-abs(vSub);
    vec3 dir=abs(local);
    bool rear=dir.z>.57,side=dir.x>.57;
    vec2 st=rear?vSub.xy:side?vSub.zy:vSub.xz;
    vec2 px=max(fwidth(st),vec2(.0001));
    float pixel=length(px);
    vec2 uv=st+vec2(52.26,39.08)*phase;
    int panel=vSize.w<=-127.?int(-floor(vSize.w))-128:-1;
    float burial=panel>=0?fract(vSize.w):vSize.w;
    float ground=max(.0,vSub.y+vSize.y*.5-burial);
    // Rounded arrises are resolved on the flat stock. Tubes retain their
    // actual radial normal and do not receive a rectangular edge highlight.
    float face=max(max(dir.x,dir.y),dir.z);
    float r=min((id<2||id==10)?.011:.0034,.363*min(min(vSize.x,vSize.y),vSize.z));
    vec3 roll=clamp((r-gap)/max(r,.0001),0.,1.)*sign(vSub)*(1.-step(.99,dir));
    float line=face>.994&&id!=7?1.-smoothstep(.015,.063,pixel):0.;
    N=normalize(N0+turn(roll)*line);
    float tilt=dot(N,U);
    if(id==7){
      // Directional relief in a clipped stand below the advancing shoots.
      // UV length follows the centreline of the cut and continues between
      // adjacent units. A second, softer scale breaks the repeat outdoors.
      bool end=dir.x>.683;
      vec3 T=turn(end?vec3(0.,0.,1.):vec3(1.,0.,0.));
      vec3 B=end?turn(vec3(0.,1.,0.)):normalize(cross(T,N0));
      // The second axis runs continuously over both curved shoulders.
      // There is no arbitrary normal threshold at which to change the UVs.
      float turnOver=clamp(vSub.z/(vSize.z*.246),-1.,1.);
      float climb=vSub.z+turnOver*(.5*vSize.y-vSub.y);
      vec2 trace=end?vSub.zy:vec2(vSub.x+vSize.w,climb);
      trace+=phase*vec2(1.991,3.271);
      vec2 warp=vec2(.03*sin(trace.y*4.834+trace.x*1.873),.039*sin(trace.x*5.419+trace.y));
      vec2 path=(trace+warp)*.9765625;
      vec2 dpdx=dFdx(path),dpdy=dFdy(path);
      vec4 leaf=textureGrad(aPrivet,path,dpdx,dpdy);
      if(dist<12.){
        vec2 ray=vec2(dot(T,V),dot(B,V))/max(.46,dot(N0,V));
        vec2 delta=.047*ray*(1.-smoothstep(5.3,12.,dist));
        float h=leaf.a;
        leaf=textureGrad(aPrivet,path+delta*(h-.564),dpdx,dpdy);
        if(dist<5.){
          float w=1.-smoothstep(2.94,5.,dist);
          float depth=mix(h,leaf.a,.461);
          vec4 second=textureGrad(aPrivet,path+delta*(depth-.564),dpdx,dpdy);
          leaf=mix(leaf,second,.831*w);
        }
      }
      vec3 moss=texture2D(aLoam,trace*.317).rgb;
      float age=mottling(trace*vec2(.643,1.734));
      vec2 leaves=leaf.xy*2.-1.;
      N=normalize(N0*sqrt(max(.041,1.-dot(leaves,leaves)))+T*leaves.x+B*leaves.y);
      base*=.149+1.018*leaf.b+.132*age+.534*moss;
      base*=vec3(.979,1.143,.838)*(.767+.318*alt);
      rough=.491+.158*(1.-leaf.b);
      ao=(.369+.592*leaf.a)*(.413+.562*alt);
      // The surface is made of tilted leaves. As detail disappears the
      // side wall receives a fraction of the light from above, and new
      // growth around the crest transmits a little of the back light.
      float horizon=smoothstep(5.,57.,dist);
      float roll=mottling(vP.xz*vec2(1.379,1.297));
      float fresh=smoothstep(.64+.13*roll,.953,alt);
      float body=mottling(vP.xz*.447);
      vec3 average=normalize(N0+U*(.134+.354*fresh+.137*roll));
      N=normalize(mix(N,average,horizon));
      base*=.876+.271*body+.274*fresh;
      base=mix(base,base*vec3(1.35,1.147,.783),fresh*roll);
      ao=mix(ao,.338+.419*alt+.167*fresh,horizon);
      transmission=(.139+.142*fresh)*(.74+.41*alt);
      if(burial< -32.){
        float low=vSub.y+vSize.y*.5-.291;
        if(burial==-51.){
          float depth=1.-smoothstep(.422-px.y*.5,.423+px.y*.5,low);
          base=mix(base,vec3(.286,.257,.203),depth*.862);
          transmission*=1.-depth;
          ao=mix(ao,.689,depth);
        }
      }
    }else if(id==0||id==1||id==10){
      vec3 stone=texture2D(aStone,uv*.25).rgb;
      vec3 qn=texture2D(aStoneN,uv*.25).xyz*2.-1.;
      float salt=mottling(uv*vec2(12.81,1.763));
      float bloom=mottling(uv*vec2(2.73,.682));
      float dark=.615+.385*smoothstep(.0,.191+.179*salt,ground);
      float d=.0;
      vec2 pitch=id==0?vec2(.731,.248):vec2(1.027,.526);
      vec2 q=(st+vec2(vSize.x*.5,vSize.y*.5))/pitch;
      q.y=(vSize.y*.5-vSub.y)/pitch.y;
      if(tilt>.65)q.y=(st.y+.5*vSize.z)/pitch.y;
      q.x+=.5*mod(floor(q.y),2.);
      float share=leaseRand(floor(q)+phase);
      if(id==0){
        d=max(leaseBand(q.x,.0069,px.x/pitch.x),leaseBand(q.y,.0181,px.y/pitch.y));
      }
      if(id==1)d=leaseBand(st.x/pitch.x,.0031,px.x/pitch.x);
      
      if(id==10){
        stone=vec3(.5665,.5,.4035)*texture2D(aGrain,uv/1.8).g/.619;
        share=.5;
        d=leaseBand(st.x/2.928,.0016,px.x/2.928);
      }
      vec3 T=turn(side?vec3(.0,.0,1.):vec3(1.,.0,.0));
      vec3 B=cross(N,T);
      N=normalize(N+.586*(T*qn.x+B*qn.y));
      if(id==1)dark=.981;
      base*=.176+.824*stone/vec3(.5665,.5,.4035);
      base*=.817+.173*share+.156*bloom+.073*(salt-.5)-.386*d;
      base*=dark;
      if(id!=1){
        float streak=(1.-smoothstep(.0,.16,gap.y))*.251*salt;
        base*=1.-streak;
        ao*=.496+.489*smoothstep(.0,.312,ground);
      }
      rough=.768-.076*salt;
    }else if(id==2){
      bool alongX=vSize.x>max(vSize.y,vSize.z);
      bool alongZ=vSize.z>max(vSize.y,vSize.x);
      bool end=alongX?dir.x>.683:alongZ?dir.z>.683:dir.y>.683;
      vec2 grain=(alongX||(side&&alongZ))?st.yx:st;
      vec2 q=grain*vec2(81.47,4.71)+vec2(38.34,74.327)*phase;
      vec2 meter=grain/1.83+vec2(phase+.967*vSize.x,.691*phase+.528*vSize.y)+fract(dot(floor((vP-turn(vSub))*3.12+.511),vec3(.716,.613,.554)))*.127;
      vec3 run=texture2D(aOak,meter).rgb/vec3(.5162,.3229,.1634);
      float fibres=mottling(q+3.14*mottling(q*.145));
      float split=mottling(q*vec2(1.181,.47));
      float ring=sin(812.*length(st-vec2(.047,.029))+fibres*3.17);
      base*=.168+.724*run+.168*fibres+.083*split;
      base*=end?.805+.073*ring:1.;
      if(burial>.0)base*=.694+.303*smoothstep(.014,.314,ground);
      base+=line*length(roll)*.024;
      rough=.549+.115*split;
      if(burial==-54.){
        // Closely spaced oak pales cover 62.2 percent of a broadside
        // view. Oblique views see more solid wood down their edges.
        float ratio=abs(dot(N,V));
        float solid=clamp(.622+.258*sqrt(max(.0,1.-ratio*ratio))/max(.21,ratio),.0,1.);
        float picket=leaseBand(st.x/.127,.311,px.x/.127);
        float infill=mix(picket,solid,smoothstep(.036,.151,px.x));
        vec3 grass=textureLod(uLand,estateCoords(vP),.94).rgb;
        base=mix(mix(vec3(.152,.192,.103),grass,.239),base,infill);
        N=normalize(mix(U,N,infill));
        rough=mix(.813,rough,infill);
      }
    }else if(id==3||id==4){
      float rolling=texture2D(aAlloy,uv*.4).g/.0949;
      float oxide=texture2D(aIron,uv*.455).g/.0768;
      float fleck=mottling(uv*vec2(18.43,2.22));
      float worn=length(roll)*line;
      base*=.627+.243*rolling+.133*oxide;
      base+=.083*worn;
      if(id==4)base=mix(base,vec3(.051,.119,.104),.411*smoothstep(.623,.819,fleck));
      rough=.361+.156*fleck-.139*worn;
      metal=(id==4?.584:.391)+.192*worn;
    }else if(id==6){
      rough=.231;
      emission=base*(1.924*uNight+.103);
    }else if(id==9){
      vec3 moss=texture2D(aLoam,uv*.463).rgb;
      base*=.681+3.139*moss;
      rough=.89;ao=.846;
    }else if(id==11){
      base*=.814+.331*mottling(uv*21.9);
      rough=.801;
    }else if(id==12){
      rough=.139;metal=.516;
    }else if(id==13){
      float warp=leaseBand(st.y*71.12,.162,px.y*71.12);
      base*=.786+.108*warp+.264*mottling(uv*15.8);
      rough=.722;transmission=.131;
    }
  #endif
  float key=dot(N,L),nl=max(.0,key);
  float nv=max(.001,dot(N,V));
  float visibility=nl>0.||transmission>.0?localSunVisibility(p,N0):.0;
  vec3 ambient=uSkylight*(.504+.418*dot(N,U));
  ambient+=uFlux*sun*max(.0,dot(U,L))*.024;
  #ifndef SHOOTS
    if(panel>=0){
      vec3 transfer=skyFactors(panel,vSub/vSize.xyz,local);
      float weight=1.-smoothstep(16.8,36.,dist);
      vec3 roof=uSkylight*(vec3(transfer.x)+transfer.y*vec3(1.149,.981,.823));
      roof+=transfer.y*uFlux*sun*max(.0,dot(U,L))*.165;
      roof+=transfer.z*vec3(1.,.564,.241)*uNight;
      ambient=mix(ambient,max(.047*uSkylight,roof),weight);
    }
  #endif
  vec3 direct=uFlux*sun*visibility;
  // Individual blades partly shadow one another at the clipped surface.
  if(id==7||id==8)direct*=.191+.861*ao;
  vec3 col=base*((1.-metal)*(ambient*ao+direct*nl/hPi)+transmission*direct*max(.0,-key)/hPi)+emission;
  if(rough<.819){
    vec3 r0=mix(vec3(.038),base,metal);
    vec3 env=surveyReflection(p,reflect(-V,N),rough);
    float response=1.-smoothstep(.583,.819,rough);
    col+=response*mix(env,ambient,.681*rough)*ao*(r0+(1.-r0)*fifth(1.-nv))*(1.-rough*.704);
    col+=response*direct*estimateSpecular(nl,nv,N,V,L,max(.124,rough),r0);
  }
  gl_FragColor=vec4(lightThroughAir(max(vec3(.0),col),p),1.);
}
`;

export function coating(uniforms,shoots=false){
  const u={...uniforms};
  if(!shoots)for(const k of ['aStone','aStoneN','aGrain','aIron','aAlloy','aLoam','aPrivet','aOak','aCourtKey','aCourt'])u[k]={value:null};
  const material=new T.ShaderMaterial({
    name:shoots?'Garden · new growth':'Garden · cladding and copings',
    uniforms:u,defines:shoots?{SHOOTS:1}:{},vertexShader:vertex,fragmentShader:frag,
    side:shoots?T.DoubleSide:T.FrontSide,shadowSide:T.FrontSide
  });
  function bind({field,surface,loader}){
    if(shoots)return;
    u.aStone.value=field.texture('limestone');
    u.aStoneN.value=field.texture('limestone','n');
    u.aGrain.value=field.texture('stucco');
    u.aIron.value=field.texture('corten');
    u.aAlloy.value=field.texture('alloy');
    u.aLoam.value=field.texture('moss');
    u.aOak.value=surface('oak').map;
    loadTransfer(loader,u);
    const cut=u.aPrivet.value=loader.load('/estate/privet.webp');
    cut.wrapS=cut.wrapT=T.RepeatWrapping;
    cut.flipY=false;cut.anisotropy=4;cut.name='Clipped privet · normal, tone, depth';
  }
  return {material,bind};
}
export function gardenDepth(){
  const depth=new T.MeshDepthMaterial();
  depth.customProgramCacheKey=()=> 'garden-frames-1';
  depth.onBeforeCompile=s=>{
    s.vertexShader=transforms+s.vertexShader.replace('#include <begin_vertex>',
      local+'\nvec3 transformed=iCentre.xyz+swing(iRotate,sub);');
  };
  return depth;
}

