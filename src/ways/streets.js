import {assetBytes} from '../base/transfer.js';
import * as T from 'three';
import {wards} from '../land/estate/frontages/surface.js';
import {notices} from '../land/estate/frontages/index.js';
import {parcelGLSL} from '../land/estate/lots.js';
import {uplandGLSL} from '../land/estate/upland.js';
import {C,L,R,toSHZ,toXYZ,wrap} from '../base/space.js';
import {airGLSL} from '../land/haze.js';
import {reliefShadow,groundReceiverGLSL} from '../land/relief.js';
import {vertexGLSL as leaseVertex,sampleGLSL as leaseSample} from '../land/estate/diffuse.js';
import {shadowGLSL} from '../light/blocks.js';
import {localSunGLSL,forestShadeGLSL} from '../forest/ground.js';
import {cloudShadowGLSL} from '../clouds/index.js';
import {fieldGLSL} from '../fieldmats/index.js';
import {westernWalks} from '../riparian/west.js';
import {cols,indexStreets,apronEdges,streetAt,touches} from './survey.js';
import {serviceTrails} from '../sky/access.js';
import {vergeSites as sites} from './verges.js';
import {kerbs} from './kerbs.js';

async function readSurvey(routes,plan){
  const [buffer,connectors]=await Promise.all([
    assetBytes('/network/streets.bin'),
    assetBytes('/estate/steps.bin').catch(()=>null)
  ]);
  const aprons=apronEdges(routes).concat(serviceTrails(plan),westernWalks());
  if(typeof Worker!=='undefined'){
    let worker;
    try{
      worker=new Worker(new URL('./survey.worker.js',import.meta.url),{type:'module'});
      return await new Promise((resolve,reject)=>{
        worker.onmessage=e=>resolve(e.data);
        worker.onerror=e=>{e.preventDefault();reject(e)};
        worker.postMessage({buffer,aprons,connectors,sites});
      });
    }catch{
      // The same indexer works in an embedded player with workers disabled.
    }finally{worker?.terminate()}
  }
  const t=performance.now();
  return {...indexStreets(buffer,aprons,connectors,sites),mainMs:performance.now()-t};
}

// Replay the landscape vertices, including the current clip levels. Only
// samples at the terrain's exact depth may receive the decal. A union of
// round-ended segments gives joins and intersections one shared boundary.
const pavingGLSL=/*glsl*/`
#include <common>
#include <logdepthbuf_pars_fragment>
${airGLSL}
${cloudShadowGLSL}
#define GROUND_RECEIVER
${shadowGLSL}
${groundReceiverGLSL}
${localSunGLSL}
${reliefShadow}
${forestShadeGLSL}
${fieldGLSL}
${wards}
// The narrow feeder roads use a pale chip seal. Through roads have a
// binder-rich running course and a limestone shoulder behind the kerb.
vec3 dressing(float halfWidth){
  return mix(vec3(1.562,1.496,1.489),vec3(.623,.664,.738),smoothstep(2.16,2.93,halfWidth));
}
const vec3 paverTint=vec3(1.366,1.394,1.472);
const vec3 finesTint=vec3(1.304,1.388,1.397);
varying vec2 vT;
varying vec3 vP;
varying vec3 vN;
varying float vHeight;
uniform highp usampler2D uSurvey;
uniform highp int uStrokesBegin;
uniform sampler2D tTrail,nTrail,tAsphalt,nAsphalt,tPaver,nPaver;
uniform float uReach,uWet,uHills;
const vec2 metres=vec2(16084.95438638,20480.);
ivec2 gridAt(int i){return ivec2(i&511,i>>9);}
uint indexAt(int i){return texelFetch(uSurvey,gridAt(i>>2),0)[i&3];}
float mark(float d,float w,float footprint){
  float a=max(.002,footprint*.55);
  return (1.-smoothstep(w-a,w+a,abs(d)))*min(1.,1.6*w/a);
}
// Filter the footprint across a linear detail. Looking along a road
// increases the sample's length much more than its width.
float linearSize(vec2 dir,vec2 dx,vec2 dy){
  return max(.003,max(abs(dot(dx,dir)),abs(dot(dy,dir))));
}
vec2 deposit(vec2 p){
  vec2 corner=floor(p),w=fract(p);
  w=w*w*(3.-2.*w);
  return mix(mix(fieldOffset(corner),fieldOffset(corner+vec2(1.,0.)),w.x),
             mix(fieldOffset(corner+vec2(0.,1.)),fieldOffset(corner+vec2(1.)),w.x),w.y)-.5;
}
// The asphalt scan includes several strong parallel joints. Use clean
// aggregate on two of three overlapping patches so these never become
// continuous black slashes across a freshly surfaced road.
float intact(float x){
  return .187+abs(fract(x*1.515)-.5)*.66;
}
`;
// Replay the same lease shadows on level paving, even where the wide
// municipal tile has given way to individual building silhouettes.
const remote=pavingGLSL+/*glsl*/`
${parcelGLSL}
${uplandGLSL}
vec4 pathSample(int tag,float edge,float halfWidth,vec2 line,vec2 dx,vec2 dy,float ward){
  vec2 transverse=normalize(vec2(-line.y,line.x));
  float footprint=linearSize(transverse,dx,dy);
  float halfPixel=min(3.5,.578*footprint);
  float width=min(edge+halfPixel,2.*halfWidth)-max(edge-halfPixel,0.);
  float cover=width/(2.*halfPixel)*(1.-smoothstep(6.1,13.8,footprint));
  vec3 dry=tag==0?vec3(.294,.262,.205):tag==1?vec3(.106,.101,.088):vec3(.218,.193,.149);
  if(ward>.0&&cover>.0){
    vec3 mixin=tag==0?vec3(.222,.173,.113)*finesTint:vec3(.257,.226,.178)*paverTint;
    if(tag==1||tag==2){
      float walk=smoothstep(2.16,2.78,halfWidth)*(.68+.52*smoothstep(2.9,4.72,halfWidth));
      float lane=max(.0,min(edge+halfPixel,2.*halfWidth-walk)-max(edge-halfPixel,walk));
      vec3 tar=vec3(.106,.101,.088)*dressing(halfWidth);
      mixin=mix(mixin,tar,clamp(lane/width,.0,1.));
    }
    dry=mix(dry,mixin,ward);
  }
  return vec4(dry,max(0.,cover));
}
vec4 litStrip(vec4 gravel,float dist,float pixel,float pitch,vec3 receiver){
  vec3 litter=vec3(1.);
  vec3 up=groundUp(vP),sun=dirLight(vP);
  // Even on compact this draw starts beyond 381 m, well outside the
  // local lamp map. Use the municipal and regional maps directly.
  float open=solarAccess(vT,up,sun)*cloudVisibility(vP,uAperture,uTime);
  vec2 district=hills((vT-.5)*metres,vHeight,vP,up,sun,pitch,dist);
  if(open>0.&&uFlux.r>0.)open*=max(.0,shadowVisibility(vP,receiver)-district.y);
  vec2 mass=forestVisibilityAt(vT,vP,sun,up,litter,pixel*.43476,open);
  vec3 lamp=uSkylight*(.862*mass.x*district.x)+uFlux*(mass.y*open*max(.0,dot(normalize(vN),sun))/hPi);
  vec3 road=lightThroughAir(gravel.rgb*(1.-uWet*.23)*lamp,vP);
  return vec4(road,1.)*(gravel.w*(1.-smoothstep(.714*uHills,uHills,dist)));
}
// Resolve the distant approaches separately, before the detailed walks.
// The passes overlap along the fade. Correct for the fractional part of
// a pixel that the second pass will leave exposed at the road boundary.
void main(){
  #include <logdepthbuf_fragment>
  vec2 loc=(vT-.5)*metres;
  float dist=distance(vP,cameraPosition);
  vec2 dx=dFdx(loc),dy=dFdy(loc);
  vec3 receiver=groundReceiver(normalize(vN));
  float pitch=max(.08,sqrt(length(cross(dFdx(vRelative),dFdy(vRelative)))));
  if(vHeight< -2.43 || dist>=uHills || dist<=.62*uReach)discard;
  ivec2 cell=clamp(ivec2(vT*vec2(512.,640.)),ivec2(0),ivec2(511,639));
  uint record=indexAt(cell.y*512+cell.x);
  int n=int(record>>24u);
  if(n==0)discard;
  int offset=int(record&0xffffffu);
  float ward=worksWard(loc);
  vec4 gravel=vec4(0.);
  // The index counts down as references are written. Reading it in
  // source order lets us end the scan before private paths and lamps.
  for(int k=n-1;k>=0;k--){
    uint item=indexAt(offset+k);
    int tag=int(item>>28u);
    if(tag>4)break;
    if(tag==4)continue;
    float halfWidth=float((item>>20u)&255u)*.05;
    vec4 path=uintBitsToFloat(texelFetch(uSurvey,gridAt(uStrokesBegin+int(item&1048575u)),0));
    vec2 d=loc-path.xy;
    d.x-=round(d.x/metres.x)*metres.x;
    vec2 line=path.zw;
    float t=clamp(dot(line,d)/dot(line,line),0.,1.);
    float edge=halfWidth-length(d-line*t);
    vec4 sampleRoad=pathSample(tag,edge,halfWidth,line,dx,dy,ward);
    if(sampleRoad.w>=gravel.w)gravel=sampleRoad;
  }
  if(gravel.w<.0001)discard;
  float amount=smoothstep(.62*uReach,uReach,dist);
  float weight=amount/max(.0001,1.-(1.-amount)*gravel.w);
  gl_FragColor=litStrip(gravel,dist,max(length(dx),length(dy)),pitch,receiver)*weight;
}
`;
const decal=pavingGLSL+/*glsl*/`
void main(){
  #include <logdepthbuf_fragment>
  vec2 loc=(vT-.5)*metres;
  float dist=distance(vP,cameraPosition);
  vec2 dx=dFdx(loc),dy=dFdy(loc);
  float pixel=max(length(dx),length(dy));
  vec3 litter=vec3(1.);
  vec3 receiver=groundReceiver(normalize(vN));
  float size=min(.6,pixel);
  if(vHeight< -2.43 || dist>=uReach)discard;
  ivec2 cell=clamp(ivec2(vT*vec2(512.,640.)),ivec2(0),ivec2(511,639));
  uint record=indexAt(cell.y*512+cell.x);
  int n=int(record>>24u);
  if(n==0)discard;
  int offset=int(record&0xffffffu);
  float foot=-30.,tar=-30.,stone=-30.,green=-30.,court=-30.;
  float lane=0.,marker=0.,curb=0.,pool=0.,shade=0.;
  float vergeWidth=0.,span=0.,side=0.;
  float field=0.;
  float reserve=smoothstep(789.,1391.,max(abs(loc.x),abs(loc.y)));
  float surfaceFade=1.-smoothstep(uReach*.62,uReach,dist);
  vec2 tangentRoad=vec2(1.,0.);
  for(int k=0;k<n;k++){
    uint item=indexAt(offset+k);
    int tag=int(item>>28u);
    float halfWidth=float((item>>20u)&255u)*.05;
    vec4 path=uintBitsToFloat(texelFetch(uSurvey,gridAt(uStrokesBegin+int(item&1048575u)),0));
    vec2 d=loc-path.xy;
    d.x-=round(d.x/metres.x)*metres.x;
    vec2 line=path.zw;
    if(tag>=7){
      if(dot(line,line)<.5)continue;
      float facing=dot(d,line);
      float rho=length(d);
      if(tag>=10){
        float trunk=tag==11?.33:tag==12?.29:.182;
        shade=max(shade,.55*exp(-rho*rho/(trunk*trunk*3.5))+
          .229*(1.-smoothstep(.0,halfWidth,rho)));
        continue;
      }
      shade=max(shade,.59*(1.-smoothstep(.072,.52,rho)));
      if(tag<=8&&uNight>.0001&&rho<halfWidth){
        float hood=smoothstep(-.8,.9,facing);
        vec2 delta=d-line*(tag==8?.72:.28);
        float y=tag==8?2.71:.91;
        float inv=y*inversesqrt(y*y+dot(delta,delta));
        float fade=1.-smoothstep(halfWidth*.69,halfWidth,rho);
        float lateral=abs(line.y*d.x-line.x*d.y);
        float penumbra=1.-smoothstep(.0,.065+.51*rho,lateral);
        float pole=tag==8?(1.-smoothstep(-.132,-.024,facing))*penumbra/(1.+1.18*rho):0.;
        pool+=fade*inv*inv*inv*(.37+.63*hood)*(tag==8?.565:1.13)*(1.-pole);
      }
      continue;
    }
    float t=clamp(dot(line,d)/dot(line,line),0.,1.);
    float edge=halfWidth-length(d-line*t);
    if(tag==0 || tag==6 || (tag==3&&halfWidth<1.375)){
      float rural=tag==0?reserve*smoothstep(.77,.989,halfWidth):0.;
      float join=rural*field*max(0.,1.-abs(foot-edge)/.84);
      if(edge>foot){foot=edge;vergeWidth=halfWidth;field=rural;}
      foot+=.178*join*join;
    }
    else if(tag==5)court=max(court,edge);
    else if(tag==4 || tag==3){
      if(edge>stone){
        stone=edge;
        curb=dot(loc,normalize(line));
      }
    }
    else {
      if(tag==2)green=max(green,edge);
      if(edge>tar){
        tar=edge;
        lane=halfWidth;
        tangentRoad=normalize(line);
        side=sign(d.y*tangentRoad.x-d.x*tangentRoad.y);
        marker=dot(loc,tangentRoad);
        span=min(t,1.-t)*length(line);
      }
    }
  }
  // The through-way's verge takes precedence where a door path joins it.
  float edgeStone=stone;
  stone=max(stone,min(court,-tar));
  float core=max(max(foot,tar),stone);
  float aa=.031+size*.51;
  if(core<-.388-aa&&max(shade,pool)<.0001)discard;
  float road=smoothstep(-aa,aa,tar);
  float plaza=smoothstep(-aa,aa,stone);
  float cycle=smoothstep(-aa,aa,green);
  float walk=smoothstep(2.16,2.78,lane)*(.68+.52*smoothstep(2.9,4.72,lane));
  float gutter=walk+.122;
  float central=smoothstep(gutter-aa,gutter+aa,tar);
  float verge=road*(1.-central);
  float paving=max(plaza,verge);
  vec2 crossRoad=vec2(-tangentRoad.y,tangentRoad.x);
  float across=linearSize(crossRoad,dx,dy);
  float along=linearSize(tangentRoad,dx,dy);
  mat2 turn=mat2(.811,.585,-.585,.811);
  vec2 stains=deposit(turn*loc/14.);
  vec2 grainUV=turn*loc+stains*3.3;
  float dirt=textureGrad(tTrail,grainUV/7.4,turn*dx/7.4,turn*dy/7.4).g;
  float mottled=clamp((dirt-.243)*7.2+stains.y*.62,-1.,1.);
  float depositLine=.046*stains.x+.033*mottled;
  vec3 pigment=mix(vec3(.222,.173,.113),vec3(.106,.101,.088),road);
  pigment=mix(pigment,vec3(.257,.226,.178),paving);
  vec3 grain=vec3(0.,0.,1.);
  float coarse=0.;
  float detail=1.-smoothstep(41.,164.,dist);
  if(detail>.002){
    // Derivatives come from the draped ground before branching or discard.
    // Randomised metric offsets blend neighboring patches of loose gravel.
    vec3 tex=vec3(.18);
    if(road<.999&&paving<.999){
      FieldUV stoneUV=fieldUV(loc*.5);
      stoneUV.dx=dx*.5;stoneUV.dy=dy*.5;
      vec3 gravel=fieldColor(tTrail,stoneUV,vec3(.342,.243,.147));
      grain=fieldNormal(nTrail,stoneUV);
      coarse=clamp((gravel.g-.245)*.70,-.085,.085);
      tex=gravel*vec3(.781,.823,.831);
    }
    if(road>.001&&paving<.999){
      mat2 course=mat2(crossRoad,-tangentRoad);
      vec2 broken=loc*course+.47*stains;
      FieldUV streetUV=fieldUV(broken/3.);
      streetUV.dx=dx*course/3.;streetUV.dy=dy*course/3.;
      streetUV.a.x=intact(streetUV.a.x);
      streetUV.b.x=intact(streetUV.b.x);
      float renewal=clamp(.46-.81*stains.y+.29*cycle,.07,.964);
      streetUV.weight+=vec3(.73,.27,-1.)*streetUV.weight.z*renewal;
      vec3 asphalt=fieldColor(tAsphalt,streetUV,vec3(.0736,.074,.0712));
      vec3 pressed=fieldNormal(nAsphalt,streetUV);
      pressed.xy=course*pressed.xy;
      grain=mix(grain,pressed,road);
      tex=mix(tex,asphalt*vec3(1.38,1.315,1.246),road);
    }
    if(paving>.001){
      mat2 basis=verge>plaza?mat2(tangentRoad,crossRoad):mat2(1.);
      vec2 setts=(loc*basis)*.4;
      vec3 paver=textureGrad(tPaver,setts,dx*basis*.4,dy*basis*.4).rgb;
      vec3 paverN=textureGrad(nPaver,setts,dx*basis*.4,dy*basis*.4).rgb*2.-1.;
      paverN.xy=basis*paverN.xy;
      grain=mix(grain,paverN,paving);
      tex=mix(tex,paver,paving);
    }
    pigment=mix(pigment,tex,detail);
  }
  // Keep the surface texture and the wheel wear through a renewal.
  vec3 dress=mix(finesTint,dressing(lane),road);
  pigment*=mix(vec3(1.),mix(dress,paverTint,paving),worksWard(loc));
  // Compaction, resurfacing and dust tint each approach. At a corner
  // the marks follow the swept road envelope and soften into the turn.
  float drivable=central*road*(1.-plaza);
  float halfLane=max(.1,lane-gutter);
  float twin=smoothstep(2.36,2.94,halfLane);
  float radial=abs(lane-tar);
  float track=abs(radial-twin*halfLane*.5);
  float spacing=min(.761,mix(.442,.222,twin)*halfLane)*(1.-.212*cycle);
  float tyre=track-spacing+depositLine;
  float halfTrack=mix(.405,.183,cycle)+.215*stains.x;
  float pathWear=mark(tyre,halfTrack,max(across,halfTrack*1.56));
  float wear=pathWear*drivable*(1.-.34*cycle)*(.87+.24*stains.y);
  float fillet=mark(tar-gutter-.113+depositLine,.119,across)*(1.-plaza)*road;
  float camber=exp(-abs(tyre)*1.35)*drivable;
  pigment*=1.+.31*stains.x+.143*mottled;
  pigment*=1.+drivable*.071-.139*wear-.089*camber;
  pigment=mix(pigment,pigment*vec3(.56,.504,.448),.79*fillet);
  float unsealed=(1.-max(road,paving))*smoothstep(-.2,.04,foot);
  float footWidth=smoothstep(.48,1.05,vergeWidth);
  float walkTrack=(.429+.247*stains.x)*vergeWidth+depositLine;
  float sole=abs(vergeWidth-foot)-walkTrack;
  float worn=mark(sole,.194+stains.y*.12,max(.276,pixel))*footWidth;
  float growth=(1.-smoothstep(.011,.336,foot-depositLine-.132*mottled-.318*stains.y));
  growth=max(growth,(.418+.399*stains.x)*footWidth*mark(vergeWidth-foot,.213,max(.318,pixel)));
  pigment*=1.+unsealed*(.103*worn-.244*growth+.27*stains.y);
  pigment=mix(pigment,pigment*vec3(.386,.718,.373),unsealed*growth*(.56+.45*stains.x));
  // The limestone fines are stripped off both wheel tracks, exposing
  // packed, pale aggregate. Grass occupies the crown and the shoulders.
  float harvest=field*(1.-max(road,paving));
  float waver=0.;
  if(harvest>.001){
    vec2 band=deposit(loc*.155+1.13*stains);
    float tuft=smoothstep(-.11,.36,.74*stains.y+.75*band.x+.39*stains.x);
    waver=clamp(.30*stains.x+.237*band.y+.094*mottled,-.228,.212);
    float track=abs(vergeWidth-foot)-(.536+.207*stains.x)*vergeWidth;
    float tyre=mark(track-.5*waver,.209+.077*stains.y,max(.265,pixel));
    float crown=mark(vergeWidth-foot-waver,.132+.154*tuft,max(.444,pixel));
    float green=max(crown*(.113+.792*tuft),1.-smoothstep(-.065,.481+.27*tuft,foot+waver));
    vec3 dust=pigment*vec3(1.021,1.118,1.289);
    dust*=1.+.14*tyre-.085*tuft+.35*band.y;
    dust=mix(dust,dust*vec3(.30,.676,.352),green*(.505+.364*tuft));
    pigment=mix(pigment,dust,harvest);
  }
  vec3 up=groundUp(vP),baseN=normalize(vN);
  vec3 east=vec3(up.y,-up.x,0.);
  vec3 tangent=normalize(east-baseN*dot(east,baseN)+vec3(.00001));
  vec3 bitangent=normalize(cross(tangent,baseN));
  float crossFall=side*.015;
  float edgeBand=mark(tar-gutter+.065,.065,across);
  vec3 norm=normalize(baseN+detail*((.72-.18*wear)*(grain.x*tangent+grain.y*bitangent)
    +crossFall*drivable*(tangent*crossRoad.x+bitangent*crossRoad.y)));
  float stripe=mark(tar-gutter-.194,.043,across)*smoothstep(1.58,1.9,lane);
  float joint=mark(tar-gutter,.033,across);
  float dew=.43*uMist*exp2(-max(.0,vHeight)*.009);
  float wet=max(uWet,dew)*clamp(.41+.18*joint+.35*fillet+.397*wear-.19*mottled,.0,1.);
  // Sawn curb on wide walks, laid last after the paving was trimmed back.
  float curbBand=mark(edgeStone-.074,.076,size)*plaza*smoothstep(.0,.2,edgeStone-max(max(foot,tar),court));
  float joints=mark(abs(fract(curb/1.08)-.5)*1.08,.003,size);
  float seal=mark(edgeStone-.143,.006,size);
  vec3 kerb=mix(pigment,vec3(.246,.215,.166),.48);
  pigment=mix(pigment,kerb*(1.-.61*max(joints,seal)),curbBand);
  pigment*=mix(.81,1.,smoothstep(-.1,.386,core));
  pigment=mix(pigment,pigment*vec3(.74,1.164,1.083),cycle*central);
  float masonry=edgeBand*smoothstep(.06,.25,walk)*(1.-plaza);
  float cut=mark((fract(marker/.873)-.5)*.873,.004,along);
  pigment=mix(pigment,vec3(.289,.261,.224)*(.94+.12*mottled-.72*cut),masonry);
  float gully=(fract((marker+3.87)/18.)-.5)*18.;
  float casting=smoothstep(.47,.68,span)*smoothstep(.39,.68,walk)*(1.-plaza);
  float skip=mark(gully,.356,along)*casting;
  float dashed=mark((fract(marker/8.7)-.5)*8.7,1.143,along);
  float median=mark(radial,.045,across)*dashed*twin*smoothstep(2.17,3.19,span);
  float fleck=clamp((pigment.g-.1)*2.74,-.36,.098);
  float paint=clamp(.747+fleck+.23*mottled+.16*stains.x,.16,.97);
  pigment=mix(pigment,vec3(.474,.40,.271),max(median,stripe*(1.-skip))*(1.-plaza)*paint);
  pigment*=1.-.42*joint*(1.-plaza);
  // Cast drain against the low edge. The frame and cross-bars become
  // continuous at a distance of a few metres.
  float bed=tar-gutter-.129;
  float drain=mark(bed,.123,across)*mark(gully,.258,along)*casting;
  float metal=0.;
  float wash=mark(gully,.46,max(.44,along))*mark(bed,.216,max(.246,across))*casting;
  pigment*=1.-.272*wash;
  wet=clamp(wet+wash*.184,.0,1.);
  if(drain>.001){
    float bar=(fract(gully/.063)-.5)*.063;
    float bars=mark(bar,.013,along);
    float walls=max(mark(abs(bed)-.107,.015,across),mark(abs(gully)-.239,.017,along));
    float iron=max(walls,bars);
    float heads=mark(length(abs(vec2(bed,gully))-vec2(.111,.239)),.008,pixel);
    float edge=max(mark(abs(bed)-.091,.003,across),mark(bar-.011,.003,along));
    vec3 frame=vec3(.006,.007,.006)+iron*vec3(.067,.061,.056)*(.829+.388*mottled);
    pigment=mix(pigment,frame+(edge*.14+heads*.221)*vec3(1.,.875,.628),drain);
    metal=drain*iron;
  }
  // Drainage access is sited clear of the wheeling bands. Keep fittings
  // and markings back from intersections and unfinished segment ends.
  if(detail>.001&&halfLane>1.65&&drivable>.001&&cycle<.1){
    float path=(fract((marker+4.17)/36.)-.5)*36.;
    vec2 uv=vec2(path,side*radial-.257*twin);
    float rho=length(uv);
    if(rho<.56){
      float ring=mark(rho-.323,.028,pixel);
      float cut=mark(rho-.289,.009,pixel);
      float hatch=mark(rho,.291,pixel);
      vec2 lozenge=fract(mat2(.705,.709,-.709,.705)*uv/.044)-.5;
      float grid=mark(.044*max(abs(lozenge.x),abs(lozenge.y))-.02,.0026,pixel);
      float lugs=mark(length(vec2(abs(uv.x)-.231,uv.y)),.019,pixel);
      float guide=mark(abs(rho-.153),.007,pixel);
      float socket=mark(abs(rho-.249),.005,pixel);
      float edge=mark(abs(rho-.348),.007,pixel);
      float mask=drivable*detail*smoothstep(1.37,2.19,span);
      float iron=clamp(hatch+ring,0.,1.)*mask;
      vec3 lid=vec3(.054,.049,.041)*(.913+.76*mottled+.88*ring+.63*grid+.68*guide);
      pigment=mix(pigment,lid,iron)*(1.-mask*(.46*edge+.74*max(max(lugs,socket),cut)));
      metal=max(metal,iron);
    }
  }
  pigment*=1.-wet*.31;
  vec3 sun=dirLight(vP),eye=normalize(cameraPosition-vP);
  float light=solarAccess(vT,up,sun)*cloudVisibility(vP,uAperture,uTime)*localSunVisibility(vP,receiver);
  vec2 canopy=forestVisibilityAt(vT,vP,sun,up,litter,pixel*.43476,light);
  light*=canopy.y;
  vec3 ambient=uSkylight*.84*canopy.x;
  float incidence=max(.0,dot(norm,sun));
  vec3 col=pigment*(ambient+uFlux*(light*incidence/hPi));
  float f=.024+.28*pow(1.-clamp(dot(norm,eye),0.,1.),5.);
  float spec=pow(max(.0,dot(normalize(eye+sun),norm)),8.+17.*road+55.*wet);
  col+=f*(.31+.59*wet+.58*metal)*road*(ambient+uFlux*light*spec*.19);
  // Ceramic waymarkers on the long paved reaches remain legible at night.
  float stud=mark(abs(fract(marker/18.)-.5)*18.,.148,size);
  float rim=mark(tar-gutter-.193,.047,size);
  col+=vec3(1.,.61,.26)*uNight*(.0045*road+.249*stud*rim*road*(1.-plaza));
  vec3 lamp=vec3(1.,.502,.205)*uNight*pool;
  col+=lamp*pigment;
  float seam=max(tar,stone);
  float softEdge=.114*stains.x+.071*mottled;
  float blend=mix(smoothstep(-.16-aa,.089+aa,foot+coarse+softEdge),1.,
    smoothstep(-aa-.03,aa+.026,seam+.16*coarse));
  blend=mix(blend,smoothstep(-.232-aa,.339+aa,foot+.92*waver+coarse),harvest);
  // Premultiplication lets a pool of light brighten the grass beyond a
  // stone path and the object base darken the existing terrain underneath.
  vec3 scatter=vec3(.0);
  if(pool>.0001&&blend<.999){
    vec3 turf=textureGrad(tTrail,loc*.84,dx*.84,dy*.84).rgb*vec3(.309,.663,.328);
    scatter=lamp*mix(turf,vec3(.105,.159,.059),.21)*.72*exp(-dist*uExtinction*1.3);
  }
  vec3 shaded=mix(scatter,lightThroughAir(col,vP),blend)*(1.-shade);
  gl_FragColor=vec4(shaded,blend+(1.-blend)*shade)*surfaceFade;
}
`;

function tex(survey){
  const array=new Uint32Array(survey.xy.buffer);
  const map=new T.DataTexture(array,cols,array.length/(4*cols),T.RGBAIntegerFormat,T.UnsignedIntType);
  map.name='Paths and doorways • ©swisstopo';
  map.needsUpdate=true;
  return map;
}
const labels=[
  ['Upland path','gravel'],['Valley streets','concrete'],
  ['Canal greenway','concrete'],['Public path','tile'],['Bridge approach','tile'],
  ['Front walk','tile'],['Garden path','gravel']
].map(([title,surface])=>({title,surface,zone:'street'}));

export async function streets(app,group,routes){
  const {land:{ground,height},depot}=app;
  const uniforms={...ground.parts[0].mesh.material.uniforms,uReach:{value:0},uHills:{value:0},uWet:app.rig.uniforms.uWet};
  for(const [alias,id] of [['Trail','trail'],['Asphalt','asphalt'],['Paver','paving']]){
    uniforms['t'+alias]={value:depot.field.texture(id)};
    uniforms['n'+alias]={value:depot.field.texture(id,'n')};
  }
  const map=await readSurvey(routes,app.land.ceiling?.supports?.plan);
  const curb=kerbs(app,group,map);
  uniforms.uSurvey={value:tex(map)};
  uniforms.uStrokesBegin={value:map.addresses.length/4};
  const base=ground.parts[0];
  const max=ground.parts.reduce((sum,p)=>sum+p.tile.count,0);
  function strip(distant){
    const vertex=base.mesh.material.vertexShader;
    const mat=new T.ShaderMaterial({
      name:'Surveyed paths',vertexShader:distant?vertex.replace(leaseVertex,'').replace(leaseSample,''):vertex,
      fragmentShader:distant?remote:decal,
      defines:distant?{DISTANT_PATH:1}:{},
      uniforms,transparent:true,premultipliedAlpha:true,depthWrite:false,depthFunc:T.EqualDepth
    });
    if(!distant)ground.receiveLeases?.(mat);
    const g=new T.InstancedBufferGeometry();
    g.setAttribute('position',base.g.attributes.position);g.setIndex(base.g.index);
    const tile=new T.InstancedBufferAttribute(new Float32Array(max*3),3).setUsage(T.DynamicDrawUsage);
    g.setAttribute('tile',tile);g.instanceCount=0;
    const mesh=new T.Mesh(g,mat);
    mesh.name=distant?'Public ways • farm lanes':'Public ways • paths and greenways';
    mesh.frustumCulled=false;
    mesh.renderOrder=distant?-2.1:-2;mesh.matrixAutoUpdate=false;group.add(mesh);
    const pass={mesh,g,tile,n:0,tail:max,total:0};
    // Reflections see every occupied tile. The main pass only touches
    // the contiguous prefix inside its padded frustum.
    mesh.onBeforeRender=(r,s,camera)=>{g.instanceCount=camera===app.camera?pass.n:pass.total};
    return pass;
  }
  const near=strip(false),far=strip(true),strips=[near,far];
  const p=new T.Vector3(),old=new T.Vector3(1e7,0,0);
  const frustum=new T.Frustum(),sphere=new T.Sphere(),vp=new T.Matrix4(),orientation=new T.Quaternion();
  const versions=ground.parts.map(()=>-1);
  let reach,aspect=-1,zoom=-1;
  function setQuality(q){
    curb.setQuality(q);
    reach=[4920,5290,6190,7700][q];uniforms.uReach.value=[616,918,1380,1760][q];uniforms.uHills.value=reach;old.x=1e7;
  }
  function update(camera){
    curb.update(camera);
    if(old.distanceToSquared(camera.position)<2.25&&aspect===camera.aspect&&zoom===camera.fov&&
       Math.abs(orientation.dot(camera.quaternion))>.99996&&
       ground.parts.every((s,j)=>versions[j]===s.tile.version))return;
    old.copy(camera.position);
    orientation.copy(camera.quaternion);aspect=camera.aspect;zoom=camera.fov;
    vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(vp,camera.coordinateSystem,camera.reversedDepth);
    toSHZ(old,p);
    for(const pass of strips){pass.n=0;pass.tail=max;}
    if(p.y<reach+562){
      // A unit of arc on the chart is worth less close to the axis.
      // The chord is at least 2/pi times the corresponding arc within
      // half a revolution. Include the highest terrain in this bound.
      const metric=(2/Math.PI)**2*(R-p.y)*(R-562)/(R*R);
      for(let j=0;j<ground.parts.length;j++){
        const part=ground.parts[j];
        versions[j]=part.tile.version;
        const a=part.tile.array;
        for(let i=0;i<3*part.g.instanceCount;i+=3){
          const x=a[i],z=a[i+1],w=a[i+2];
          const s=C*(x+w*.5-.5),b=L*(z+w*.5-.5);
          const right=Math.max(0,Math.abs(wrap(s-p.x,C))-C*w*.5);
          const up=Math.max(0,Math.abs(b-p.z)-L*w*.5);
          if(right*right*metric+up*up>reach*reach)continue;
          toXYZ(s,height(s,b),b,sphere.center);
          const d=old.distanceTo(sphere.center);
          sphere.radius=15942*w+2.+.031*d;
          if(d>reach+sphere.radius)continue;
          const local=d<=uniforms.uReach.value+sphere.radius;
          const distant=d>=uniforms.uReach.value*.62-sphere.radius;
          if(!touches(map,x,z,w,w>=1/2048,!local))continue;
          const visible=frustum.intersectsSphere(sphere);
          if(local)near.tile.setXYZ(visible?near.n++:--near.tail,x,z,w);
          if(distant)far.tile.setXYZ(visible?far.n++:--far.tail,x,z,w);
        }
      }
    }
    for(const pass of strips){
      const {tile,n,tail,g,mesh}=pass;
      if(tail<max)tile.array.copyWithin(n*3,tail*3);
      g.instanceCount=n;pass.total=n+max-tail;mesh.visible=pass.total!==0;
      if(pass.total){
        tile.clearUpdateRanges();tile.addUpdateRange(0,pass.total*3);tile.needsUpdate=true;
      }
    }
  }
  app.world.places.push({describe(p){
    if(Math.abs(p.y-height(p.x,p.z))>.13)return null;
    return labels[streetAt(map,p.x,p.z)]??notices[app.land.city?.parcel?.frontages?.at(p.x,p.z)]??null;
  }});
  setQuality(app.settings.tier);
  return {mesh:near.mesh,g:near.g,remote:far.g,map,curb,update,setQuality};
}
