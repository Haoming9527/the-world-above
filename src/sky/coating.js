import {sheetSize,charts} from './exposure.js';

const chart=id=>'vec3('+charts[id].map(x=>x.toFixed(1)).join(',')+')';

// Per-corner metric coordinates. Values come from the same box faces as
// the transport solve. All stamp and seam widths in the fragment stage
// are metres. A local atlas sample stays attached to the actual hardware.
const shared=/*glsl*/`
uniform vec4 sDatum,sWalk,sSpan;
varying vec4 vStamp;
varying vec4 vPlate;
`;
export const vertexHeader=/*glsl*/`${shared}
vec2 coatingUV(vec3 chart,vec2 q){return (chart.xy+chart.z*q)/${sheetSize.toFixed(1)};}
float batchNumber(vec3 p){
  vec3 a=fract(p*vec3(.131,.217,.573));
  return fract(dot(a,a.yzx+9.13));
}
`;

export const vertexBody=/*glsl*/`
  vec3 center=m[3].xyz;
  vStamp=vec4(0.,0.,0.,batchNumber(center));
  vPlate=vec4(0.);
  bool link=finish.z>.5&&finish.x<.5&&finish.w>.5;
  if(link){
    // A Yard rod has radius .5 before scaling. Its spare fourth component
    // reads as 1. The commissioned material is defined by the instance.
    vSpec=vec4(0.,1.,1.,0.);
    vTint=instanceColor;
    vRadius=1.;
    vPanel=uv*vec2(span.x*3.14159,span.y);
  }
  if(finish.z>.5){
    bool cap=abs(normal.y)>.5;
    vPlate=vec4(span.x*6.2831853,span.y,span.x,cap?3.:2.);
    if(link)vPlate=vec4(span.x*3.14159,span.y,.5*span.x,cap?6.:5.);
    else if(facing.x>=0.)vPlate.w=1.;
  }else{
    bool side=abs(normal.x)>.5,top=normal.y>.5;
    vec2 size=vec2(side?span.z:span.x,abs(normal.y)>.5?span.z:span.y);
    vPlate.xy=size;
    // Use local metric coordinates to insulate the charts from long-range
    // camera and cylindrical world rounding. Caps run from -Z to +Z.
    vec3 q=(position+.5)*span;
    vec3 locks=vec3(0.);
    vec2 loc=q.xz;
    if(top&&type>5.5){
      locks=type<6.5?${chart("deck")}:(type>7.5?${chart("terminal")}:${chart("roof")});
      vStamp.z=type<6.5?1.:2.;
    }else if(type>4.5&&type<5.5){
      if(abs(span.x-18.09)<.008&&abs(normal.y)<.5){
        loc=vec2(side?q.z:q.x,q.y);
        locks=side?(normal.x<0.?${chart("west")}:${chart("east")}):
          (normal.z<0.?${chart("north")}:${chart("south")});
        vStamp.z=3.;
      }else if(top&&abs(min(span.x,span.z)-1.62)<.008){
        // Reflect paired leaves into the appropriate hinge or latch chart.
        vec3 vertical=normalize(m[1].xyz);
        vec3 tangent=vec3(vertical.y,-vertical.x,0.);
        vec3 delta=center-sDatum.xyz;
        vec2 origin=vec2(dot(delta,tangent),delta.z);
        bool across=span.x>span.z;
        if(across)origin=origin.yx;
        bool inner=abs(origin.x)<(across?6.823:6.566);
        vec2 offset=across?position.zx:position.xz;
        loc=(offset*sign(origin)+.5)*vec2(1.62,4.372);
        locks=across?(inner?${chart("broadDogs")}:${chart("broadHinges")}):
          (inner?${chart("dogs")}:${chart("hinges")});
        vStamp.z=4.;
      }else if(top&&abs(span.y-.082)<.006&&span.x>7.8)vStamp.z=6.;
    }else if(type<.5){
      if(normal.z<-.5&&abs(span.x-1.58)<.006&&abs(span.y-2.405)<.006){
        locks=${chart("door")};loc=q.xy;vStamp.z=5.;
      }else if(normal.z<-.5&&abs(span.x-1.19)<.006&&abs(span.y-1.612)<.006){
        locks=${chart("motor")};loc=q.xy;vStamp.z=5.;
      }else if(top&&abs(span.y-.46)<.008&&sWalk.w>0.&&distance(center,sWalk.xyz)<.25){
        vStamp.z=7.;
      }else if(top&&abs(span.x-38.4)<.008&&abs(span.z-39.)<.008)vStamp.z=8.;
      else if(abs(span.y-1.781)<.008||abs(span.y-2.325)<.008)vStamp.z=9.;
      else if(normal.z<-.5&&abs(span.x-.379)<.003&&abs(span.y-.456)<.003)vStamp.z=10.;
      else if(normal.z<-.5&&abs(span.x-.169)<.004&&abs(span.y-.263)<.004)vStamp.z=11.;
    }
    vStamp.xy=coatingUV(locks,loc);
  }
`;

export const fragmentHeader=/*glsl*/`${shared}
uniform sampler2D sSky,sPaint,sOxide,sScuff,sMicro;
uniform vec4 sEntry[4],sBase,sSocket,sBranch[2],sPin[2];
uniform vec3 sJamb[4],sHeight[4],sPosts[2];
uniform float sLength,sReady;

float rimDistance(vec2 q,vec2 dim){
  vec2 d=abs(q)-dim;
  return length(max(d,0.))+min(max(d.x,d.y),0.);
}
// Coverage follows the projected footprint. A grazing view of the narrow
// longitudinal seam should not erase a resolved transverse joint.
float stroke(float d,float r,float footprint){
  float a=max(.00025,footprint*.54);
  return (1.-smoothstep(r-a,r+a,abs(d)))*min(1.,r/a);
}
float grime(float d,float span){
  float a=max(0.,d)/span;
  return 1./(1.+a*a);
}
float bead(float d,float width,float blur){
  float a=d/width;
  return a*max(0.,1.-a*a)*max(0.,1.-blur/(3.*width));
}
vec2 phase(vec2 p,vec2 pitch){return p-pitch*round(p/pitch);}
float lineOfBolts(float p,float pitch,float x,float first,float last){
  float z=clamp(round((p-first)/pitch),0.,last)*pitch+first;
  return length(vec2(p-z,x));
}

// Nearest point on the sheared cylinder at this exact deck height.
float mastGap(vec3 p,int i){
  vec4 foot=facingFoot[i],head=facingHead[i];
  vec3 rise=head.xyz-foot.xyz,v=p-foot.xyz,up=groundUp(foot.xyz);
  float t=clamp(dot(v,up)/max(.01,dot(up,rise)),0.,1.);
  return length(v-t*rise)-mix(foot.w,head.w,t);
}
vec3 crossbeam(vec3 p){
  vec3 v=p-sWalk.xyz,a=sSpan.xyz,n=groundUp(sWalk.xyz);
  return vec3(dot(v,cross(n,a)),dot(v,n),dot(v,a));
}
vec3 deckSpace(vec3 p){
  vec3 v=p-sDatum.xyz,n=groundUp(sDatum.xyz);
  return vec3(dot(v,vec3(n.y,-n.x,0.)),dot(v,n),v.z);
}
// Analytic contacts at four real hatch reveals. Use both the height and
// the local normal because the wall is inclined relative to the slab.
vec3 reveal(vec3 p,int i){
  vec3 v=p-sEntry[i].xyz;
  vec2 q=vec2(dot(v,sJamb[i]),dot(v,sHeight[i]));
  float d=abs(dot(v,cross(sJamb[i],sHeight[i])));
  vec2 dim=vec2(sEntry[i].w,i<2?.985:1.255);
  float limit=i<2?.24:.41;
  float edge=rimDistance(q,dim);
  float hood=abs(q.x)-dim.x-.1;
  float back=1.-smoothstep(limit-.07,limit,d);
  float trim=grime(edge,.086);
  float canopy=grime(max(0.,hood),.084)*grime(abs(q.y-dim.y)-.061,.345);
  float side=grime(abs(hood),.036)*grime(max(0.,dim.y-q.y),.82);
  float ledge=grime(abs(q.y+dim.y),.162)*grime(abs(q.x)-dim.x,.122);
  side*=1.-smoothstep(.03,.16,q.y-dim.y);
  return vec3(max(.53*trim,.432*canopy),side,max(trim,ledge))*back;
}

// The barrel casts an elliptical shadow on its receiving plate. Construct
// the finite interval and use the same solar image as the opposed shafts.
float receiverSun(vec3 p,vec3 ray,float pixel){
  vec3 normal=groundUp(sDatum.xyz),axis=sSocket.xyz;
  vec3 delta=p-sDatum.xyz-5.*normal;
  float v=dot(ray,axis),u=dot(delta,axis);
  vec3 d=ray-v*axis,q=delta-u*axis;
  float inv=1./max(.00001,abs(v));
  float start=max(0.,-u*inv),end=max(start,(sLength-u)*inv);
  if(v<0.){start=max(0.,(u-sLength)*inv);end=max(start,u*inv);}
  float t=clamp(-dot(q,d)/max(.00001,dot(d,d)),start,end);
  float rim=max(length(q+t*d)-sSocket.w,max(-u-v*t,(u+v*t)-sLength));
  float span=.004625*distance(uAperture,vec3(0.,55.6,0.));
  float blur=max(.007,pixel*.52)+span*t/max(1.,distance(uAperture,p)-t);
  return smoothstep(-blur,blur,rim);
}
float branchGap(vec3 p,int i){
  vec3 q=p-sBranch[i].xyz;
  float t=clamp(dot(sPin[i].xyz,q),0.,sPin[i].w);
  return length(q-t*sPin[i].xyz)-sBranch[i].w;
}
float socketGap(vec3 p){
  vec3 delta=p-sDatum.xyz-5.*groundUp(sDatum.xyz);
  return length(delta-dot(delta,sSocket.xyz)*sSocket.xyz)-sSocket.w;
}

// Rolled steel. The lozenges alternate by ninety degrees. Only the proud
// facets polish under traffic. Integrate subpixel treads before they alias.
float pressed(vec2 p,float px,inout vec2 slope){
  float filterWidth=1.-smoothstep(.006,.033,px);
  vec2 local=vec2(p.x+p.y,p.y-p.x)*.70710678;
  vec2 tile=round(local/.052),v=local-.052*tile;
  float orientation=mod(tile.x+tile.y,2.);
  if(orientation>.5)v=v.yx;
  vec2 z=v/vec2(.021,.0058);
  float d=abs(z.x)+abs(z.y);
  float rim=1.-smoothstep(.69,1.09,d);
  vec2 b=sign(z)*vec2(.126,.501)*smoothstep(.25,.56,d);
  if(orientation>.5)b=b.yx;
  slope+=vec2(b.x-b.y,b.y+b.x)*.70710678*rim*filterWidth;
  return mix(.072,rim,filterWidth);
}
vec3 seams(vec2 q,vec2 pitch,vec2 dp,inout vec2 slope){
  vec2 d=phase(q,pitch);
  float j=max(stroke(d.x,.007,dp.x),stroke(d.y,.007,dp.y));
  slope+=vec2(bead(d.x,.024,dp.x),bead(d.y,.024,dp.y))*.39;
  float wash=max(grime(abs(d.x),.055),grime(abs(d.y),.055));
  // A washer on each side of a removable cover, one bolt per panel end.
  vec2 off=abs(d)-vec2(.051,.072);
  float head=stroke(length(off),.015,max(dp.x,dp.y));
  slope+=head*off*17.;
  return vec3(j,wash,head);
}
`;

export const whenDistant=/*glsl*/`
  float proximity=sReady*(1.-smoothstep(87.,159.,length(vView)));
  bool yard=vPlate.w>4.5;
  bool concrete=kind>.5&&kind<1.5;
  if(proximity<1.||concrete||lens>.5){
`;
export const endDistant='  }\n';

export const fragmentBody=/*glsl*/`
  if(proximity>.00001&&lens<.5&&!concrete){
    float shape=vPlate.w,tag=vStamp.z;
    float facingUp=dot(normal,up);
    float horizontal=abs(facingUp),vertical=1.-horizontal;
    bool sheet=shape<.5,profile=shape>.5&&shape<1.5;
    bool cap=(shape>2.5&&shape<3.5)||shape>5.5;
    bool mast=kind>1.5&&kind<2.5;
    bool tread=(tag>.5&&tag<1.5)||(tag>6.5&&tag<7.5);
    bool roof=tag>1.5&&tag<2.5;
    bool cover=tag>3.5&&tag<4.5;
    bool casing=tag>2.5&&tag<3.5;
    bool receiver=tag>5.5&&tag<6.5;
    bool zinc=kind>2.5&&kind<3.5;
    if(zinc&&vTint.r>1.34*vTint.g)zinc=false;
    float grain=vStamp.w;
    vec2 pos=p;
    if(cap)pos=(p/vPlate.xy-.5)*(2.*vPlate.z);
    vec2 origin=vec2(0.);
    float radial=0.,azimuth=0.;
    if(profile&&sBase.x>0.){
      int j=distance(vP,facingFoot[0].xyz)<distance(vP,facingFoot[1].xyz)?0:1;
      vec3 foot=facingFoot[j].xyz,h=groundUp(foot);
      vec3 q=vP-foot;
      origin=vec2(dot(q,vec3(h.y,-h.x,0.)),q.z);
      radial=length(origin);azimuth=atan(origin.x,origin.y)-sBase[j+1];
      if(horizontal>.6)pos=origin;
    }
    vec2 delta=max(vec2(.0001),fwidth(pos));
    float pixel=max(delta.x,delta.y);
    float resolved=1.-smoothstep(.05,.245,pixel);
    vec2 extent=vPlate.xy;
    vec2 reliefSlope=vec2(0.);
    float accessibility=vSpec.y;
    float covered=0.,washed=0.,cavity=0.,openRain=max(0.,facingUp);
    float polished=0.,scrape=0.,bevel=0.,cut=0.,debris=0.,wayfinding=0.;
    vec3 coat=vTint;
    float gloss=.554,conduct=0.,sun=1.;
    vec2 jitter=vec2(.135,.316)+grain*vec2(.671,.271);
    vec2 course=pos*vec2(.128,.112)+jitter;
    // The principal noise bands are from a CC0 steel survey. Read the
    // rough paint inside its original seams. Joinery is set out below.
    vec2 region=fract(course);
    vec2 panelUV=vec2(.302+.398*region.x,.098+.749*region.y);
    vec2 dx=dFdx(course)*vec2(.398,.749),dy=dFdy(course)*vec2(.398,.749);
    vec3 pigment=textureGrad(sPaint,panelUV,dx,dy).rgb;
    vec2 scuff=textureGrad(sScuff,panelUV,dx,dy).rg-.5;
    float micro=textureGrad(sMicro,panelUV,dx,dy).g;
    float blend=smoothstep(.014,.137,min(min(region.x,1.-region.x),min(region.y,1.-region.y)));
    float flecks=clamp((pigment.g-.09488)*8.1,-.28,.31)*blend;
    vec2 original=pos*(1./2.2)+jitter;
    vec3 oxide=texture2D(sOxide,original).rgb;
    vec3 dust=texture2D(sOxide,mat2(.051,.073,-.073,.051)*pos+jitter).rgb;
    float pores=clamp((oxide.r-.258)*2.47,-.38,.46);
    float wind=clamp((dust.g-.0768)*6.25,-.252,.353);
    vec2 sand=texture2D(apronNormal,original*2.2).xy-.50196;
    // Integrate runoff over the depth of a panel. The vertical scale is
    // much longer than the horizontal scale. Recessed corners stay damp.
    vec2 streak=pos*vec2(.265,.031)+jitter;
    float track=texture2D(sOxide,streak).r;
    float narrow=texture2D(sOxide,streak*vec2(3.18,1.1)).g;
    float stain=clamp(.45+(.258-track)*5.+(.077-narrow)*9.,0.,1.);
    float tail=smoothstep(.17,.87,stain);
    float saltTrace=clamp(.45+pores+wind+.7*flecks,.02,1.);
    vec2 edge=max(vec2(0.),extent*.5-abs(pos));
    float nearestEdge=min(edge.x,edge.y);

    if(tag>.5&&tag<5.5){
      vec3 f=texture2D(sSky,vStamp.xy).rgb;
      // Sky visibility and local bounce are separate from the directional
      // solar atlas. A sealed corner still receives diffuse return.
      float localSky=.147+.667*f.r+.186*f.g;
      accessibility*=localSky;
      covered=1.-clamp(f.r,0.,1.);
      openRain=f.b;
      cavity=max(0.,1.-f.g);
      // Long-range occlusion of a vertical wall does not imply corrosion.
      // The tightness of an exposed crevice governs the trapped grit.
      debris+=(.119*covered+.56*cavity)*(.37+.63*saltTrace);
      cut=max(cut,.54*smoothstep(.36,.85,cavity));
    }
    if(sSocket.w>0.&&tag>.5&&tag<6.5&&dot(normal,l)>0.)
      sun=receiverSun(vP,l,pixel);

    if(sheet){
      // A rolled edge catches light along the actual physical part. Use
      // the source normal of each face so easing also works at end caps.
      float radius=clamp(min(extent.x,extent.y)*.072,.0025,.013);
      reliefSlope+=.71*sign(pos)*vec2(stroke(edge.x,radius,delta.x),stroke(edge.y,radius,delta.y));
      bevel=grime(nearestEdge,radius*1.4)*resolved;
      scrape=bevel*smoothstep(.44,.93,saltTrace);
    }
    if(mast){
      int j=vSpec.w>1.5?0:1;
      float y=pos.y;
      vec3 span=facingHead[j].xyz-facingFoot[j].xyz;
      vec3 baseUp=groundUp(facingFoot[j].xyz);
      float shear=dot(span,normalize(cross(baseUp,normal)))/max(1.,dot(baseUp,span));
      float row=floor((y-.27)/6.);
      float reach=6.-mod(y-.27,6.);
      float stagger=1.905*mod(row,2.);
      vec2 loc=vec2(pos.x+stagger,y-.27);
      vec2 width=vec2(3.81,6.);
      vec2 weld=phase(loc,width);
      float seam=max(stroke(weld.x,.012,delta.x),stroke(weld.y,.017,delta.y));
      float beadBase=max(grime(abs(weld.x),.043),grime(abs(weld.y),.061));
      float pass=fleck(floor(loc/width)+grain);
      float steelLine=1.-smoothstep(5.722,5.766,y);
      float edgeBand=stroke(y-5.75,.035,delta.y);
      vec2 stream=vec2(pos.x+reach*shear,y);
      float saltBand=clamp((.32-texture2D(sOxide,stream*vec2(.46,.025)+jitter).r)*5.526+.23,0.,1.);
      float drain=.67*saltBand+.23*stain+.1*saltTrace;
      float channel=grime(abs(weld.x),.064);
      float wick=grime(reach,1.46)*drain;
      float joint=grime(abs(weld.y),.21)*tail;
      float paintRun=grime(max(0.,5.75-y),1.28)*step(y,5.75)*saltBand;
      float boot=grime(y,.61);
      float returns=grime(y,.109);
      coat*=mix(vec3(1.),vec3(.215,.233,.24),steelLine);
      coat*=vec3(1.023,1.018,.991)*(.97+.093*pass+.4*flecks+.52*wind+.137*pores);
      coat*=1.-.174*channel*drain-.169*beadBase-.244*seam-.148*edgeBand;
      coat*=1.-.143*joint-.279*wick-.256*paintRun-.081*drain;
      washed+=.165*boot+.21*returns+.132*joint+.061*paintRun;
      debris+=.37*returns*saltTrace;
      gloss=.41+.078*pass+.079*steelLine+.086*drain+.082*beadBase;
      reliefSlope+=vec2(bead(weld.x,.027,delta.x),bead(weld.y,.036,delta.y))*.524;
      accessibility*=1.-.39*boot-.14*returns;
      if(sWalk.w>0.){
        vec3 q=crossbeam(vP);
        float spanEdge=max(abs(q.x)-sWalk.w*1.13,abs(q.z)-sSpan.w);
        float d=max(abs(q.y+.23)-.227,spanEdge);
        float lip=grime(d,.248);
        float upper=grime(max(spanEdge,q.y),.88)*step(-.448,q.y);
        float below=grime(max(spanEdge,abs(q.y+1.9)-1.73),.52)*step(q.y,-.443);
        accessibility*=1.-max(.51*lip,.24*upper)-.207*below;
        debris+=.285*lip+.155*below*tail;
        washed+=.239*upper*stain;
      }
      for(int i=0;i<2;i++){
        int id=j+2*i;
        if(sEntry[id].w>.1&&distance(sEntry[id].xyz,vP)<4.6){
          vec3 detail=reveal(vP,id);
          accessibility*=1.-detail.x;
          debris+=detail.y*(.152+.17*tail)+detail.z*.21;
        }
      }
    }else if(tread){
      // Occupied plates are cleaned along the service line. The hem and
      // fastener wells trap abrasive grit outside the normal walking path.
      bool onBridge=tag>6.5;
      vec2 work=pos;
      float distanceToWall=0.,walk=0.,toe=0.;
      if(onBridge){
        vec3 q=crossbeam(vP);
        float shell=min(mastGap(vP,0),mastGap(vP,1));
        float railGap=abs(abs(q.x)-sWalk.w);
        distanceToWall=shell;
        vec3 posts=sPosts[int(step(0.,q.x))];
        float along=lineOfBolts(q.z,posts.y,railGap,posts.x,posts.z);
        float bolt=grime(along-.077,.09);
        float skirting=grime(railGap,.152);
        float throat=grime(shell,.221);
        float horizon=grime(shell,2.4);
        toe=max(skirting,bolt);
        walk=grime(abs(q.x)-.427,.82);
        accessibility*=1.-.48*throat-.289*horizon;
        accessibility*=1.-.39*skirting-.288*bolt;
        debris+=.28*throat+.112*horizon+.19*skirting+.29*bolt;
        washed+=.29*bolt*saltTrace;
        // Mast and floor meet at their exact horizontal section, even
        // when one foot has been shifted away from a buried crossing.
        work=vec2(q.x,-q.z);
        coat=mix(coat,vec3(.098,.117,.124),.41);
      }else{
        vec2 q=vec2(pos.x,-pos.y);
        distanceToWall=rimDistance(q,vec2(9.045,9.545));
        float along=abs(q.y+10.76);
        float threshold=length((q-vec2(4.01,-9.914))*vec2(.91,.51));
        walk=max(grime(along-.29,.67)*grime(abs(q.x)-5.2,.87),grime(threshold,.94));
        walk=max(walk,grime(length(q-vec2(-5.76,-9.98)),.7));
        // Keep clear of the personnel door's actual swing and the last
        // ladder rung. The wear track crosses this line at both corners.
        vec2 hinge=vec2(q.x-3.184,-q.y-9.967);
        vec2 feet=vec2(q.x+5.76,-q.y-9.951);
        float front=step(.043,hinge.x)*step(.024,hinge.y);
        float swing=stroke(length(hinge)-1.735,.026,pixel)*front;
        float leaf=stroke(hinge.x,.026,delta.x)*step(.024,hinge.y)*step(hinge.y,1.733);
        float boundary=max(abs(feet.x)-.76,feet.y-1.158);
        float ladder=stroke(boundary,.027,pixel)*step(.01,feet.y);
        wayfinding=max(max(swing,leaf),ladder);
        toe=grime(nearestEdge-.07,.37);
        washed+=.167*grime(distanceToWall,.25);
        debris+=.26*toe*(.43+.57*tail);
      }
      vec2 pitch=extent/round(extent/vec2(onBridge?3.44:4.03,1.624));
      vec2 setout=work+extent*.5;
      vec3 stud=seams(setout,pitch,delta,reliefSlope);
      float strip=pressed(work,pixel,reliefSlope);
      float replaced=fleck(floor(setout/pitch)+grain);
      float flux=clamp(walk*(.72+flecks+.48*saltTrace),0.,1.);
      coat*=vec3(1.012,1.008,.997)*(.886+.142*replaced+.243*flecks+.54*wind+.14*pores);
      coat*=1.-.47*stud.x-.119*stud.y+.25*stud.z+.112*flux+.41*strip;
      float traffic=clamp(.972+pores+flecks-.31*flux-.737*stud.x,0.,1.);
      coat=mix(coat,vec3(.506,.29,.089),.81*wayfinding*traffic);
      float slip=grime(abs(nearestEdge-.291),.18);
      float gutter=stroke(nearestEdge-.293,.037,pixel);
      if(!onBridge){
        float rib=stroke(phase(work,vec2(.051)).x,.008,delta.x);
        if(edge.x<edge.y)rib=stroke(phase(work,vec2(.051)).y,.008,delta.y);
        coat*=1.-.103*slip-gutter*(.605-.187*rib);
        debris+=.208*slip*saltTrace;
      }
      debris+=.12*stud.y+.186*toe*(.36+.64*saltTrace);
      polished=max(strip*.35,flux*.76);
      gloss=.592-.069*flux-.164*strip;
      conduct=.314+.061*strip;
      reliefSlope+=sand*.491;
    }else if(zinc){
      // Unpainted galvanized surfaces develop a diffuse grey patina.
      // Sheltered underfaces stay smoother than exposed, washed faces.
      float end=sheet?nearestEdge:cap?abs(length(pos)-vPlate.z):min(pos.y,extent.y-pos.y);
      float seam=grime(end,.029);
      float catchment=clamp(.36+.52*facingUp+.4*pores,.0,1.);
      float exposed=sheet?0.:smoothstep(.36,.68,extent.y);
      coat*=vec3(1.018,1.011,.992)*(.988+.295*pores+.328*flecks+.46*wind-.193*seam);
      polished=max(0.,facingUp)*exposed*.53;
      gloss=.506+.088*catchment-.069*exposed;
      conduct=.49+.127*exposed-.134*catchment;
      washed+=.19*seam*tail;
      if(!cap&&!sheet){
        float rim=grime(min(pos.y,extent.y-pos.y),min(.16,vPlate.z*.92));
        accessibility*=1.-.26*rim;
        if(extent.y>1.8){
          float splice=stroke(phase(pos,vec2(1.,6.)).y,.009,delta.y);
          coat*=1.-.43*splice;
        }
      }
    }else if(sheet){
      vec2 pitch=extent/max(vec2(1.),ceil(extent/vec2(2.66,2.984)));
      float tall=step(2.85,extent.y);
      float broad=step(2.85,extent.x);
      if(casing)pitch.y=extent.y;
      if(roof)pitch=extent/vec2(11.,10.);
      if(cover)pitch=extent;
      if(receiver)pitch=extent/vec2(sDatum.w>1.5?4.:2.,1.);
      bool shoulder=tag>7.5&&tag<8.5;
      if(shoulder)pitch=vec2(extent.x*.25,7.04);
      vec2 setout=pos+extent*.5;
      // Cross-plate ends follow the diaphragm centres below. Each staggered
      // transverse joint terminates against the adjacent stiffener.
      if(shoulder){
        setout.y=pos.y+3.52;
        setout.x+=.5*pitch.x*mod(floor(setout.y/pitch.y),2.);
      }
      vec2 gap=phase(setout,pitch);
      vec2 sharp=abs(gap);
      vec2 join=vec2(stroke(gap.x,.009,delta.x),stroke(gap.y,.013,delta.y));
      float lap=max(join.x,join.y);
      float hem=max(grime(sharp.x,.067),grime(sharp.y,.082));
      float upper=.5*extent.y-pos.y;
      float threshold=grime(.5*extent.y+pos.y,.196);
      float crown=grime(upper,.326);
      float channel=grime(sharp.x,.097);
      float width=max(extent.x,extent.y);
      float unit=smoothstep(.35,1.84,width);
      float press=fleck(floor(setout/pitch)+grain);
      float joinery=cover?.53:max(max(tall,broad),max(step(.53,extent.x),step(.82,extent.y))*.47);
      if(min(extent.x,extent.y)<.118)joinery*=.17;
      if(shoulder)joinery*=.65;
      if(receiver&&sSocket.w>0.)joinery*=smoothstep(.222,.28,socketGap(vP));
      if(casing||roof||receiver||cover){
        vec3 bolt=seams(setout,pitch,delta,reliefSlope);
        vec2 nearest=abs(gap)-vec2(.051,.072);
        float halo=grime(length(nearest),.037);
        float trailing=grime(abs(nearest.x),.026)*grime(upper-.07,.398);
        float water=vertical*(.67+.33*tail)*trailing;
        coat*=1.-.285*halo+.56*bolt.z;
        washed+=.158*halo+.27*water;
        scrape+=.37*bolt.z;
        debris+=.17*halo+.22*water;
        if(casing){
          float apron=stroke(upper-3.535,.013,delta.y);
          float skirt=step(3.535,upper);
          coat*=1.-.137*skirt-.37*apron;
          reliefSlope.y+=.21*bead(upper-3.535,.033,delta.y);
        }
      }
      if(shoulder){
        // Horizontal shoulder of the casting. The carrier box is 21 x
        // 32 m. Its overhang is 2.55 m high above this lower shoulder.
        vec2 q=vec2(pos.x,-pos.y);
        float sill=rimDistance(q,vec2(10.5,16.));
        float rim=grime(sill,.44);
        vec3 crown=vec3(normal);
        vec2 fall=vec2(dot(l,vec3(crown.y,-crown.x,0.)),l.z)/max(.035,dot(l,normal));
        vec2 shadow=deckBox(q,vec2(10.5,16.),2.55,fall,pixel+.025);
        sun=min(sun,shadow.y);
        accessibility*=1.-.37*rim-.27*grime(sill,2.4);
        vec3 rivet=seams(setout,pitch,delta,reliefSlope);
        float shadowLine=grime(abs(q.y-1.9),1.87)*step(10.41,abs(q.x));
        vec2 rimDrain=vec2(abs(q.x)-18.646,abs(q.y)-18.951);
        float dripEdge=stroke(max(rimDrain.x,rimDrain.y),.057,pixel);
        debris+=.247*rim+.13*hem+.058*saltTrace+.13*dripEdge+.086*shadowLine;
        accessibility*=1.-.158*shadowLine;
        coat*=(.887+.18*wind+.206*flecks+.212*rivet.z)*(1.-.281*dripEdge);
      }
      if(receiver&&sSocket.w>0.){
        float d=socketGap(vP);
        float toe=grime(d,.15);
        float rim=grime(d,.65);
        float skirt=grime(d,2.16);
        float weld=stroke(d-.039,.023,pixel);
        float join=stroke(d-.241,.012,pixel);
        float inside=1.-smoothstep(.216,.249,d);
        coat*=1.-.14*toe+.31*weld-.42*join+.169*inside;
        debris+=.25*rim+.18*toe+.135*join;
        accessibility*=1.-.38*toe-.216*rim-.275*skirt;
        washed+=.24*toe*saltTrace;
        cut=max(cut,toe*.4);
      }
      float catchment=vertical*(.51+.49*tail);
      float shelter=tag>2.5&&tag<5.5?.174+.826*openRain:tag>8.5?.48:1.;
      float drip=(.131*stain+.196*tail)*grime(upper,1.416)*shelter;
      float perimeter=grime(nearestEdge,.115);
      float settling=horizontal*(.34+.66*saltTrace);
      float weak=horizontal*.164*hem+catchment*(drip+.099*channel);
      float bounds=grime(nearestEdge,.035);
      // A milder pressure line follows the gasket of an access door.
      if(tag>8.5&&tag<9.5){
        float seal=stroke(nearestEdge-.047,.005,pixel);
        coat*=1.-.228*seal-.122*bounds-.27*crown-.179*threshold;
        accessibility*=1.-.13*perimeter-.31*crown;
      }
      // Hinges are through-fastened. The door skin folds around its
      // perimeter and the lower 265 mm take the repeated impacts of boots.
      if((tag>4.5&&tag<5.5)||(tag>8.5&&tag<9.5)){
        float easing=stroke(nearestEdge-.038,.005,pixel);
        float seam=max(stroke(nearestEdge-.066,.004,pixel),easing);
        float line=stroke(edge.y-.265,.005,delta.y)*step(pos.y,0.);
        float heel=1.-smoothstep(.249,.265,pos.y+extent.y*.5);
        float railArea=step(.035,edge.x);
        float thresholdZone=grime(pos.y+extent.y*.5,.162);
        float grip=extent.y>2.35?grime(length((pos-vec2(-.491,-.138))*vec2(.74,1.)),.17):0.;
        vec2 fastener=abs(pos)-extent*.5+vec2(.085,.085);
        float fastened=stroke(length(fastener),.014,pixel);
        coat*=1.-.226*seam-.329*line*railArea+.172*fastened;
        coat=mix(coat,vec3(.154,.165,.167),heel*railArea*.407);
        polished=max(.58*heel,.76*grip);
        debris+=.156*thresholdZone+.166*grime(nearestEdge,.057);
        reliefSlope+=.37*sign(pos)*vec2(bead(edge.x-.046,.023,delta.x),bead(edge.y-.046,.023,delta.y));
      }
      if(tag>9.5&&tag<10.5){
        float seal=1.-smoothstep(.012,.021,nearestEdge);
        float glint=stroke(nearestEdge-.029,.003,pixel);
        coat*=1.-.57*seal+.28*glint;
        accessibility*=1.-.29*grime(nearestEdge,.053);
        polished=1.;
      }
      if(tag>10.5){
        vec2 d=vec2(pos.x+.019,abs(pos.y)-.077);
        float end=length(d);
        float hinge=stroke(pos.x-.039,.012,delta.x);
        float bolt=stroke(end,.017,pixel);
        float slit=stroke(end,.006,pixel);
        coat*=1.+.41*hinge+.72*bolt-.91*slit-.415*stroke(pos.y,.005,delta.y);
        reliefSlope+=bolt*d*18.;
        debris+=.217*grime(end,.039);
      }
      float area=.977+unit*(.48*flecks+.567*wind+.16*pores);
      area+=joinery*(.142*press-.058);
      coat*=area*(1.-.385*lap*joinery-.128*hem*joinery-weak*unit);
      coat*=1.-vertical*unit*(.092*threshold+.073*crown);
      debris+=unit*(.146*catchment*threshold+.067*perimeter+.081*hem*tail);
      washed+=unit*(.144*catchment*threshold+.127*settling*hem);
      gloss=.462+.126*press+.063*vertical*stain+.09*hem;
      if(roof||cover||casing){
        float sunBleach=clamp(openRain*(.86+.72*wind+pores),0.,1.);
        coat=mix(coat,coat*vec3(1.116,1.194,1.247),sunBleach*.66);
        coat*=1.-.091*grime(nearestEdge,.078)*saltTrace;
        gloss+=.041*sunBleach;
      }
    }else if(!profile){
      // Turned sleeves and retaining collars. Keep the ceramic exterior
      // noticeably cleaner than ferrules and seals at the ends of a run.
      float extentY=extent.y,r=vPlate.z;
      float edgeGap=cap?abs(length(pos)-r):min(pos.y,extentY-pos.y);
      float longPart=smoothstep(.92,4.67,extentY);
      bool porcelain=!yard&&abs(r-1.588)<.012;
      float roll=grime(edgeGap,.091);
      float corbel=grime(edgeGap,.407)*longPart;
      float lap=cap?0.:stroke(phase(pos,vec2(1.,4.24)).y,.013,delta.y)*longPart;
      if(!cap&&yard&&r>2.5){
        float pitch=extent.x/7.;
        float seam=phase(pos,vec2(pitch,4.24)).x;
        float side=grime(abs(seam),.036);
        coat*=1.-.29*stroke(seam,.009,delta.x)-.108*side;
        reliefSlope.x+=.33*bead(seam,.036,delta.x);
      }
      float ends=roll*.196+corbel*.113;
      float drop=max(0.,-facingUp);
      coat*=1.-.254*lap-.053*drop-ends+wind*.392+flecks*.194+.138*pores;
      gloss=.452+.086*drop+.061*corbel;
      if(porcelain){
        float alongRing=min(abs(pos.y-.397),abs(pos.y-11.08));
        float retainer=grime(alongRing-.179,.102);
        float rinse=grime(alongRing-.163,.57);
        coat*=vec3(1.,.993,.957)*(1.-.285*retainer-.116*rinse*stain-.148*drop*tail);
        debris+=.152*drop*tail+.18*retainer;
        accessibility*=1.-.48*retainer-.105*rinse;
        gloss=.376+.17*rinse+.064*drop;
      }else if(yard){
        vec3 q=deckSpace(vP);
        float deckHeight=q.y-13.966;
        float landing=grime(deckHeight,.257);
        float wetStrip=grime(deckHeight,.66)*(.42+.58*tail);
        if(r>2.47&&!cap){
          float flash=stroke(deckHeight-.239,.022,pixel);
          coat*=1.-.276*flash-.212*wetStrip;
          washed+=.171*wetStrip;
          accessibility*=1.-.54*landing-.198*grime(deckHeight,1.12);
        }
        if(cap&&r>2.5){
          // The two ferrules emerge through the turned cap. Their true
          // axis positions are supplied by the commissioned cable runs.
          float ring=stroke(edgeGap-.107,.019,pixel);
          float d=min(branchGap(vP,0),branchGap(vP,1));
          float toe=grime(d,.086);
          float sleeve=grime(d,.48);
          coat*=1.-.326*ring-.175*toe;
          debris+=.172*sleeve+.165*toe;
          washed+=.21*toe*saltTrace;
          accessibility*=1.-.16*grime(edgeGap,.139)-.34*toe-.27*sleeve;
        }
        if(!cap&&r<1.5){
          float gap=dot(vP-sDatum.xyz-5.*groundUp(sDatum.xyz),sSocket.xyz)-sLength-.075;
          float toe=grime(abs(gap),.214);
          accessibility*=1.-.52*toe;
          debris+=.21*toe;
        }
        debris+=.095*stain+.128*corbel;
        conduct=.22;
      }else{
        debris+=.26*corbel*tail+.051*drop;
        accessibility*=1.-.327*roll;
      }
    }
    if(profile&&sBase.x>0.){
      // The exposed annuli are planar. Distances on them are actual
      // millimetres from the washers, raised grout and edge of the shell.
      float r=sBase.x;
      float top=abs(radial-.852*r),socket=abs(radial-.829*r);
      float pitch=2.*hPi/floor(.846*r*2.*hPi/.86);
      float offset=mod(azimuth+pitch*.5,pitch)-pitch*.5;
      float hole=length(vec2(radial-.846*r,offset*.846*r));
      float drain=grime(abs(offset*.846*r),.086);
      float flange=grime(hole-.123,.061);
      float rim=grime(top,.121);
      float close=grime(socket,.127);
      float surface=1.-smoothstep(.17,.2,p.y);
      float inner=1.-surface;
      float sediment=(.41+.59*tail)*max(rim,close);
      accessibility*=1.-inner*.44*flange-.36*close-.185*surface*rim;
      coat*=vec3(1.01,.985,.921)*(.943+.316*pores+.451*wind+.261*flecks);
      debris+=inner*(.246*flange+.106*drain)+.193*sediment;
      washed+=.612*inner*flange*saltTrace+.213*drain*sediment;
      gloss=.603+.071*tail;
      if(horizontal>.56){
        float slit=max(stroke(radial-.919*r,.014,pixel),stroke(radial-.925*r,.008,pixel));
        coat*=1.-.38*slit;
        reliefSlope+=sand*.61;
      }
    }
    // Oxidation follows a damaged film, washer or wet edge. Smooth paint
    // remains dielectric. Only worked high spots expose underlying metal.
    float dirt=clamp(debris,0.,.73);
    float grit=clamp(washed*(.67+.33*tail),.0,.54);
    float steelTrace=clamp(scrape*.24*(1.-grit),0.,.29);
    coat*=mix(vec3(1.),vec3(.427,.364,.305),dirt);
    coat=mix(coat,oxide*vec3(.63,.651,.561),grit);
    coat=mix(coat,vec3(.227,.218,.193),steelTrace);
    coat*=1.+.104*bevel;
    gloss+=.73*(micro-.361)*blend+.067*pores+.12*dirt-.119*polished;
    conduct*=1.-grit-.46*dirt;
    reliefSlope+=scuff*(1.91*blend)+sand*.196;
    vec3 model=mappedNormal(normal,pos,clamp(reliefSlope,vec2(-.82),vec2(.82)));
    n=normalize(mix(n,model,proximity));
    base=mix(base,clamp(coat,vec3(.004),vec3(.88)),proximity);
    rough=mix(rough,clamp(gloss,.303,.869),proximity);
    metal=mix(metal,clamp(conduct+steelTrace,0.,.82),proximity);
    occlusion=mix(occlusion,clamp(accessibility,.07,1.),proximity);
    local.y=min(local.y,mix(1.,sun*(1.-cut),proximity));
  }
`;

// A single local program serves the service rods and the primary
// steel. Restore the original Station alloy solution at the outer radius
// of this material. Only the rod finish (style 0) shares this code path.
export const linkFinish=/*glsl*/`
  if(yard&&proximity<1.){
    vec2 q=vPanel/vec2(5.,8.);
    vec2 px=max(fwidth(q)*.61,vec2(.0001));
    vec3 rnd=fract(floor(q).xyx*vec3(.17271,.12173,.06612));
    rnd+=dot(rnd,rnd.yzx+29.36);
    float t=fract((rnd.x+rnd.y)*rnd.z);
    vec2 w=vec2(.009,.014);
    vec2 joint=mix(1.-smoothstep(w-px,w+px,abs(fract(q+.5)-.5)),w*2.,smoothstep(.169,.44,px));
    float factor=1.-.79*dot(joint,vec2(.45,.38));
    float ambient=.46+.218*dot(groundUp(vP+vec3(.0001,0.,0.)),normal);
    float sunlight=max(0.,dot(normal,l));
    float shine=pow(clamp(dot(normal,normalize(l+v)),0.,1.),1.82/.16)*.034/.16;
    float fresnel=pow(1.-clamp(dot(normal,v),.0,1.),5.);
    vec3 longRange=vTint*(factor*(.944+.116*t))*(ambient*uSkylight+uFlux*sunlight/hPi);
    longRange+=uFlux*shine*sunlight+uAir*(.058+.197*fresnel);
    color=mix(longRange,color,proximity);
  }
`;
