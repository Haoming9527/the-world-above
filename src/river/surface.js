import {span} from './fields.js';
export const maxVessels=8;

export const surfaceGLSL=/*glsl*/`
uniform sampler3D canalWaves;
uniform sampler2D canalCurrent;
uniform sampler2D canalWake;
uniform sampler2D canalGrain;
uniform int canalQuality;
uniform int vesselCount;
uniform vec4 vesselPose[${maxVessels}];
uniform vec3 vesselShape[${maxVessels}];
uniform vec4 vesselHull[${maxVessels}];

struct WaterState {
  vec2 slope;
  float height;
  float micro;
  float focus;
  float foam;
  float occlusion;
  vec2 flow;
};

vec4 spectrum(vec2 p, float phase, float lod) {
  vec4 a=textureLod(canalWaves,vec3(p,phase),lod);
  return (a*255.-128.)*vec4(.24,.24,.08,1.)/256.;
}

// Cross-fade short advection intervals to follow the current around bends
// without accumulating a permanent stretch in the spectrum.
vec4 transportWave(vec2 p,vec2 velocity,float phase,float lod) {
  float f=fract(uTime/10.);
  float g=fract(f+.5);
  float blend=smoothstep(0.,1.,abs(f*2.-1.));
  vec4 a=spectrum(p-velocity*(10.*f-5.),phase,lod);
  vec4 b=spectrum(p-velocity*(10.*g-5.),phase,lod);
  return mix(a,b,blend)*inversesqrt(1.-2.*blend*(1.-blend));
}

// Bubbles drift with the local flow and disperse. Limit advection time so
// spatial variation of the current does not stretch them indefinitely.
vec4 advectedBubbles(vec2 sz,vec2 velocity,float scale,float lod) {
  float f=fract(uTime/8.);
  float g=fract(f+.5);
  float blend=smoothstep(0.,1.,abs(f*2.-1.));
  vec4 a=textureLod(canalGrain,(sz-velocity*(8.*f-4.))*scale,lod);
  vec4 b=textureLod(canalGrain,(sz-velocity*(8.*g-4.))*scale,lod);
  return .5+(mix(a,b,blend)-.5)*inversesqrt(1.-2.*blend*(1.-blend));
}

float bell(float x) {return exp(-x*x);}

// Interpolate the two branches of the finite-depth dispersion relation.
// The divergence of the wake is set by group velocity relative to the hull.
void wake(vec2 sz, vec2 flow, vec2 tangent, float width, inout WaterState w){
  for (int i=0;i<${maxVessels};i++) {
    if(i>=vesselCount)break;
    vec4 boat=vesselPose[i], hull=vesselHull[i];
    vec2 q=sz-boat.xy;
    float range=dot(q,q);
    if(range>hull.w*hull.w)continue;
    vec2 course=boat.zw;
    float along=-dot(q,course);
    float bow=along+hull.y*.5;
    if(bow< -1.7)continue;
    // Track the change in heading of the channel over a trailing path.
    float turn=smoothstep(min(hull.y,64.),110.,along)*.43;
    vec2 dir=normalize(mix(course,tangent*sign(dot(course,tangent)),turn));
    vec2 side=vec2(-dir.y,dir.x);
    float crossTrack=dot(q,side), radial=abs(crossTrack);
    float beam=hull.x, tail=along-hull.y*.5;
    if(radial>beam+max(0.,bow)*1.1+3.)continue;
    float speed=hull.z;
    float wash=smoothstep(.65,3.3,speed);
    float zone=1.-smoothstep(.45*hull.w,hull.w,length(q));
    vec3 form=vesselShape[i];
    bool twin=form.x>0.&&form.y>0.&&form.z>0.;
    float edge=radial-beam*.49;
    float shoulder=0.;
    if(twin){
      // Twin fine entries. A demi-hull reaches its parallel section
      // several metres abaft the stem. Keep the tunnel between them open.
      float station=clamp(1.-bow/form.z,0.,1.);
      shoulder=form.y*(1.-.974*station*station);
      edge=max(edge,abs(radial-form.x)-shoulder);
    }
    w.occlusion*=1.-.52*exp(-max(0.,edge)*1.52)*smoothstep(-1.2,1.,bow)*(1.-smoothstep(-.4,2.,tail));
    if(wash<.001)continue;
    float age=max(0.,tail)/max(speed,.2);
    float life=exp(-age*.064)*wash*zone;
    float front=smoothstep(-1.,1.,bow);
    float x=max(.01,-dot(q,dir)+.46*hull.y), y=max(0.,radial-beam*.25);
    float outward=sign(crossTrack);
    if(twin){
      // The transverse derivative reverses on each inner shoulder. Smooth
      // the joins over a few centimetres to keep the two branches finite.
      float r=sqrt(crossTrack*crossTrack+.0064),d=r-form.x;
      y=sqrt(d*d+.0025);
      outward=(crossTrack/r)*(d/y);
    }
    float row=(clamp((speed-1.2)/11.8,0.,1.)*223.+.5)/224.;
    vec2 limits=textureLod(canalWake,vec2(.5/193.,row),0.).xy;
    float angle=atan(y,x);
    float u=angle/limits.x;
    float chop=length(w.slope);
    float breaker=0.;
    if(u<1.07){
      vec4 k=textureLod(canalWake,vec2((min(u,1.)*191.+1.5)/193.,row),0.);
      vec2 km=vec2(length(k.xy),length(k.zw));
      vec2 phase=vec2(dot(k.xy,vec2(x,-y)),dot(k.zw,vec2(x,-y)))+vec2(.785,-.785);
      vec2 cap=vec2(1.-smoothstep(.855,1.,limits.y),1.);
      vec2 window=cap*(1.-smoothstep(.94,1.07,u))*(1.-smoothstep(vec2(1.3),vec2(3.),km*width));
      window*=smoothstep(vec2(.04),vec2(.51),km*beam);
      vec2 envelope=vec2(.39,1.)*(.35+.67*smoothstep(.09,.329,angle)+.095*smoothstep(.75,1.,u));
      // The two branches focus around their cusp. Allow the train to spread
      // cylindrically and cap crest steepness for this sheltered reach.
      vec2 amplitude=window*envelope*front*life*(.28*sqrt(beam/6.))*inversesqrt(1.+.039*x);
      if(twin)amplitude*=.744;
      amplitude=min(amplitude/(1.+.215*km*km),.19/max(km,.001));
      vec2 breakingWave=smoothstep(vec2(.077),vec2(.183),km*amplitude)*smoothstep(vec2(.28),vec2(1.),cos(phase));
      breaker=dot(breakingWave,vec2(.26,.42))*(.39+.73*smoothstep(.025,.083,chop));
      vec2 slopes=amplitude*sin(phase);
      w.height+=dot(amplitude,cos(phase));
      w.slope+=dir*dot(slopes,k.xz)+side*outward*dot(slopes,k.yw);
    }

    // Entrained air is strongest at the bow and twin propulsors. Farther
    // astern the bubbles spread sideways and disappear into a rough slick.
    float lod=max(0.,log2(width*10.67));
    vec4 eddies=advectedBubbles(sz,flow,.028/24.,0.);
    vec4 broad=advectedBubbles(sz,flow,.106/24.,0.);
    vec4 lace=advectedBubbles(sz,flow,.35/24.,max(0.,lod-1.51));
    vec2 churn=(broad.rg-.5)*.38+(lace.zy-.5)*.119;
    vec4 n=advectedBubbles(sz+churn,flow,1./24.,lod);
    float offset=(eddies.y-.5)*.28*beam+(broad.y-.5)*.19*beam+(lace.r-.5)*.097*beam;
    float noise=.44*n.r+.22*lace.b+.21*broad.z+.13*eddies.z;
    float breakup=1.;
    if(twin&&width<.083&&canalQuality>0){
      // Resolve the entrained water between streaks of foam at close
      // range. Distorted advection follows the same eddies as the wash.
      float fade=1.-smoothstep(.031,.083,width);
      vec2 small=sz+churn*.61+.035*(n.xy-.5);
      vec4 flecks=advectedBubbles(small,flow,5.41/24.,max(0.,log2(width*48.)));
      vec4 pores=advectedBubbles(small+.006*(flecks.zw-.5),flow,19.31/24.,max(0.,log2(width*171.)));
      noise+=fade*(.325*(flecks.r-.5)+.247*(pores.g-.5));
      breakup+=fade*(.616*(flecks.b-.5)+.537*(pores.r-.5));
    }
    float track=max(.35,.086*beam+.053*max(0.,tail))*(.82+.32*lace.g);
    float nozzle=twin?form.x:beam*.255;
    float washCore=bell((abs(crossTrack+offset)-nozzle)/track);
    float base=bell((crossTrack-offset)/(.52*beam+.068*max(0.,tail)));
    float turbulent=smoothstep(-1.1,.62,tail)*life*(washCore*.96+base*.39);
    float air=turbulent*smoothstep(.20,.71,noise)*(.38+.68*exp(-age*.72));
    float noseY=beam*(.13+.11*min(max(0.,bow),3.4));
    float noseEdge=radial-noseY-.13*max(0.,bow-3.4)+offset*.47;
    float breaking=front*bell(noseEdge/(.36+.024*max(0.,bow)))*exp(-bow*.15)*wash;
    if(twin){
      // Inboard waves meet in the tunnel. A lower, longer sheet of
      // aerated water follows the outboard shoulder. The two propulsor
      // streams retain their separation until mixed by turbulent spread.
      float forward=max(.0,bow);
      float skin=radial-form.x-shoulder-.068;
      float lip=skin-.083*forward+offset*.25;
      float inner=form.x-radial-shoulder-.074-.096*forward-offset*.16;
      float width=.161+.037*forward;
      float speedFactor=smoothstep(2.9,10.4,speed);
      float envelope=smoothstep(.31,1.63,forward)*wash;
      float spray=bell(lip/width)+.49*bell(inner/width);
      breaking=envelope*spray*exp(-forward*.204)*(.55+.76*speedFactor);
      float sheet=bell((skin+.16*offset)/(.106+.014*forward))*
                  (1.-smoothstep(-.13,1.67,tail))*envelope;
      float scum=smoothstep(.265,.661,noise);
      air+=scum*speedFactor*(sheet*(.312+.78*lace.g)+
        .74*turbulent*exp(-.154*max(0.,tail)));
      w.height+=.041*sheet*(.36+.82*lace.r);
      w.slope+=.147*sheet*(lace.yz-.5);
    }
    float bubbles=(breaking*.81+breaker*clamp(1.29*eddies.b,.0,1.))*smoothstep(.28,.71,noise);
    w.height+=.094*breaking+.052*(n.x-.5)*turbulent;
    w.slope+=.25*turbulent*(n.yz-.5)+.19*breaking*sign(crossTrack)*side;
    w.foam=max(w.foam,min(1.,(air+bubbles)*breakup));
    w.micro+=turbulent*.005+breaking*.0012+breaker*.0017;
  }
}
WaterState riverWaves(vec2 sz,float width,float anisotropy) {
  WaterState w;
  vec4 area=textureLod(canalCurrent,sz/vec2(${span.toFixed(1)},worldL)+.5,0.);
  vec2 tangent=normalize(area.rg*2.-1.);
  float bank=(area.b*255.-64.)/1.5;
  float halfWidth=area.a*127.5;
  float mid=smoothstep(0.,.82,bank/max(1.,halfWidth));
  float speed=.43*(100./max(74.,halfWidth))*(.42+.58*mid);
  vec2 flow=tangent*speed;
  w.flow=flow;
  float time=uTime/6.25;
  vec2 advect=vec2(.33,.81)*uTime;
  vec4 gust=textureLod(canalGrain,(sz-advect*2.05)/6900.,0.);
  vec2 patches=textureLod(canalGrain,(sz-advect*.76)/1320.,0.).xy;
  float wind=(.355+.72*gust.r+.55*patches.g)*(.72+.28*smoothstep(0.,19.,bank));
  float size=max(.001,width*mix(1.,anisotropy,.27));
  float footprint=log2(size*(128./14.));
  float lod=max(0.,footprint-1.34);
  vec4 train=transportWave(sz/43.8+.307,flow/43.8,time*.565+.333,max(0.,footprint-2.77));
  vec4 swell=transportWave(sz/14.,flow/14.,time,lod);
  // Smaller gravity waves travel more slowly. Rotate the tile and its slope
  // back together to prevent repetitions between the directional spectra.
  mat2 turn=mat2(.8241,.56643,-.56643,.8241);
  vec2 smallUV=turn*sz/3.91;
  vec4 ripple=transportWave(smallUV+.435,turn*flow/3.91,time*1.892+.21,max(0.,footprint+.81));
  vec4 fine=vec4(0.);
  if(width<.21&&canalQuality>0) {
    float l=max(0.,log2(size*128./.92));
    fine=spectrum((sz-vec2(.13,.21)*uTime)/.92,time*4.13+.48,l);
  }
  // Energy shifts from resolved slopes into the unresolved BRDF lobe.
  vec2 small=transpose(turn)*ripple.rg;
  w.slope=wind*(.46*train.rg+1.13*swell.rg+.73*small+.46*fine.rg);
  w.height=wind*(1.44*train.b+1.13*swell.b+.204*ripple.b+.030*fine.b);
  float variance=.000082+.000105*smoothstep(.011,.074,size)
    +.00048*smoothstep(.058,.36,size)+.00098*smoothstep(.30,1.45,size)
    +.00030*smoothstep(1.15,3.45,size);
  w.micro=.000068+wind*wind*variance;
  w.focus=swell.a*.7+ripple.a*1.85;
  w.foam=0.;w.occlusion=1.;
  return w;
}

// Hull waves span larger scales than the small glint facets. Integrate the
// common displacement and foam once per water pixel, filtering short crests
// and the bubble field over the projected width.
void trailingWaves(vec2 sz,float width,float range,bool split,
                   inout WaterState w,inout WaterState farWave) {
  if(range>=1900. || vesselCount==0)return;
  float weight=1.-smoothstep(1420.,1900.,range);
  vec2 slope=split ? .5*(w.slope+farWave.slope) : w.slope;
  WaterState hull=w;
  hull.slope=slope;
  wake(sz,w.flow,normalize(w.flow),width,hull);
  vec2 motion=(hull.slope-slope)*weight;
  float roughness=(hull.micro-w.micro)*weight;
  w.slope+=motion;
  w.micro+=roughness;
  w.foam=hull.foam*weight;
  w.occlusion=mix(1.,hull.occlusion,weight);
  w.height=mix(w.height,hull.height,weight);
  if(split){
    farWave.slope+=motion;
    farWave.micro+=roughness;
    farWave.foam=w.foam;
    farWave.occlusion=w.occlusion;
  }
}
`;
