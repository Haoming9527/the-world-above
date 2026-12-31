import {Vector2} from 'three';

// The dock reader already occupies tile 14 of the bicycle atlas. Drive
// those same triangles with a live segmented LCD, behind the existing
// glass. No additional samplers, image uploads or overlaid geometry.
const display=/*glsl*/`
uniform vec2 uCycleLCD;
float screenBox(vec2 p,vec2 halfSize){
  vec2 d=abs(p)-halfSize;
  return max(d.x,d.y);
}
float segment(vec2 p){
  p=abs(p);
  return max(p.y-2.67,(p.x+p.y-9.61)*.707);
}
float numeral(vec2 p,int n){
  const int glyph[10]=int[10](63,6,91,79,102,109,125,7,127,111);
  int mask=glyph[n];
  int horizontal=abs(p.y)<10.?64:(p.y>0.?1:8);
  int vertical=p.x>0.?(p.y>0.?2:4):(p.y>0.?32:16);
  vec2 d=abs(abs(p)-vec2(10.,20.));
  float edge=(mask&horizontal)!=0?segment(vec2(p.x,min(abs(p.y),d.y))):99.;
  if((mask&vertical)!=0)edge=min(edge,segment(vec2(abs(p.y)-10.,d.x)));
  return edge;
}
float unitMark(vec2 p){
  // KM/H. The letters share the lower bezel of the display.
  float k=min(screenBox(p,vec2(.91,4.8)),screenBox(vec2(p.x-abs(p.y)-.6,p.y),vec2(1.22,4.8)));
  p.x-=12.7;
  float m=min(screenBox(vec2(abs(p.x)-3.94,p.y),vec2(.91,4.8)),
              screenBox(vec2(p.x,abs(p.x)*1.44-p.y-.94),vec2(3.53,1.45)));
  p.x-=9.74;
  float slash=screenBox(vec2(p.x-p.y*.41,p.y),vec2(.79,5.02));
  p.x-=9.35;
  float h=min(screenBox(vec2(abs(p.x)-3.26,p.y),vec2(.91,4.8)),screenBox(p,vec2(3.26,.89)));
  return min(min(k,m),min(slash,h));
}
vec3 readMeter(vec2 p,float aa){
  bool parked=uCycleLCD.x<0.;
  int speed=parked?750:int(uCycleLCD.x);
  vec2 q=p-vec2(parked?23.:20.,51.);
  q.x-=.055*q.y;
  if(speed<100)q.x+=15.;
  float digits=speed<100?100.:numeral(q,speed/100);
  q.x-=30.;
  digits=min(digits,numeral(q,(speed/10)%10));
  q.x-=31.;
  if(parked){
    float slash=screenBox(vec2(q.x-q.y*.54,q.y),vec2(1.42,12.));
    vec2 dotPos=q.y>0.?vec2(-5.,8.):vec2(5.,-8.);
    digits=min(digits,min(slash,abs(length(q-dotPos)-2.8)-1.32));
  }else{
    digits=min(digits,numeral((q-vec2(0.,7.))/.64,speed%10)*.64);
    digits=min(digits,length(q+vec2(11.4,19.5))-2.84);
  }
  vec2 power=p-vec2(49.,86.);
  float border=abs(screenBox(power,vec2(12.,5.4)))-.88;
  float tip=screenBox(power-vec2(14.,0.),vec2(1.34,2.81));
  float bars=screenBox(vec2(mod(power.x+10.,5.)-2.5,power.y),vec2(1.83,3.26));
  float status=min(min(border,tip),max(bars,abs(power.x+2.5)-7.5));
  if(!parked)status=min(status,unitMark(p-vec2(33.,13.)));
  float live=1.-smoothstep(-aa,aa,digits);
  vec3 back=vec3(.005,.022,.019)*(.87+p.y*.0026);
  vec3 ink=vec3(.69,.96,.82)*live+vec3(.22,.64,.53)*(1.-smoothstep(-aa,aa,status));
  return (back+ink*(parked?.74:1.18))*uCycleLCD.y;
}
`;

export function instrument(material,hasProbe){
  const meter={value:new Vector2(-1,1)};
  // The cover glass filters the backlight. Take its reflection from
  // the same moving radiance probe as the nearby brass, including the
  // surrounding streets when the steering head or viewer turns.
  const coating=hasProbe?`
    float diffuseLight=dot(irradiance,vec3(.08,.19,.048));
    float gain=mix(.34,.9,smoothstep(.034,.46,diffuseLight+.52*available*uDay));
    float grazing=1.-clamp(dot(geometryViewDir,geometryNormal),0.,1.);
    float fresnel=.066+.934*pow(grazing,5.);
    vec3 image=readMeter(p,aa)*gain;
    vec3 glare=reflectedLight.directSpecular;
    outgoingLight=mix(image,reflected,fresnel)+.155*glare/(1.+glare);
  `:'outgoingLight=readMeter(p,aa)+reflectedLight.indirectSpecular;';
  const key=material.customProgramCacheKey(),before=material.onBeforeCompile;
  material.customProgramCacheKey=()=>key+'-road-reader-2-'+Number(hasProbe);
  material.onBeforeCompile=function(shader,renderer){
    before.call(this,shader,renderer);
    shader.uniforms.uCycleLCD=meter;
    shader.fragmentShader=display+shader.fragmentShader
      .replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        // The burnished brass and lever swatch keeps sharper probe
        // reflections than the satin nickel tubes.
        vec2 finishTile=floor(4.*vMapUv);
        if(all(equal(finishTile,vec2(2.,2.)))){
          roughnessFactor*=.72;
          // The rim of the brass bell accumulates more tarnish than
          // the crown. Its rolled lip and top screw trap moisture.
          if(vColor.r>1.75*vColor.b){
            float height=(1024.*vMapUv.y-524.)/232.;
            float rim=1.-smoothstep(.12,.48,height)+.62*smoothstep(.8,.97,height);
            diffuseColor.rgb*=1.-rim*vec3(.254,.291,.33);
            roughnessFactor+=.129*rim;
          }
        }
        if(all(equal(finishTile,vec2(2.,0.)))){
          diffuseColor.rgb=vec3(.004,.012,.011);
          roughnessFactor=.093;
        }
      `)
      .replace('#include <opaque_fragment>',`
        if(all(equal(floor(4.*vMapUv),vec2(2.,0.)))){
          vec2 p=(vMapUv*1024.-vec2(524.,12.))*(100./232.);
          float aa=max(.115,.61*length(fwidth(p)));
          ${coating}
        }
        #include <opaque_fragment>
      `);
  };
  return function update(state,night){
    const tenths=Math.min(999,Math.round((state.speed||0)*36));
    meter.value.set(state.riding?tenths:-1,1-.78*night);
  };
}
