// All quantities are in metres and seconds on the unwrapped river. A bow
// and a transom excite opposite disturbances. A pair of entries lets the
// two families interfere instead of reflecting one at the tunnel centre.
export const maxVessels=8,minimumWakeSpeed=.65;

export const wakeGLSL=/*glsl*/`
uniform sampler2D canalWake;
uniform sampler2D canalFoam;
uniform int vesselCount;
uniform vec4 vesselPose[${maxVessels}];
uniform vec3 vesselShape[${maxVessels}];
uniform vec4 vesselHull[${maxVessels}];

struct HullWave {
  vec2 slope;
  vec2 drift;
  float height;
  float micro;
  float foam;
  float occlusion;
};

// Only admit foreground samples close to a hull and just above the
// chart. The final displaced depth, including per-sample MSAA, still
// decides visibility. This test never assigns colour or coverage.
bool crestContact(vec3 p,float range,float behind,float incidence){
  if(vesselCount==0||range>=1900.||behind*max(.1,incidence)>.93)return false;
  vec2 sz=vec2(worldR*atan(p.x,worldR-p.y),p.z);
  for(int i=0;i<${maxVessels};i++){
    if(i>=vesselCount)break;
    vec4 hull=vesselHull[i];
    vec2 q=sz-vesselPose[i].xy;
    float reach=hull.y*.5+8.;
    if(hull.z>${minimumWakeSpeed}&&dot(q,q)<reach*reach)return true;
  }
  return false;
}

// Project the two footprint axes onto the direction being sampled.
// A one metre pixel along the river can still resolve a wave across it.
float footprint2(vec3 pixel,vec2 d){
  float a=dot(pixel.xy,d);
  return pixel.z*pixel.z*dot(d,d)+a*a;
}

// Integrate a Gaussian across the pixel by matching its first two
// moments. Widening a thin crest must preserve its integrated area.
float stripe(float d,float width,float span2){
  float variance=width*width+span2/6.;
  return width*inversesqrt(variance)*exp(-d*d/variance);
}

// Sample an air tracer in the river's frame. Short overlapping intervals
// follow the local current through bends without stretching the vortices.
vec4 bubbles(vec2 sz,vec2 velocity,float scale,float footprint){
  float lod=max(0.,log2(footprint*scale*256.));
  float f=fract(uTime/8.),g=fract(f+.5);
  float blend=smoothstep(0.,1.,abs(f*2.-1.));
  vec4 a=textureLod(canalFoam,(sz-velocity*(8.*f-4.))*scale,lod);
  vec4 b=textureLod(canalFoam,(sz-velocity*(8.*g-4.))*scale,lod);
  vec4 mean=vec4(.395,.524,.5,.5);
  return (mix(a,b,blend)-mean)*inversesqrt(1.-2.*blend*(1.-blend));
}

// Each source uses the finite-depth stationary-phase table. Its first
// branch vanishes at the critical speed. The transverse component of the
// wavevector in the second branch remains active at high speed.
float pressure(float bow,float tail,float crossTrack,vec2 dir,vec2 side,
               vec3 form,vec4 hull,vec3 pixel,float energy,inout HullWave w){
  float row=(clamp((hull.z-1.2)/11.8,0.,1.)*223.+.5)/224.;
  vec2 limits=textureLod(canalWake,vec2(.5/193.,row),0.).xy;
  bool twin=form.x>0.;
  int sources=twin&&canalQuality>0?4:2;
  // The compact approximation changes source at the tunnel centre.
  // Round that join over the projected footprint and carry its actual
  // derivative into both the surface slope and the orbital displacement.
  float nearest=0.,axisWeight=1.;
  if(twin&&canalQuality==0){
    float r=sqrt(crossTrack*crossTrack+.0225+min(.49,footprint2(pixel,side)/12.));
    nearest=r-form.x;
    axisWeight=crossTrack/r;
  }
  float strength=energy*.296*sqrt(hull.x/6.);
  float foam=0.;
  for(int j=0;j<4;j++){
    if(j>=sources)break;
    bool aft=(j&1)==1;
    float x=aft?tail+.81:bow-(twin?1.3:.57);
    if(x<=0.)continue;
    float across=crossTrack;
    if(twin)across=canalQuality>0?across+(j<2?-form.x:form.x):nearest;
    float y=abs(across);
    float angle=atan(y,x);
    float u=angle/limits.x;
    if(u>=1.05)continue;
    vec4 k=textureLod(canalWake,vec2((min(u,1.)*191.+1.5)/193.,row),0.);
    vec2 km=vec2(length(k.xy),length(k.zw));
    float outward=sign(across)*axisWeight;
    vec2 phase=x*k.xz-y*k.yw+vec2(.785,-.785);
    float phaseSign=aft?-.64:1.;
    if(twin)phaseSign*=canalQuality>0?.58:.81;
    vec2 cap=vec2(.39*(1.-smoothstep(.855,1.,limits.y)),1.);
    vec2 window=smoothstep(vec2(.053),vec2(.76),km*hull.x);
    float envelope=(1.-smoothstep(.94,1.05,u))*smoothstep(.1,2.76,x);
    envelope*=(.41+.70*smoothstep(.061,.22,angle))*inversesqrt(1.+.049*x);
    vec2 amp=cap*window*envelope*strength/(1.+.168*km*km);
    amp=min(amp,.19/max(km,.001))*phaseSign;

    // Project the spatial phase onto the elongated pixel footprint.
    // Resolved slope power plus the subpixel variance equals the
    // prefiltered wave power for a random phase.
    vec2 train=dir*k.x+side*(outward*k.y);
    vec2 fan=dir*k.z+side*(outward*k.w);
    vec2 bandwidth=vec2(footprint2(pixel,train),footprint2(pixel,fan));
    vec2 keep=exp(-bandwidth/24.)*(1.-smoothstep(vec2(4.),vec2(19.),bandwidth));
    // At long travel times the shorter divergent waves lose phase
    // coherence in the channel. Keep their slope power in roughness.
    keep*=exp(-.0041*x*km);
    vec2 steep=amp*km;
    w.micro+=.5*dot(steep*steep,1.-keep*keep);
    vec2 rise=amp*keep*cos(phase);
    vec2 change=amp*keep*sin(phase);
    w.height+=rise.x+rise.y;
    w.slope+=dir*dot(change,k.xz)+side*outward*dot(change,k.yw);
    // Orbital excursion at a free surface scales with coth(k H).
    // Limit the long-wave displacement as k tends to zero.
    vec2 drift=change/max(km*tanh(3.*km),.19);
    w.drift+=dir*dot(drift,k.xz)+side*outward*dot(drift,k.yw);
    vec2 crest=smoothstep(vec2(.083),vec2(.147),rise*km);
    foam+=.073*crest.x+.137*crest.y;
  }
  return foam;
}

// Nonlinear near field. The fine entries lift a narrow collar and shed
// a spreading shoulder wave. The stern feeds two turbulent jets, each
// with an aerated core and a slower mixing layer on either side.
void churn(vec2 sz,vec2 flow,vec2 dir,vec2 side,float bow,float tail,
           float crossTrack,float skin,float shoulderRate,vec3 form,
           vec4 hull,vec3 pixel,float wash,float caps,inout HullWave w){
  float beam=hull.x,speed=hull.z;
  float radial=abs(crossTrack),x=max(0.,bow),aft=max(0.,tail);
  float age=aft/max(.2,speed);
  bool twin=form.x>0.;
  vec2 outboard=side*clamp(crossTrack/max(form.x,1.6),-1.,1.);
  float across=footprint2(pixel,side);
  float width=sqrt(pixel.z*pixel.z+.137*dot(pixel.xy,pixel.xy));
  float load=smoothstep(1.24,9.7,speed);
  float core=twin?form.x+.063:beam*.22;
  float discharge=smoothstep(-.26,.43,tail);
  float turn=1.-exp(-.134*aft);
  // Extra backward advection is strongest at the nozzle. The outer
  // shear layer rolls outward, then the ambient current takes over.
  vec2 parcel=sz+dir*(2.35*turn)-outboard*(.61*turn);
  vec4 broad=bubbles(parcel,flow,1./36.7,width);
  vec4 curl=bubbles(parcel+1.28*broad.yz,flow,1./12.9,width);
  vec4 lace=vec4(0.),froth=vec4(0.);
  if(width<.39&&canalQuality>0){
    vec2 warped=parcel+.24*curl.yz;
    lace=bubbles(warped,flow,1./3.36,width)*(1.-smoothstep(.17,.39,width));
    if(width<.09){
      froth=bubbles(warped+.052*lace.yz,flow,1./.82,width)*(1.-smoothstep(.041,.09,width));
    }
  }
  float air=.46*broad.x+.65*curl.x+.43*lace.x+.31*froth.x;
  float twist=.91*broad.y+.52*curl.y+.147*lace.y;
  float mixage=smoothstep(.0,2.3,age);
  float bend=.15+turn*1.26+mixage;
  float run=abs(crossTrack+twist*bend)-core;
  float spread=.57+.066*aft+.56*turn;
  float jet=stripe(run,spread,across);
  float rim=stripe(abs(run)-(.83+.135*aft+.63*turn),.44+.042*aft,across);
  float pool=stripe(crossTrack+.59*twist,.548*beam+.069*aft,across);
  float drive=wash*discharge*exp(-age*.34);
  float turbulent=drive*(jet+.73*rim+.44*pool);
  float boiling=drive*(1.-smoothstep(.12,1.2,age));
  float fill=jet*(1.07-.50*mixage)+.69*rim+.16*pool;
  float film=clamp(fill*drive*(.74+1.36*air)+.25*boiling*jet,0.,1.);
  // The same tracer lifts and tilts the churn. Undo the channel
  // scales in rollers.js and multiply by the distance between the two
  // samples used for each centred difference.
  float agitation=load*turbulent;
  float relief=(2.*239./(256.*178.))*(.48*12.9*curl.y+.34*3.36*lace.y+.25*.82*froth.y);
  w.height+=agitation*relief+.104*boiling*jet;
  w.slope+=agitation*(.48*curl.zw+.34*lace.zw+.25*froth.zw);
  w.micro+=agitation*(.0023+.0046*smoothstep(.03,.36,width));
  w.drift+=agitation*(.19*curl.yz+outboard*.22-dir*.11);

  float runUp=smoothstep(.03,1.54,x)*wash*(.37+.72*load);
  float nozzle=clamp(2.08/speed,.156,.31);
  vec2 lipNormal=outboard+dir*(nozzle+shoulderRate);
  float lip=skin-.104-nozzle*x+twist*(.147+.029*x);
  float roll=.57+.058*x;
  float width2=footprint2(pixel,lipNormal);
  float peak=stripe(lip,roll,width2);
  float trough=stripe(lip-1.96*roll,1.64*roll,width2);
  float amplitude=.338*runUp*exp(-.086*max(.0,x-3.));
  float dh=-2.*lip*peak/(roll*roll+width2/6.);
  dh+=.944*(lip-1.96*roll)*trough/(2.69*roll*roll+width2/6.);
  w.height+=amplitude*(peak-.472*trough);
  w.slope+=amplitude*lipNormal*dh;
  w.drift+=amplitude*lipNormal*(dh*.47);
  float contact=skin-.043+.18*twist;
  float collar=stripe(max(0.,contact),.29+.014*x,across);
  if(twin)collar*=smoothstep(form.x-.72,form.x-.08,radial);
  collar*=runUp*(1.-smoothstep(-.56,1.6,tail));
  float breaking=runUp*peak*exp(-.133*max(.0,x-3.));
  float bubble=breaking+collar*.91;
  float heave=1.+.41*broad.y+.67*curl.y+.39*lace.y;
  float entry=(.068+.245*exp(-.19*max(0.,x-3.)))*heave;
  // The collar feeds the outgoing ridge. Share the displacement
  // where the nascent wave still lies against the paint.
  w.height+=collar*entry*(1.-peak)+breaking*(.064+.076*curl.y+.04*lace.y);
  w.slope+=bubble*(.42*curl.zw+.29*lace.zw+.21*froth.zw);
  w.micro+=bubble*.0032+caps*.0017;
  float white=(1.04*breaking+.87*collar+caps)*(.789+1.08*air);
  w.foam=max(w.foam,clamp(film+white,0.,1.));
}

HullWave trailingWaves(vec2 sz,vec3 pixel,float range){
  HullWave w=HullWave(vec2(0.),vec2(0.),0.,0.,0.,1.);
  if(range>=1900.||vesselCount==0)return w;
  float weight=1.-smoothstep(1420.,1900.,range);
  for(int i=0;i<${maxVessels};i++){
    if(i>=vesselCount)break;
    vec4 boat=vesselPose[i],hull=vesselHull[i];
    vec2 q=sz-boat.xy;
    float d2=dot(q,q);
    if(d2>hull.w*hull.w)continue;
    float along=-dot(q,boat.zw);
    float bow=along+.5*hull.y,tail=along-.5*hull.y;
    if(bow< -1.7)continue;
    float bank;
    vec2 flow=canalFlow(sz,bank);
    vec2 tangent=normalize(flow);
    float turn=smoothstep(min(hull.y,64.),110.,along)*.43;
    // At a cross-channel heading the tangent has no preferred
    // direction. Ease the turn to zero there to avoid a heading flip.
    float bearing=clamp(dot(boat.zw,tangent)*2.2,-1.,1.);
    vec2 dir=normalize(mix(boat.zw,tangent*bearing,turn));
    vec2 side=vec2(-dir.y,dir.x);
    float crossTrack=dot(q,side),radial=abs(crossTrack);
    // Near the critical Froude number the pressure wedge opens
    // almost sideways. The broad-phase slope limit of 1.1 is only
    // safe outside these rows of the 3 m dispersion table.
    bool broad=hull.z>5.08&&hull.z<7.8;
    if(!broad&&radial>hull.x+max(0.,bow)*1.1+3.)continue;
    vec3 form=vesselShape[i];
    bool twin=form.x>0.&&form.y>0.&&form.z>0.;
    float edge=radial-hull.x*.49,skin=edge,rate=0.;
    if(twin){
      float station=clamp(1.-bow/form.z,0.,1.);
      float shoulder=form.y*(1.-.974*station*station);
      rate=1.948*form.y*station/form.z;
      skin=radial-form.x-shoulder;
      edge=max(edge,abs(radial-form.x)-shoulder);
    }
    w.occlusion*=1.-.52*weight*exp(-max(0.,edge)*1.52)*smoothstep(-1.2,1.,bow)*(1.-smoothstep(-.4,2.,tail));
    float wash=smoothstep(${minimumWakeSpeed},3.3,hull.z)*weight;
    if(wash<.001)continue;
    wash*=1.-smoothstep(.45*hull.w,hull.w,length(q));
    float age=max(.0,tail)/max(hull.z,.2);
    // An irregular current shears the older part of the train. A smooth
    // cross-section drift breaks perfect parallelism far downstream.
    float phase=smoothstep(1.,16.,bow);
    vec4 streak=bubbles(sz,flow,1./85.3,.79);
    float crossTide=phase*(.83+.67*smoothstep(0.,12.,age))*streak.y;
    float alongTide=-dot(q,dir)-along;
    float caps=pressure(bow+alongTide,tail+alongTide,crossTrack+crossTide,dir,side,form,hull,pixel,
      wash*exp(-age*.084)*(1.+phase*.37*streak.x),w);
    if(radial>hull.x+4.+.25*max(0.,bow)||age>17.){
      w.foam=max(w.foam,min(1.,caps*.65));
      continue;
    }
    churn(sz,flow,dir,side,bow,tail,crossTrack,skin,rate,form,hull,pixel,wash,caps,w);
  }
  return w;
}
`;
