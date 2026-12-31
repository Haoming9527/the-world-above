import {Vector2} from 'three';

// Cross section in millimetres. A parabolic shoulder drops into the
// gasket around the flat face. Its slope runs from zero to 2 * drop / run.
export const meterGlass=Object.freeze({
  width:63,thickness:1.2,index:1.52,gap:.59,run:1.69,drop:.91,crown:.16
});
const pitch=100/meterGlass.width;

// The dock reader already occupies tile 14 of the bicycle atlas. Drive
// those same triangles with a live segmented LCD, behind the existing
// glass. No additional samplers, image uploads or overlaid geometry.
const display=/*glsl*/`
uniform vec2 uCycleLCD;
const float glassIndex=${meterGlass.index};
const float glassDepth=${(meterGlass.thickness*pitch).toFixed(4)};
const float panelGap=${(meterGlass.gap*pitch).toFixed(4)};
const float rollWidth=${(meterGlass.run*pitch).toFixed(4)};
const float rollSlope=${(2*meterGlass.drop/meterGlass.run).toFixed(4)};
const float glassBend=${(2*meterGlass.crown*pitch/(50*50)).toFixed(6)};
// Signed distance from the aperture printed under the cover. A unit
// here spans 0.63 mm across the head unit, 0.615 mm along it.
float windowEdge(vec2 p){
  vec2 q=abs(p-50.)-42.;
  return length(max(q,0.))+min(max(q.x,q.y),0.)-5.;
}
// Snell displacement between the front face and the printed mask.
vec2 intoGlass(vec3 ray){
  return ray.xy*glassDepth*inversesqrt(glassIndex*glassIndex-dot(ray.xy,ray.xy));
}
float screenBox(vec2 p,vec2 halfSize){
  vec2 d=abs(p)-halfSize;
  return max(d.x,d.y);
}
float segment(vec2 p){
  p=abs(p);
  return max(p.y-2.67,(p.x+p.y-9.61)*.707);
}
// The two distances select the lit traces and all seven electrodes.
// The latter stay faintly visible under the polarizer in daylight.
vec2 numeral(vec2 p,int n){
  const int glyph[11]=int[11](63,6,91,79,102,109,125,7,127,111,0);
  int mask=glyph[n];
  int horizontal=abs(p.y)<10.?64:(p.y>0.?1:8);
  int vertical=p.x>0.?(p.y>0.?2:4):(p.y>0.?32:16);
  vec2 d=abs(abs(p)-vec2(10.,20.));
  float h=segment(vec2(p.x,min(abs(p.y),d.y)));
  float v=segment(vec2(abs(p.y)-10.,d.x));
  return vec2(min((mask&horizontal)!=0?h:99.,(mask&vertical)!=0?v:99.),min(h,v));
}
float unitMark(vec2 p){
  // KM/H. The letters share the lower bezel of the display.
  float k=min(screenBox(p,vec2(.91,4.8)),screenBox(vec2(p.x-abs(p.y)-.6,p.y),vec2(1.22,4.8)));
  p.x-=12.7;
  float m=min(screenBox(vec2(abs(p.x)-3.94,p.y),vec2(.91,4.8)),
              screenBox(vec2(p.y-abs(p.x)*1.44+.94,p.y),vec2(1.45,4.8)));
  p.x-=9.74;
  float slash=screenBox(vec2(p.x-p.y*.41,p.y),vec2(.79,5.02));
  p.x-=9.35;
  float h=min(screenBox(vec2(abs(p.x)-3.26,p.y),vec2(.91,4.8)),screenBox(p,vec2(3.26,.89)));
  return min(min(k,m),min(slash,h));
}
vec3 readMeter(vec2 p,float aa){
  bool parked=uCycleLCD.x<0.;
  int speed=parked?750:int(uCycleLCD.x);
  // Keep the columns fixed when the tens digit blanks at 9.9 km/h.
  // The smaller decimal digit sits on the same baseline as the units.
  vec2 q=p-vec2(21.,51.);
  q.x-=.055*q.y;
  vec2 digits=numeral(q,speed<100?10:speed/100);
  q.x-=30.;
  digits=min(digits,numeral(q,(speed/10)%10));
  q.x-=31.;
  if(parked){
    float slash=screenBox(vec2(q.x-q.y*.54,q.y),vec2(1.42,12.));
    vec2 dotPos=q.y>0.?vec2(-5.,8.):vec2(5.,-8.);
    digits.x=min(digits.x,min(slash,abs(length(q-dotPos)-2.8)-1.32));
  }else{
    digits=min(digits,numeral((q+vec2(0.,7.2))/.68,speed%10)*.68);
    digits.x=min(digits.x,length(q+vec2(13.5,19.5))-2.84);
  }
  vec2 power=p-vec2(49.,85.);
  vec2 corner=abs(power)-vec2(10.8,4.2);
  float border=abs(length(max(corner,0.))+min(max(corner.x,corner.y),0.)-1.2)-.88;
  float tip=screenBox(power-vec2(14.,0.),vec2(1.34,2.81));
  float bars=screenBox(vec2(mod(power.x+10.,5.)-2.5,power.y),vec2(1.83,3.26));
  float status=min(min(border,tip),max(bars,abs(power.x+2.5)-7.5));
  if(!parked)status=min(status,unitMark(p-vec2(33.,15.)));
  // The diffuser under the segments softens the luminous edge before
  // the lens resolves it. Keep the unlit electrodes less distinct.
  vec2 traces=1.-smoothstep(-aa,aa,digits);
  float fringe=1.-smoothstep(-aa-2.15,aa+2.15,digits.x);
  vec3 back=vec3(.0015,.008,.007)+vec3(.005,.009,.008)*traces.y*uCycleLCD.y;
  float legend=(1.-smoothstep(-aa,aa,status))*(1.-smoothstep(1.5,4.6,aa));
  // Two emitters feed the light guide along the bottom edge. Their
  // pools overlap higher up and weaken towards the far corners.
  vec2 left=p-vec2(24.,-12.),right=p-vec2(76.,-12.);
  float guide=.26+1.11/(1.+dot(left,left)*.00077)+1.06/(1.+dot(right,right)*.00077);
  vec3 ink=vec3(.60,.91,.78)*mix(traces.x,fringe,.28)+vec3(.22,.64,.53)*legend;
  return (back+ink*guide*(parked?.74:1.12))*uCycleLCD.y;
}
`;

// Use the same handlebar coordinates as the fork before steering. The
// steel under the bell foot and stem collar is sheltered from polishing.
const collars=/*glsl*/`
  if(position.y>1.035&&position.y<1.09&&position.z>.11&&position.z<.22&&
      all(equal(floor(4.*uv),vec2(1.,3.)))&&color.r>.13){
    float bellFoot=1.-smoothstep(.013,.035,abs(position.x+.133));
    float stem=1.-smoothstep(.017,.045,abs(position.x));
    float shade=max(.25*stem,.7*bellFoot*smoothstep(-.5,.72,normal.y));
    vColor.rgb*=1.-vec3(.89,.96,1.)*shade;
  }
`;

export function instrument(material,hasProbe){
  const meter={value:new Vector2(-1,1)};
  // The cover glass filters the backlight. Take its reflection from
  // the same moving radiance probe as the nearby brass, including the
  // surrounding streets when the steering head or viewer turns.
  const coating=hasProbe?`
    float diffuseLight=dot(irradiance,vec3(.08,.19,.048));
    float gain=mix(.39,.91,smoothstep(.034,.46,diffuseLight+.52*available*uDay));
    float grazing=1.-clamp(dot(geometryViewDir,geometryNormal),0.,1.);
    float f0=pow((glassIndex-1.)/(glassIndex+1.),2.);
    float fresnel=f0+(1.-f0)*pow(grazing,5.);
    // The outer face sees the rider as well as the sky. The weaker
    // internal reflection traverses the tinted cover twice.
    vec3 world=reflected;
    #ifdef CYCLE_MIRROR
      vec3 v=normalize(uWorldToBars*ray);
      vec4 rider=riderReflection(vWorkshop.xyz,v,.005+1.1*material.roughness*material.roughness);
      world=rider.rgb+reflected*(1.-rider.a);
    #endif
    vec3 through=vec3(.886,.972,.959)*(1.-fresnel);
    // Irradiance on the cover includes nearby shadows from the bicycle.
    vec3 beam=reflectedLight.directDiffuse/max(material.diffuseContribution,vec3(.001));
    // The screen receives some daylight through the mask. Its rim
    // shades the polarizer on the sunward side of the recess.
    #ifdef USE_NORMALMAP_TANGENTSPACE
      vec3 sun=transpose(tbn)*mat3(viewMatrix)*uLocalKey;
      vec2 lightAtMask=p+panelGap*sun.xy/max(.12,sun.z);
      float border=1.-smoothstep(-aa-.76,aa+.76,windowEdge(lightAtMask));
      image+=vec3(.012,.017,.016)*beam*border*aperture;
    #endif
    vec3 glare=reflectedLight.directSpecular;
    // Below the aperture the front polarizer reflects alongside the
    // uncoated back surface of the glass.
    vec3 lens=image*gain*through+world*(fresnel+(.039+.031*aperture)*through*through);
    lens+=glare/(1.+mix(3.2,.86,bevel)*glare);
    vec3 grit=vec3(.262,.204,.146)*(irradiance*RECIPROCAL_PI+beam);
    outgoingLight=mix(lens,grit,dust);
  `:'outgoingLight=image+reflectedLight.indirectSpecular;';
  const key=material.customProgramCacheKey(),before=material.onBeforeCompile;
  material.customProgramCacheKey=()=>key+'-road-reader-5-'+Number(hasProbe);
  material.onBeforeCompile=function(shader,renderer){
    before.call(this,shader,renderer);
    shader.uniforms.uCycleLCD=meter;
    shader.vertexShader=shader.vertexShader.replace('#include <color_vertex>','#include <color_vertex>\n'+collars);
    shader.fragmentShader=display+shader.fragmentShader
      .replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        // The burnished brass and lever swatch keeps sharper probe
        // reflections than the satin nickel tubes.
        vec2 finishTile=floor(4.*vMapUv);
        vec2 footprint=fwidth(vMapUv)*(1024./232.);
        if(all(equal(finishTile,vec2(2.,2.)))){
          roughnessFactor*=.72;
          // Across the spun brass, the turned tool marks follow the
          // lathe profile. Filter them before they shimmer in motion.
          if(vColor.r>1.75*vColor.b){
            float height=(1024.*vMapUv.y-524.)/232.;
            float turns=height*59.;
            float score=(abs(fract(turns)-.5)-.25)*(1.-smoothstep(.19,.53,59.*footprint.y));
            // Rolled lip and central screw trap water. The raised
            // shoulder is wiped clean whenever the bell is polished.
            float rim=1.-smoothstep(.20,.49,height)+.91*smoothstep(.81,.91,height);
            float lip=1.-smoothstep(.009,.062,abs(height-.33));
            diffuseColor.rgb*=1.-rim*vec3(.35,.39,.43)+.09*lip+.073*score;
            roughnessFactor+=.15*rim-.04*lip+.066*score-.043;
          }
        }
        bool reader=all(equal(finishTile,vec2(2.,0.)));
        vec2 glass,edgeNormal;
        float aa,edge,dust,bevel;
        if(reader){
          glass=(vMapUv*1024.-vec2(524.,12.))*(100./232.);
          aa=max(.1,55.*length(footprint));
          edge=windowEdge(glass);
          // The outer edge rolls down to a black rubber seal.
          // Broaden the reflection as its normal turns across a pixel.
          edgeNormal=max(abs(glass-50.)-42.,0.)*sign(glass-50.);
          edgeNormal/=max(1.,length(edgeNormal));
          bevel=clamp((edge-.15)/rollWidth,0.,1.)*(1.-smoothstep(1.1,3.4,aa));
          // The adjacent stippled atlas tile breaks up the fine dust
          // trapped at the gasket, leaving the wiped centre clear.
          float grain=texture2D(map,vMapUv+vec2(.25,0.)).r;
          dust=.145*smoothstep(-4.8,.9,edge)*smoothstep(.55,.752,grain);
          // A fleck caught in a wiping cloth scuffs a short arc. Spread
          // its subpixel coverage as the same cover recedes from view.
          float drag=abs(length(glass-vec2(93.,-40.))-135.);
          float rub=(1.-smoothstep(7.,37.,glass.x))*smoothstep(.46,.67,grain);
          dust+=.087*rub*(1.-smoothstep(0.,.18+aa,drag))/(.18+aa);
          diffuseColor.rgb=vec3(.004,.012,.011);
          roughnessFactor=.081+.64*dust+.39*sqrt(min(1.,aa))*smoothstep(-1.,.7,edge);
        }
      `)
      .replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        #ifdef USE_NORMALMAP_TANGENTSPACE
          if(reader){
            vec2 slope=(glass-50.)*glassBend+edgeNormal*(rollSlope*bevel);
            normal=normalize(normal+tbn[0]*slope.x+tbn[1]*slope.y);
          }
        #endif
      `)
      .replace('#include <opaque_fragment>',`
        if(reader){
          vec2 mask=glass,p=glass;
          #ifdef USE_NORMALMAP_TANGENTSPACE
            vec3 sight=transpose(tbn)*geometryViewDir;
            mask-=intoGlass(sight);
            p=mask-panelGap*sight.xy/max(.16,sight.z);
          #endif
          float aperture=1.-smoothstep(-aa,aa,windowEdge(mask));
          float shade=1.-.54*smoothstep(-3.3,.32,windowEdge(p));
          vec3 image=mix(vec3(.002,.004,.004),readMeter(p,aa)*shade,aperture);
          ${coating}
        }
        #include <opaque_fragment>
      `);
  };
  return function update(state,night){
    const tenths=Math.min(999,Math.round(Math.abs(state.speed||0)*36));
    meter.value.set(state.riding?tenths:-1,1-.78*night);
  };
}
