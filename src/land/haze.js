// Each rule uses symmetric pairs of Gauss–Legendre points. Incoming
// legs end near the axis. They see less water than a rim-to-rim chord.
function columnRule(name,nodes,weights){
  const type='vec'+nodes.length;
  return /*glsl*/`// Mean density of dry air, then suspended water. In the rotating frame
// the centrifugal potential varies quadratically along a chord, so its
// exact mean uses the midpoint and the second moment of the segment.
// A 225 m e-folding depth keeps the wet layer near the spring-fed rim.
vec2 ${name}Column(vec2 start,vec2 finish){
  vec2 middle=(start+finish)*.5-vec2(0.,worldR);
  vec2 span=(finish-start)*.5;
  float center=dot(middle,middle), extent=dot(span,span);
  float potential=max(0.,worldR*.5-(center+extent/3.)*(.5/worldR));
  float density=exp2(-.000166994*potential);
  const ${type} p=${type}(${nodes});
  const ${type} w=${type}(${weights});
  ${type} radius=center+p*p*extent;
  ${type} crossing=2.*p*dot(middle,span);
  ${type} a=min(${type}(0.),sqrt(max(radius+crossing,${type}(0.)))-worldR);
  ${type} b=min(${type}(0.),sqrt(max(radius-crossing,${type}(0.)))-worldR);
  float water=dot(w,exp2(a*.0064)+exp2(b*.0064));
  return vec2(density,water);
}

vec3 ${name}Transmission(vec3 a,vec3 b){
  vec2 profile=${name}Column(a.xy,b.xy);
  vec3 medium=vec3(.584,.751,1.033)*profile.x+profile.y*(.38+uMist*.83);
  return exp(-medium*(uExtinction*distance(a,b)));
}`;
}

export const airGLSL=/*glsl*/`
uniform float uExtinction;
uniform float uHour;
uniform float uNight;
uniform float uDay;
uniform float uTime;
uniform float uMist;
uniform float uTwilight;
uniform vec3 uAir;
uniform vec3 uSkylight;
uniform vec3 uFlux;
uniform vec3 uSun;
uniform vec3 uAperture;
const float worldR=2560.;
const float worldL=20480.;
const float hPi=3.14159265359;
float heightAt(vec3 p){return worldR-length(p.xy-vec2(0.,worldR));}
vec3 groundUp(vec3 p){return vec3(normalize(vec2(0.,worldR)-p.xy),0.);}
vec3 dirLight(vec3 p){return normalize(uAperture-p);}
${columnRule('air',[.238619186,.661209386,.932469514],[.233956967,.180380787,.085662246])}
${columnRule('incoming',[.339981044,.861136312],[.326072577,.173927423])}

// Henyey-Greenstein, both directions measured from eye to source.
vec3 lobeAir(float g,vec3 m){
  vec3 inv=inversesqrt((1.-g)*(1.-g)+2.*g*(1.-m));
  return (.07957747*(1.-g*g))*inv*inv*inv;
}
vec3 pathAngles(float ahead,float across2,float extent){
  vec3 b=ahead-vec3(.112701665,.5,.887298335)*extent;
  return clamp(b*inversesqrt(max(vec3(.000001),b*b+across2)),-1.,1.);
}
vec3 pathWeights(float opticalDepth){
  // The common extinction factor divides out of all three weights.
  float e=exp(-.387298335*opticalDepth);
  vec3 w=vec3(5.,8.*e,5.*e*e);
  return w/dot(w,vec3(1.));
}
vec3 airSegment(vec3 color,vec3 origin,vec3 world){
  vec3 view=world-origin;
  float range=length(view);
  if(range<.001)return color;
  vec3 dir=view/range;
  vec3 toSun=uAperture-origin;
  float D=max(.001,length(toSun));
  float forward=dot(toSun,dir);
  float mu=clamp(forward/D,-1.,1.);
  vec2 profile=airColumn(origin.xy,world.xy);
  float wet=profile.y*(.38+uMist*.83);
  vec3 clear=vec3(.584,.751,1.033)*profile.x;
  vec3 optical=range*uExtinction*(clear+wet);
  vec3 T=exp(-optical);
  float dawn=clamp(uTwilight*1.223,.0,1.);
  float skyScale=mix(1.,mix(1.081,.793,dawn),uDay);
  vec3 sky=uAir*((.43+.185*mu*mu)*skyScale);
  vec3 mist=uMist*vec3(.077,.061,.052)*profile.y*uDay;
  vec3 haze=(sky+mist)*(1.-T);
  if(uFlux.r>0.){
    // The solar image is nearby on this scale. A ray several degrees off
    // centre sees a different angle at every point. Integrate the two
    // aerosol lobes over the illuminated segment. The relative weights
    // include loss to each sample, approximated by the middle band.
    float chord=min(D,range);
    vec3 transverse=toSun-dir*forward;
    vec3 m=pathAngles(forward,dot(transverse,transverse),chord);
    vec3 opticalToSun=optical*(chord/range);
    vec3 weights=pathWeights(opticalToSun.y);
    vec3 phase=mix(.09,.18,dawn)*lobeAir(.861,m)
        +mix(.026,.036,dawn)*lobeAir(.951,m);
    // The first and last openings have amber-coated secondary vanes.
    // Their off-axis light reddens the aerosol without tinting the sky.
    vec3 source=mix(vec3(1.),vec3(1.,.565,.251),dawn)*uFlux;
    vec3 stations=phase*weights;
    vec3 span=dir*chord;
    vec3 paths=stations.x*incomingTransmission(origin+span*.112701665,uAperture)+
               stations.y*incomingTransmission(origin+span*.5,uAperture)+
               stations.z*incomingTransmission(origin+span*.887298335,uAperture);
    haze+=source*paths*(1.-exp(-opticalToSun));
  }
  return color*T+haze;
}
vec3 lightThroughAir(vec3 color,vec3 world){
  return airSegment(color,cameraPosition,world);
}
`;
export const landVertex=/*glsl*/`
varying vec3 vP;
varying vec3 vN;
varying vec2 vT;
#include <common>
#include <logdepthbuf_pars_vertex>
void main(){
  vP=(modelMatrix*vec4(position,1.)).xyz;
  vN=mat3(modelMatrix)*normal;
  vT=uv;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  #include <logdepthbuf_vertex>
}`;
export const worldFragment=(body)=>`
  varying vec3 vP;
  varying vec3 vN;
  varying vec2 vT;
  #include <common>
  #include <logdepthbuf_pars_fragment>
  ${airGLSL}
  ${body}
`;
