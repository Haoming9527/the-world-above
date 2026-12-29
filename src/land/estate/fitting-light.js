import * as T from 'three';
import {outdoor} from './lining.js';

// A single transfer sheet for vitreous address tiles and arcade signs.
// The number is composed at the plate, not repeated as a whole texture.
function transfers(){
  const atlas=document.createElement('canvas');
  atlas.width=1280;atlas.height=1536;
  const c=atlas.getContext('2d');
  c.fillStyle='#000';c.fillRect(0,0,atlas.width,atlas.height);
  c.fillStyle=c.strokeStyle='#fff';
  c.textBaseline='middle';c.textAlign='center';
  c.font='600 104px system-ui, sans-serif';
  for(let i=0;i<10;i++)c.fillText(String(i),64+i*128,64);
  c.lineWidth=7;
  c.beginPath();
  c.arc(135,192,44,-.89*Math.PI,1.37*Math.PI);c.stroke();
  for(let i=0;i<3;i++){
    c.beginPath();c.moveTo(88+i*22,190);c.lineTo(146+i*22,190-i*13);c.stroke();
  }
  c.font='600 76px system-ui,sans-serif';
  c.fillText('A S T E R     V I I I',675,192,864);
  const signs=['B A S I N    •    T E A','S E E D    E X C H A N G E','B I N D E R Y','C L A Y    A R C H I V E'];
  for(let i=0;i<signs.length;i++){
    const y=320+i*128;
    c.font=(i===0||i===2?'500 81px serif':'500 79px system-ui, sans-serif');
    c.fillText(signs[i],640,y,1050);
    c.fillRect(37,y-2,34,3);c.fillRect(1210,y-2,33,3);
  }
  // Low-gloss enamel identifiers for maintenance halls. Narrow strokes
  // belong to the stencil over the same coloured sheet as the edge.
  const halls=['Air handling','Parcel freight','Instrument repair','Plate glass','Valve works','Water recovery'];
  for(let i=0;i<halls.length;i++){
    const y=(i+6)*128+64;
    c.lineWidth=5;
    c.beginPath();c.arc(81,y,38,0,Math.PI*2);c.stroke();
    for(let j=0;j<3;j++){
      c.beginPath();c.moveTo(54+j*18,y+18);c.lineTo(77+j*18,y-19);c.stroke();
    }
    c.fillRect(153,y-37,3,74);
    c.textAlign='left';
    c.font='600 34px system-ui,sans-serif';
    c.fillText('ASTER',185,y-18);
    c.fillText('WORKS',185,y+19);
    c.font='550 83px system-ui,sans-serif';
    c.fillText(halls[i],384,y-1,804);
    c.fillRect(1221,y-28,12,56);
  }
  const result=new T.CanvasTexture(atlas);
  result.name='Aster · fired transfers';
  result.anisotropy=4;result.flipY=false;
  return result;
}

const attributes=/*glsl*/`
attribute vec4 iCentre;
attribute vec4 iRotate;
attribute vec4 iExtent;
attribute vec4 iFinish;
vec3 swing(vec4 q,vec3 p){return p+2.*cross(q.xyz,cross(q.xyz,p)+q.w*p);}
`;
const layout=/*glsl*/`
vec3 off=swing(iRotate,position*iExtent.xyz);
vec3 transformed=iCentre.xyz+off;
`;

const vertex=/*glsl*/`
#include <common>
#include <logdepthbuf_pars_vertex>
${attributes}
varying vec3 vWorld;
varying vec3 vSub;
varying vec3 vDir;
flat varying vec4 vRotate;
flat varying vec4 vSize;
flat varying vec4 vDye;
flat varying float vCoat;
void main(){
  ${layout}
  vWorld=transformed;
  vSub=position*iExtent.xyz;
  vDir=normal;
  vRotate=iRotate;vSize=iExtent;vDye=iFinish;vCoat=iCentre.w;
  gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*((iCentre.xyz-cameraPosition)+off),1.);
  #include <logdepthbuf_vertex>
}
`;

const fragment=/*glsl*/`
${outdoor}
varying vec3 vWorld;
varying vec3 vSub;
varying vec3 vDir;
flat varying vec4 vRotate;
flat varying vec4 vSize;
flat varying vec4 vDye;
flat varying float vCoat;
uniform sampler2D fStone;
uniform sampler2D fSalt;
uniform sampler2D fZinc;
uniform sampler2D fCork;
uniform sampler2D fMarks;
vec3 rotateFit(vec3 p){return p+2.*cross(vRotate.xyz,cross(vRotate.xyz,p)+vRotate.w*p);}
float legend(vec2 q,float row){
  if(min(q.x,q.y)<.0||max(q.x,q.y)>1.)return .0;
  return texture2D(fMarks,vec2(q.x,(row+1.-q.y)/12.)).r;
}
float numbers(vec2 p,float n){
  float width=n>=100.?3.:n>=10.?2.:1.;
  float x=(p.x-.5)*3.41+width*.5,y=(p.y-.153)/.636;
  if(x<.0||x>=width||y<.0||y>1.)return 0.;
  float i=width-1.-floor(x),divisor=i>1.5?100.:i>.5?10.:1.;
  float digit=mod(floor(n/divisor),10.);
  return texture2D(fMarks,vec2((digit+fract(x))*.1,(1.-y)/12.)).r;
}
void main(){
  #include <logdepthbuf_fragment>
  vec3 p=vWorld;
  int id=int(vCoat+.5);
  vec3 V=cameraPosition-p;
  float dist=length(V);V/=max(.001,dist);
  vec3 U=groundUp(p),L=dirLight(p);
  vec3 extent=vSize.xyz;
  vec3 dir=normalize(vDir);
  vec3 N0=rotateFit(dir);
  float key=vDye.a;
  float sun=solarAccess(estateCoords(p),U,L)*cloudVisibility(p,uAperture,uTime);
  vec3 gap=extent*.5-abs(vSub);
  vec3 inc=extent*.5;
  inc=min(inc,vec3(.0047));
  // Limit the brushed rim to the actual plate edge. Thin angle stock has
  // the smaller edge radius of the two folded faces that meet there.
  vec3 sides=step(vec3(.99),abs(dir));
  float envelope=min(min(inc.x,inc.y),inc.z);
  float pixel=length(fwidth(vSub));
  bool tube=abs(dir.y)<.001&&dot(abs(dir.xz),vec2(1.))>1.005;
  vec3 roundover=clamp((envelope-gap)/max(envelope,.00001),0.,1.)*sign(vSub)*(1.-sides);
  float close=1.-smoothstep(.008,.038,pixel);
  if(tube||id==17)roundover=vec3(0.);
  vec3 N=normalize(N0+rotateFit(roundover)*1.052*close);
  float incidence=max(.0,dot(N,L));
  float shade=incidence>.0?localSunVisibility(p,N0):0.;
  float view=max(.001,dot(N,V));
  vec2 st=abs(dir.z)>.563?vSub.xy:abs(dir.x)>.574?vSub.zy:vSub.xz;
  vec2 delta=max(fwidth(st),vec2(.0001));
  vec2 uv=st+vec2(key*23.,key*51.);
  vec2 q=vSub.xy/extent.xy+.5;
  vec3 base=vDye.rgb,emission=vec3(.0);
  float rough=.619,metal=.0,ao=1.;
  float salt=mottling(uv*vec2(16.72,1.94));
  float chips=mottling(uv*vec2(4.28,.641));
  float grain=texture2D(fCork,uv/1.8).g/.619341;
  if(id==0){
    vec3 calcite=texture2D(fStone,uv*.25).rgb;
    base*=.18+.82*calcite/vec3(.5665,.5,.4035);
    base*=.928+.118*chips-.194*leaseBand(st.x/.979,.003,delta.x/.979);
    rough=.732;
  }else if(id==1||id==2||id==6||id==7||id==18||id==19||id==20){
    float mill=texture2D(fZinc,uv*.4).g/.09488;
    float rust=texture2D(fSalt,uv/2.2).g/.076845;
    float condition=mix(mill,rust,.481);
    base*=.611+.257*condition+.168*salt;
    rough=.303+.172*chips;
    metal=id==1?.625:id==2?.712:id==6?.276:.128;
    float edge=length(roundover);
    rough-=.143*edge*close;
    base+=max(.0,edge-.381)*close*.077;
    if(id==6){
      float shadow=leaseBand(st.y*14.27,.232,delta.y*14.27);
      base*=1.-.81*shadow;
      base*=.43+.57*smoothstep(0.,.094,min(gap.x,gap.y));
      N=normalize(N+rotateFit(vec3(0.,.516*shadow,.0)));
      ao*=.856;
    }
    if(id==18){
      float hole=min(leaseBand(st.x*32.76,.226,delta.x*32.76),leaseBand(st.y*32.76,.256,delta.y*32.76));
      base*=1.-.802*hole;
    }
    if(id==19&&dir.z>.9){
      float perforated=smoothstep(.53,.61,q.y);
      float dotMask=leaseBand(st.x*161.,.303,delta.x*161.)*leaseBand(st.y*161.,.279,delta.y*161.);
      base*=1.-perforated*dotMask*.874;
      if(q.y<.43){
        float rows=leaseBand(st.y*18.3,.065,delta.y*18.3);
        base*=.348+.419*rows;
      }
    }
    if(id==20&&dir.z>.9){
      float slot=leaseFill(st.y-.14*extent.y,.009,delta.y)*leaseFill(st.x,.36*extent.x,delta.x);
      base*=1.-.936*slot;
    }
  }else if(id==3||id==17){
    float horizontal=step(.5,vSize.w);
    vec2 board=mix(st,st.yx,horizontal);
    float sampleWidth=mix(delta.x,delta.y,horizontal);
    float width=id==17?.159:.128;
    float joint=leaseBand(board.x/width,.012,sampleWidth/width);
    float lip=leaseBand((board.x+.003)/width,.017,sampleWidth/width);
    float warp=leaseRand(vec2(floor(board.x/width),key));
    float fibre=mottling(board*vec2(162.,7.13)+key*29.);
    base*=.702+.219*warp+.13*fibre+.179*grain-.46*joint+.115*lip;
    base*=.728+.27*smoothstep(.02,.264,abs(gap.y));
    rough=.544;
  }else if(id==4){
    base*=.92*grain+.078+.134*(chips-.5);rough=.761;
  }else if(id==5||id==21){
    float z=leaseBand(st.y*3.15,.013,delta.y*3.15);
    base*=.771+.264*grain-.329*z+.139*salt;rough=.783;
  }else if(id==22){
    float lap=leaseBand(st.y*3.177,.028,delta.y*3.177);
    float joint=leaseBand(st.y*3.177+.039,.011,delta.y*3.177);
    float fine=leaseBand(st.y*37.66,.264,delta.y*37.66);
    float wear=texture2D(fZinc,uv*.562).g/.09488;
    float grip=exp(-max(.0,vSub.y+extent.y*.5)*6.);
    float lip=exp(-max(.0,extent.x*.5-abs(vSub.x))*13.);
    float run=texture2D(fSalt,uv*vec2(.821,.211)).g/.077;
    float strip=leaseRand(vec2(floor(st.y*3.177),key*34.31));
    base*=.556+.186*wear+.174*chips+.139*grain+.138*run+.087*(strip-.5);
    base*=1.-.617*lap+.151*joint-.079*fine-.274*lip-.218*grip;
    float side=leaseFill(abs(st.x)-extent.x*.467,.008,delta.x);
    float latch=leaseBand(st.y*3.177-.124,.046,delta.y*3.177);
    base=mix(base,vec3(.306,.348,.312),side*latch);
    rough=.382+.164*salt;
    metal=.193;
    ao=.817-.273*lip;
  }else if(id==24){
    // Compression dulls the centre chevrons before the untouched rim.
    // The rounded ribs and open border leave the drainage mat flexible.
    float wear=1.-smoothstep(.074,.327,abs(st.x+.027*(chips-.5)));
    float foot=wear*(.231+.63*grain+.147*chips);
    float edge=1.-smoothstep(.0,.042,min(gap.x,gap.z));
    float rib=(st.y+.537*abs(st.x))/.041;
    float dp=(delta.y+.537*delta.x)/.041;
    float span=1.-smoothstep(.311,1.28,dp);
    float embossed=leaseBand(rib,.279,dp);
    float margin=leaseFill(min(gap.x,gap.z)-.014,.005,max(delta.x,delta.y));
    float split=leaseFill(st.x,.009,delta.x);
    float heave=sin(rib*6.2831853)*span*(1.-edge)*(1.-split);
    float fine=mottling(st*vec2(209.,193.)+vSize.w*37.);
    base*=.682+.314*grain+.19*(salt-.5)+.161*(fine-.5)*close;
    base*=1.-.19*foot-.122*edge+.22*margin-.31*split-.264*span*(1.-embossed)*(1.-edge);
    rough=clamp(.688+.127*salt-.223*foot,.391,.829);
    N=normalize(N+rotateFit(vec3(.214*heave*sign(st.x),0.,.4*heave)));
    ao=.924-.129*edge-.136*split;
  }else if(id==26){
    // Laminated hardwood over the guard rail. Short butt joints lie over
    // an intermediate post and the top polishes before its sheltered sides.
    float length=extent.x;
    float n=max(1.,vSize.w);
    float pitch=length/n;
    float u=(vSub.x+.5*length)/pitch;
    float split=leaseBand(.5*u,.00135/pitch,.5*delta.x/pitch);
    float progress=floor(.5*u);
    float cut=leaseRand(vec2(progress,key*57.));
    float across=abs(dir.y)>.5?vSub.z:vSub.y+.053;
    float sway=mottling(vec2(.419*vSub.x,across*13.2)+key*11.);
    float crossCut=across+.0091*sway;
    float strip=mottling(vec2(1.79*vSub.x,127.49*crossCut)+key*89.);
    float fiber=mottling(vec2(vSub.x*6.24,393.1*crossCut)+key*13.);
    float polish=max(.0,dir.y)*smoothstep(.011,.043,gap.z);
    base*=.693+.191*grain+.244*cut+.118*sway;
    base*=1.+close*(.449*(strip-.53)+.282*(fiber-.48))-.648*split;
    base*=1.-.207*max(.0,-dir.y)+.147*polish;
    ao=.79+.207*max(.0,dir.y);
    rough=.486+.114*salt-.146*polish;
  }else if(id==25){
    float sheet=texture2D(fZinc,uv*.413).g/.09488;
    float rust=texture2D(fSalt,uv*.479).g/.077;
    float bleed=mottling(st*vec2(21.831,2.36)+key*69.);
    float fold=1.-smoothstep(.002,.059,min(gap.x,abs(dir.y)>.5?gap.z:gap.y));
    float welt=vSize.w<-.5?exp(-max(.0,vSub.y+extent.y*.5-.021)*28.):.0;
    float etched=smoothstep(.617,.844,salt)*(.717+.214*chips)*(.4+.6*fold);
    base*=.571+.194*sheet+.153*rust+.199*bleed-.163*fold;
    base+=vec3(.022,.036,.022)*etched+vec3(.018,.014,.009)*welt*bleed;
    rough=clamp(.264+.183*salt+.217*etched+.132*welt,.274,.791);
    metal=.662-.317*etched-.208*welt;
    ao=.947-.227*fold-.263*welt;
  }else if(id==23){
    float fade=1.-smoothstep(.015,.071,length(delta));
    float tape=leaseBand(st.y*6.33+st.x*6.33,.244,(delta.x+delta.y)*6.33);
    base=mix(base,vec3(.039,.041,.037),tape*(.59+.33*fade));
    base*=.732+.307*grain+.27*(salt-.5)*fade;
    rough=.696;
  }else if(id==8||id==10){
    emission=base*((id==10?.75:2.13)*uNight+.212);
    rough=.267;
  }else if(id==9||id==12){
    float ink=0.;
    if(dir.z>.8){
      if(id==9){
        ink=numbers(q,vSize.w);
        ink+=legend((q-vec2(.057,.763))/vec2(.886,.173),1.);
        float outline=leaseFill(abs(min(gap.x,gap.y))-.008,.001,delta.x);
        base=mix(base,vec3(.53,.359,.129),outline);
      }else{
        ink=legend((q-.067)*1.1547,vSize.w+2.);
        base*=.849+.191*grain+.081*chips;
        ink*=.873+.127*salt;
      }
      base=mix(base,vec3(.838,.769,.596),min(1.,ink));
    }
    emission+=base*uNight*(id==12?.229:.049);
    rough=.298;
  }else if(id==11){
    float thread=leaseBand(st.x/.164,.171,delta.x/.164);
    base=mix(base,vec3(.856,.747,.535),.71*thread);
    base*=.83+.113*grain+.107*salt;
    ao=1.093;rough=.861;
  }else if(id==13){
    base*=.612+.262*salt+.21*chips;rough=.769;
  }else if(id==14){
    vec2 q=st*vec2(6.2,7.91);
    vec2 px=delta*vec2(6.2,7.91);
    float gasket=max(leaseBand(q.x,.017,px.x),leaseBand(q.y,.019,px.y));
    base*=.578+.763*leaseRand(floor(q));
    base+=vec3(.234,.217,.205)*.587*gasket;
    rough=.166;
  }else if(id==15){
    base*=.619+.716*chips+.317*(salt-.5);
    rough=.803;ao=.88;
  }else if(id==16){
    float wash=1.-smoothstep(.004,.073,min(gap.x,gap.y));
    float grain=texture2D(fZinc,uv*vec2(.96,.529)).g/.0949;
    base*=.323+.047*grain+.127*salt;
    base*=1.-.349*wash;
    rough=.129+.094*wash;ao=.712;
  }
  vec3 ambient=uSkylight*max(.097,.47+.416*dot(N,U));
  ambient+=uFlux*max(.0,dot(U,L))*.021*sun;
  float nl=max(.0,dot(N,L));
  vec3 col=base*(1.-metal)*(ambient*ao+uFlux*nl*sun*shade/hPi)+emission;
  if(rough<.684){
    vec3 r0=mix(vec3(.043),base,metal);
    vec3 env=surveyReflection(p,reflect(-V,N),rough);
    col+=mix(env,ambient,.731*rough)*(r0+(1.-r0)*fifth(1.-view))*ao*(1.-rough*.72);
    col+=uFlux*sun*shade*estimateSpecular(nl,view,N,V,L,max(rough,.114),r0);
  }
  gl_FragColor=vec4(lightThroughAir(max(vec3(.0),col),p),1.);
}
`;

export function fitMaterial(uniforms,depot){
  return new T.ShaderMaterial({
    name:'Lease · cast and folded work',vertexShader:vertex,fragmentShader:fragment,
    uniforms:{...uniforms,fStone:{value:depot.field.texture('limestone')},
      fSalt:{value:depot.field.texture('corten')},fZinc:{value:depot.field.texture('alloy')},
      fCork:{value:depot.field.texture('stucco')},fMarks:{value:transfers()}},
    shadowSide:T.FrontSide
  });
}
export function fitDepth(){
  const depth=new T.MeshDepthMaterial();
  depth.customProgramCacheKey=()=> 'fitting-frames-1';
  depth.onBeforeCompile=s=>{
    s.vertexShader=attributes+s.vertexShader.replace('#include <begin_vertex>',layout);
  };
  return depth;
}

