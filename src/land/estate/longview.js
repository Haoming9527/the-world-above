// Resolve the reflected ray against the real relief and the weather in
// front of it. The direct sun's disk is integrated by the glazing BRDF.
import {relief} from '../survey.js';
import {axialSpeed,driftRate} from '../../clouds/shadow.js';

export const longViewGLSL=/*glsl*/`
${relief}
uniform sampler2D uCover;
vec3 approachAir(vec3 surface,vec3 origin,vec3 ray,float t){
  vec3 src=uAperture-origin;
  float distanceToRelay=max(.001,length(src)),chord=min(t,distanceToRelay);
  float forward=dot(ray,src),mu=clamp(forward/distanceToRelay,-1.,1.);
  vec3 last=origin+ray*t;
  vec2 density=airColumn(origin.xy,last.xy);
  vec3 extinction=vec3(.584,.751,1.033)*density.x+(.38+.83*uMist)*density.y;
  vec3 optical=extinction*(t*uExtinction),trans=exp(-optical);
  float dawn=clamp(uTwilight*1.223,.0,1.);
  vec3 air=uAir*(.43+.185*mu*mu)*mix(1.,mix(1.081,.793,dawn),uDay);
  air+=uMist*vec3(.077,.061,.052)*density.y*uDay;
  vec3 haze=mix(air,surface,trans);
  if(mu>.2&&uDay>.001){
    vec3 lateral=src-ray*forward;
    vec3 mu3=pathAngles(forward,dot(lateral,lateral),chord);
    vec3 scatter=mix(.09,.18,dawn)*lobeAir(.861,mu3)+mix(.026,.036,dawn)*lobeAir(.951,mu3);
    vec3 directDepth=extinction*(chord*uExtinction);
    vec3 colour=uFlux*mix(vec3(1.),vec3(1.,.565,.251),dawn);
    haze+=colour*(1.-exp(-directDepth))*dot(scatter,pathWeights(directDepth.g));
  }
  return haze;
}
// Convolve the two edges of a narrow rib with a smooth, area-preserving
// filter. The energy under one spoke stays proportional to its width.
float ribArea(float delta,float width,float cone){
  float h=.796*cone;
  return smoothstep(-h,h,delta+width)-smoothstep(-h,h,delta-width);
}
// Project the pressure dome at the end of the cylinder. Radii, azimuths
// and number of collector bays follow sky/cap.js. A cone several tens
// of metres across merges the paired stays, plate screws and hoop lips.
vec3 endReflection(vec3 Q,vec3 ray,float blur){
  vec2 pt=Q.xy-vec2(.0,worldR);
  float radius=max(.001,length(pt));
  float azimuth=radius>.001?atan(pt.x,-pt.y)*.159154943:.0;
  float spoke=abs(fract(12.*azimuth+.5)-.5)*radius*.523598776;
  float blade=ribArea(spoke,26.,blur)*smoothstep(264.,376.,radius);
  blade=max(blade,ribArea(spoke,41.,blur)*smoothstep(1850.,2070.,radius));
  float foot=leaseBand(144.*azimuth,.312,blur*22.9183/radius);
  float bearing=ribArea(radius-280.,63.,blur);
  float rim=ribArea(radius-2361.,102.,blur)*foot;
  float ties=max(ribArea(radius-1827.,32.,blur),ribArea(radius-2147.,28.,blur));
  float hoop=max(ribArea(radius-741.,9.,blur),ribArea(radius-1112.,17.,blur));
  float metal=max(max(blade,bearing),max(max(rim,ties),hoop));
  float outer=smoothstep(1992.-.5*blur,1992.+.5*blur,radius);
  vec3 enamel=mix(vec3(.159,.183,.214),vec3(.244,.245,.226),outer);
  enamel*=.26+.74*smoothstep(336.,450.,radius);
  vec3 L=dirLight(Q);
  float beam=max(.0,-sign(Q.z)*L.z);
  vec3 shutter=enamel*(uSkylight*.77+uFlux*(.026+.11*beam));
  vec3 truss=vec3(.294,.328,.316)*(.46*uSkylight+uFlux*(beam/hPi));
  float halfAngle=abs((L-ray).z)*inversesqrt(max(.0001,dot(L-ray,L-ray)));
  truss+=uFlux*(.211*beam*pow(min(1.,halfAngle),11.375))+.062*uAir;
  truss+=vec3(.192,.125,.061)*uNight*(.23+hoop);
  // The 144 glazed collector terminals sit 65 m in front of the shutter
  // plane on a 2120 m radius. Integrate the narrow reflected lobe over
  // the footprint. This is the terminal coating from sky/alloy.js.
  float sd=max(28.,.571*blur);
  float offset=(radius-2120.)/sd;
  float curve=.398942*48./sd*exp(-.5*offset*offset);
  float bays=leaseBand(144.*azimuth,.254,blur*22.9183/radius);
  // Effective visible width calibrated against integrated linear readings
  // through the bracket, transfer rail and rib in front of the strip.
  float panel=curve*bays*.768;
  float lobe=.104/.0081*pow(min(1.,halfAngle),1.82/.0081);
  vec3 collector=uFlux*(beam*lobe)+.116*uAir;
  return mix(shutter,truss,metal)+panel*collector;
}
vec3 terrainReflection(vec3 p,vec3 ray,float roughness){
  vec2 offset=p.xy-vec2(.0,worldR);
  float a=max(.00001,dot(ray.xy,ray.xy)),b=dot(ray.xy,offset);
  float cap=(.5*worldL-sign(ray.z)*p.z)/max(.00001,abs(ray.z));
  float rim=(sqrt(max(.0,b*b+a*(worldR*worldR-dot(offset,offset))))-b)/a;
  float t=max(.001,min(rim,cap));
  // Blend over the joint where the pressure door meets the deck.
  float endWall=smoothstep(-170.,194.,rim-cap);
  vec3 Q=p+t*ray;
  float sigma=clamp(roughness,.093,.157);
  vec3 surface=vec3(.0);
  if(endWall<1.){
    // Correct the far intersection once along the descending chord.
    float h=heightAt(Q)-max(-2.5,highPoint((estateCoords(Q)-.5)*scaleSurvey));
    float descent=max(.037,-dot(ray,groundUp(Q)));
    t+=clamp(.877*h/descent,.928*(clamp(-b/a,.0,t)-t),.0);
    Q=p+ray*t;
    vec2 uv=estateCoords(Q);
    // One land texel spans 7.85 by 10 m. An alpha-wide reflected cone
    // selects a mip according to its footprint where it reaches the deck.
    float lod=clamp(log2(.913+t*.00186*sigma*sigma/.0169),.0,5.);
    vec3 cover=textureLod(uCover,uv,lod).rgb;
    vec3 soil=textureLod(uLand,uv,lod).rgb;
    float gray=dot(soil,vec3(.2126,.7152,.0722));
    soil=mix(vec3(gray),soil,1.175)*vec3(1.18,1.16,1.08);
    vec3 U=groundUp(Q),S=dirLight(Q);
    float incidence=max(.0,dot(U,S))*solarAccess(uv,U,S);
    vec3 skylight=uSkylight*(.88-.245*cover.g-.16*cover.r);
    surface=max(vec3(.016),soil)*(skylight+uFlux*incidence/hPi);
    // Windows facing the water see the sky past the far bank.
    surface=mix(surface,uAir*vec3(.196,.229,.236),cover.b*.62);
    surface+=vec3(.87,.52,.23)*uNight*cover.r*.005;
  }
  if(endWall>.0){
    vec3 gate=endReflection(p+ray*cap,ray,max(6.,cap*.0221));
    surface=mix(surface,gate,endWall);
  }
  if(t>750.){
    // The reflected cone reaches a measurable area of the weather deck.
    // A coarse tap in each pair of humidity bands follows advection.
    vec3 O=p-vec3(.0,worldR,.0);
    float centre=-b/a;
    float nearest=length(offset+ray.xy*centre);
    if(nearest<1880.&&centre>0.){
      vec2 level=vec2(1675.,1535.);
      vec2 edge=sqrt(max(vec2(.0),level*level-nearest*nearest)/a);
      vec2 drift=uTime*vec2(${driftRate}*.159154943,${axialSpeed}/worldL);
      float film=.0;
      float vapour=.0;
      for(int k=0;k<2;k++){
        vec2 crossing=centre+(k==0?-edge:edge);
        if(min(crossing.x,crossing.y)>t)break;
        vec2 span=smoothstep(vec2(.0),vec2(130.),t-crossing)*(1.-smoothstep(level-34.,level+135.,vec2(nearest)));
        // A grazing path remains in the layer on both sides of its tangent.
        vec2 low=textureLod(cloudColumns,cloudUV(O+ray*crossing.x)-drift,.0).rg;
        vec2 high=textureLod(cloudColumns,cloudUV(O+ray*crossing.y)-drift,.0).ba;
        vec2 amount=vec2(low.r+low.g,high.r+high.g)*span;
        vec2 angle=clamp(level/max(vec2(.001),edge*a),1.,6.);
        film+=dot(amount,angle);
        vapour+=dot(span,angle);
      }
      float sun=max(.0,dot(ray,dirLight(p)));
      float fog=1.-exp(-.0037*vapour*(.31+uMist));
      float cover=1.-exp(-.91*film);
      vec3 cloud=uSkylight*.916+uFlux*(.081+.087*pow(sun,5.));
      surface=mix(surface,cloud,max(.0,cover));
      surface=mix(surface,.628*uAir+uFlux*.316*lobeAir(.61,vec3(sun)).x,fog);
    }
  }
  return approachAir(surface,p,ray,t);
}
`;
