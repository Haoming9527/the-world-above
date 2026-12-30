import {fetchGLSL,scales,heights} from './fetch.js';
import {span} from './fields.js';
import {maxVessels,wakeGLSL} from './wake.js';
export {maxVessels};

export const surfaceGLSL=/*glsl*/`
uniform sampler3D canalWaves;
uniform sampler2D canalCurrent;
uniform sampler2D canalGrain;
uniform int canalQuality;
struct WaterState {
  vec2 slope;
  float height;
  float micro;
  float focus;
  float foam;
  float occlusion;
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

vec2 canalFlow(vec2 sz,out float bank){
  vec4 area=textureLod(canalCurrent,sz/vec2(${span.toFixed(1)},worldL)+.5,0.);
  vec2 tangent=normalize(area.rg*2.-1.);
  bank=(area.b*255.-64.)/1.5;
  float halfWidth=area.a*127.5;
  float mid=smoothstep(0.,.82,bank/max(1.,halfWidth));
  float speed=.43*(100./max(74.,halfWidth))*(.42+.58*mid);
  return tangent*speed;
}

${wakeGLSL}

${fetchGLSL}
WaterState riverWaves(vec2 sz,float width,float anisotropy,HullWave hull) {
  WaterState w;
  float bank;
  vec2 flow=canalFlow(sz,bank);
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
  // Backtrace short facets to the surface before the pressure wave and
  // the propulsors moved them. The stationary survey and wind stay put.
  vec2 smallUV=turn*(sz-hull.drift)/3.91;
  vec4 ripple=transportWave(smallUV+.435,turn*flow/3.91,time*1.892+.21,max(0.,footprint+.81));
  vec4 fine=vec4(0.);
  if(width<.21&&canalQuality>0) {
    float l=max(0.,log2(size*128./.92));
    fine=spectrum((sz-hull.drift-vec2(.13,.21)*uTime)/.92,time*4.13+.48,l);
  }
  // Energy shifts from resolved slopes into the unresolved BRDF lobe.
  vec2 small=transpose(turn)*ripple.rg;
  w.slope=wind*(${scales[0].toFixed(7)}*train.rg+${scales[1]}*swell.rg+${scales[2]}*small+${scales[3]}*fine.rg);
  w.height=wind*(${heights[0].toFixed(7)}*train.b+${heights[1]}*swell.b+${heights[2].toFixed(7)}*ripple.b+${heights[3].toFixed(7)}*fine.b);
  float variance=.000082+.000105*smoothstep(.011,.074,size)
    +.00048*smoothstep(.058,.36,size)+.00098*smoothstep(.30,1.45,size)
    +.00030*smoothstep(1.15,3.45,size);
  vec4 gravity=longWaves(sz,size,bank,wind);
  w.slope+=gravity.xy;
  w.height+=gravity.z;
  w.micro=.000068+wind*wind*variance+gravity.w;
  w.focus=swell.a*.7+ripple.a*1.85;
  w.slope+=hull.slope;
  w.height+=hull.height;
  w.micro+=hull.micro;
  w.foam=hull.foam;w.occlusion=hull.occlusion;
  return w;
}
`;
