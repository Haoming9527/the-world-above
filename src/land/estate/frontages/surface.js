import {floodplain} from '../../../riparian/west-shore.js';
import {columns,rows,x0,z0,step,albedo} from './index.js';

// Two civic material schedules. The old works, the long shed, the
// clipped green and the tower bases all face the same streets. Extend the
// treatment into the west ward, easing back to country lanes on the edge.
export const wards=/*glsl*/`
float worksWard(vec2 p){
  vec2 east=(p-vec2(548.,-778.))/vec2(535.,466.);
  vec2 west=(p-vec2(-630.,-1045.))/vec2(583.,598.);
  float reach=min(dot(east,east),dot(west,west));
  float bank=max(max(-294.-p.x,p.x-438.),-550.-p.y);
  return (1.-smoothstep(.78,1.,reach))*smoothstep(0.,19.,bank);
}
`;
const tone=albedo.map(rgb=>'vec3('+rgb.join(',')+')');

export const groundCourses=/*glsl*/`
uniform highp ivec2 uFrontages;
uniform float uFrontRain;
float groundAge(vec2 p){
  vec2 id=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(r21(id),r21(id+vec2(1.,.0)),f.x),
             mix(r21(id+vec2(.0,1.)),r21(id+vec2(1.)),f.x),f.y);
}
${floodplain}
// The old works has been cut back into the hill. At its retaining
// banks use the *actual* four metre rise. The distant terrain triangles
// can span both the bank and a neighbouring level loading floor.
float yardHeight(vec2 p){
  return textureLod(uDEM,vec3((p+768.5)/2049.,1.),.0).r;
}
void plantedSlopes(vec2 p,vec2 dx,vec2 dy,float dist,vec3 up,inout vec3 base,inout vec3 n){
  float size=max(length(dx),length(dy));
  float alluvial=westSoil(p,vHeight,dist,size,base);
  float reach=max(abs(p.x),-p.y);
  if(dist>1410.||p.y> -358.||reach>757.)return;
  float site=worksWard(p);
  if(site<=0.)return;
  float fade=(1.-smoothstep(1050.,1410.,dist))*site*smoothstep(358.,381.,-p.y)
           *(1.-smoothstep(682.,757.,reach))*(1.-alluvial);
  if(p.x>326.&&p.x<496.&&p.y< -597.){
    // The long shed looks out over a common. The return passes of a
    // mower follow the straight boundary and turn short of the avenue.
    mat2 turn=mat2(.981,-.194,.194,.981);
    vec2 local=turn*(p-vec2(412.,-681.));
    vec2 q=abs(local)-vec2(31.,44.);
    float d=length(max(vec2(.0),q))+min(.0,max(q.x,q.y))-14.;
    if(d<8.){
      float colony=groundAge(.094*p);
      float field=1.-smoothstep(-6.,6.8,d+3.7*colony);
      float across=max(abs((turn*dx).x),abs((turn*dy).x));
      float lay=sin(.817*local.x+.165*colony);
      float strip=(2.*smoothstep(-.578,.578,lay)-1.)*(1.-smoothstep(.6,3.9,across));
      strip*=.67+.33*colony;
      float bare=exp(-.23*abs(d+6.+3.2*colony));
      float dry=smoothstep(.34,.91,groundAge(p*.033)+.42*(colony-.5)+.38*bare);
      vec3 seed=mix(vec3(.562,.766,.636),vec3(1.31,1.037,.837),dry);
      base*=mix(vec3(1.),seed*(.944+.099*strip),fade*field);
    }
  }
  // At short range the mesh normal already excludes shallow slopes.
  // Farther away a single triangle can cross a cut and a flat floor.
  float grade=mix(1.-smoothstep(.986,.995,dot(normalize(vN),up)),1.,smoothstep(76.,188.,dist));
  if(grade<=.0)return;
  vec2 slope=.25*vec2(yardHeight(p+vec2(2.,0.))-yardHeight(p-vec2(2.,0.)),
                       yardHeight(p+vec2(0.,2.))-yardHeight(p-vec2(0.,2.)));
  float steep=dot(slope,slope);
  if(steep<.027)return;
  // Keep the soil beneath vegetation. Broken stone and sparse growth
  // follow the grade, including the dark skirts below the loading bays.
  float thread=groundAge(p*.311);
  float bank=fade*grade*smoothstep(.029,.151,steep)*(.714+.236*thread);
  float colour=.61+.47*thread+.21*groundAge(p*.083);
  vec3 scree=mix(vec3(.111,.105,.081),vec3(.227,.206,.169),thread)*colour;
  #ifdef SOIL
    if(size<.56){
      vec3 chips=textureGrad(t_cliff,p*.41,dx*.41,dy*.41).rgb;
      scree*=1.+clamp((chips-vec3(.344,.329,.286))*1.93,vec3(-.51),vec3(.68));
    }
  #endif
  vec3 side=normalize(up-vec3(up.y*slope.x,-up.x*slope.x,slope.y));
  base=mix(base,scree,bank);
  n=normalize(mix(n,side,bank*smoothstep(57.,238.,dist)));
}

// Integrated reflectance for a broad sky over a rough stone. Direct
// response uses the projected GGX area. The sunlight, cloud and wall
// masks are those of the existing ground receiver.
vec3 courtyardReturn(vec3 n,vec3 up,vec3 sun,vec3 sky,float light,float rough,out float air){
  vec3 eye=normalize(cameraPosition-vP);
  vec3 h=eye+sun;
  h*=inversesqrt(max(.00001,dot(h,h)));
  float nv=clamp(dot(n,eye),.003,1.),nl=max(.0,dot(n,sun));
  float vh=clamp(dot(eye,h),.0,1.),nh=clamp(dot(n,h),.0,1.);
  float aa=rough*rough;
  float a2=aa*aa;
  float den=1.-(1.-a2)*nh*nh;
  float v=.5/max(.001,nv*sqrt(a2+(1.-a2)*nl*nl)+nl*sqrt(a2+(1.-a2)*nv*nv));
  float f=.037+.963*pow(1.-vh,5.);
  // Analytic split-sum fit used by the stonework on the Strand.
  vec4 fit=vec4(1.,.0425,1.04,-.04)-rough*vec4(1.,.0275,.572,-.022);
  float m=min(fit.x*fit.x,exp2(-9.28*nv))*fit.x+fit.y;
  air=max(.0,dot(vec2(-1.04,1.04)*m+fit.zw,vec2(.037,1.)));
  float open=.4+.6*smoothstep(-.52,.345,dot(reflect(-eye,n),up));
  return sky*air*open+uFlux*(light*nl*v*f*a2/(hPi*den*den));
}
float jointCover(float d,float w,float sampleWidth){
  return smoothstep(-sampleWidth,sampleWidth,d+w)-smoothstep(-sampleWidth,sampleWidth,d-w);
}

float dressGround(vec2 p,vec2 dx,vec2 dy,float dist,vec3 up,vec3 sun,
                  vec3 sky,float light,inout vec3 base,inout vec3 n,inout vec3 glow){
  if(dist>=1540.)return .0;
  vec2 place=(p-vec2(${x0}.,${z0}.))/${step}.;
  if(any(lessThan(place,vec2(.0)))||any(greaterThanEqual(place,vec2(${columns}.,${rows}.))))return .0;
  ivec2 id=ivec2(place);
  int header=parcelIndex(uFrontages.x+id.x+id.y*${columns});
  if(header==0)return .0;
  int first=uFrontages.y+(header>>6),last=first+(header&63);
  float gap=2.87,arc=.0;
  vec2 local=vec2(.0),cs=vec2(.0),bounds=vec2(.0);
  vec4 size=vec4(.0);
  for(int i=first;i<last;i++){
    int j=parcelIndex(i);
    vec4 origin=parcelAt(j),slab=parcelAt(j+1);
    vec2 q=mat2(origin.z,origin.w,-origin.w,origin.z)*(p-origin.xy);
    vec2 e=abs(q)-slab.xy;
    if(max(e.x,e.y)>=gap)continue;
    float r=slab.z==36.&&q.y>.0?min(1.94,min(.399*slab.x,.48*slab.y)):.0;
    float d=min(e.x,e.y)+r>.0?length(e+r)-r:max(e.x,e.y);
    if(d<gap){gap=d;local=q;cs=origin.zw;bounds=e;size=slab;arc=r;}
  }
  if(gap>=min(2.87,.002+.91*max(length(dx),length(dy))))return .0;
  int coat=int(size.z),kind=coat&7;
  bool track=(coat&8)!=0,brick=kind==1,slate=kind==0||kind==5;
  bool garden=kind==4,poured=kind==2,road=kind==3;
  mat2 axes=mat2(cs.x,cs.y,-cs.y,cs.x);
  // Integrate both edges of each course. At a grazing angle they often
  // fall inside the same pixel even when a crossing spans many columns.
  vec2 aa=clamp(.638*max(abs(axes*dx),abs(axes*dy)),vec2(.0011),vec2(2.68));
  float edge=bounds.x>bounds.y?aa.x:aa.y;
  float px=max(aa.x,aa.y);
  vec2 mask=smoothstep(-aa,aa,local+size.xy)-smoothstep(-aa,aa,local-size.xy);
  float cover=mask.x*mask.y;
  if(arc>.0&&min(bounds.x,bounds.y)+arc>.0){
    vec2 radial=normalize(bounds+arc)*sign(local);
    edge=clamp(.638*max(abs(dot(radial,axes*dx)),abs(dot(radial,axes*dy))),.0011,2.68);
    cover=smoothstep(-edge,edge,-gap);
  }
  float amount=cover*(1.-smoothstep(1120.,1540.,dist));
  if(amount<.0001)return .0;
  float fine=1.-smoothstep(.039,.311,px);
  float soil=groundAge(p*.163),age=size.w;
  float castMark=groundAge(p*.054);
  float grain=.0;
  vec2 tilt=vec2(.0);
  if(fine>.001){
    #ifdef SOIL
      float scale=garden?.769:.496;
      vec2 sampleP=p*scale+.24*vec2(soil,castMark),du=dx*scale,dv=dy*scale;
      float sand=textureGrad(t_bank,sampleP,du,dv).g;
      float dust=textureGrad(t_cliff,p*.391,dx*.391,dy*.391).g;
      grain=fine*clamp((sand-.086)*1.89+.44*(dust-.333),-.306,.388);
      #ifdef NORMAL_LAYERS
        vec2 slope=textureGrad(uSoilNormals,vec3(sampleP,2.),du,dv).xy;
      #else
        vec2 slope=textureGrad(n_bank,sampleP,du,dv).xy;
      #endif
      tilt=(slope-.5)*fine*(garden?.647:road?.416:.192);
    #endif
  }
  vec3 hue=kind==0?${tone[0]}:brick?${tone[1]}:poured?${tone[2]}:
           road?${tone[3]}:garden?${tone[4]}:${tone[5]};
  float tone=.717+.197*age+.213*soil+.156*castMark;
  float channel=jointCover(gap+.177,.177,max(.222,edge));
  float damp=channel*(.431+.39*soil)+.24*smoothstep(.59,.96,castMark);
  float traffic=.0;
  if(track){
    float ride=abs(local.y)-min(.781,.486*size.y);
    traffic=jointCover(ride+.041*(soil-.5),.24,max(.28,aa.y));
    tone*=1.+(garden?.172:-.137)*traffic;
  }
  if(brick||slate||poured){
    vec2 pitch=brick?vec2(.236,.116):poured?vec2(3.85,2.59):
               kind==5?vec2(1.27,.62):vec2(.842,.413);
    vec2 tile=(axes*p)/pitch;
    if(!poured)tile.x+=.5*mod(floor(tile.y),2.);
    vec2 lo=abs(fract(tile+.5)-.5)*pitch;
    vec2 resolve=1.-smoothstep(pitch*.192,pitch*.503,aa);
    float line=poured?.0077:.0042;
    float xJoint=jointCover(lo.x,line,aa.x)*resolve.x;
    float zJoint=jointCover(lo.y,line,aa.y)*resolve.y;
    float joint=max(xJoint,zJoint);
    float sampleAge=(r21(floor(tile)+floor(age*117.))-.5)*min(resolve.x,resolve.y);
    tone*=1.+sampleAge*(brick?.447:poured?.133:.223)-.561*joint;
    if(brick)hue+=vec3(.078,-.031,-.044)*sampleAge;
    vec2 bevel=vec2(jointCover(lo.x-line-.003,.0026,aa.x),jointCover(lo.y-line-.003,.0026,aa.y));
    tilt+=(sign(fract(tile)-.5)*bevel*resolve*.18)*axes;
    float border=jointCover(gap+.094,.094,edge);
    float jointEnd=jointCover(gap+.184,.0074,edge);
    hue=mix(hue,vec3(.299,.263,.218),.86*border);
    tone*=1.-.667*jointEnd;
  }else if(garden){
    tone*=.822+.294*soil+.41*grain;
    hue*=mix(vec3(1.),vec3(.588,.715,.391),channel*(.238+.53*soil));
  }
  // The longer yards drain along their low edge. A slotted casting
  // sits flush in the saw cut. The regular ribs converge to a dark line.
  if(!garden&&size.x>6.5&&size.y>1.45){
    float invert=((coat&64)==0?local.y:-local.y)-size.y+.41;
    float trench=jointCover(invert,.096,aa.y);
    float lip=jointCover(abs(invert)-.109,.013,aa.y);
    float rib=jointCover((fract(local.x/.044)-.5)*.044,.009,aa.x);
    rib=mix(rib,.409,smoothstep(.014,.072,aa.x));
    hue=mix(hue,vec3(.022,.019,.018)+rib*vec3(.071,.062,.053),trench);
    tone*=1.-.339*lip;
    damp+=.174*jointCover(invert,.195,max(.312,aa.y));
  }
  float film=clamp(uFrontRain*(.576+.282*soil)+.254*damp,.0,1.);
  hue*=tone*(1.+(garden||road?.991:.634)*grain-.239*film-.216*damp);
  vec3 normal=normalize(normalize(vN)+vec3(up.y*tilt.x,-up.x*tilt.x,tilt.y));
  float rough=clamp((garden?.889:road?.782:poured?.691:.668)+.062*(age-.5)-.173*film-.055*traffic,.391,.934);
  float reflected;
  glow+=amount*courtyardReturn(normal,up,sun,sky,light,rough,reflected);
  n=normalize(mix(n,normal,amount));
  base=mix(base,hue*(1.-reflected),amount);
  return amount;
}
`;
