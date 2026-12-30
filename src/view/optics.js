import * as T from 'three';
import {HOME,clamp,mix,smooth} from '../base/space.js';

// Four levels of scatter. Keep the aperture disc within the dynamic range
// of half precision. Ignore isolated hot pixels when constructing the coarser
// kernel. Exposure is metered from a separate log-domain sample.
export function lensTransport(screenPass,hdrTarget,renderer,sceneCamera,rig,quality){
  const m=()=>new T.WebGLRenderTarget(1,1,{depthBuffer:false});
  let dark=m(),bright=m(),primed=false;
  const u={
    uSource:{value:null},uSize:{value:new T.Vector2()},uOld:{value:null},uDt:{value:0},
    uNominal:{value:1},uNight:{value:0},uFirst:{value:true},
  };
  const meter=screenPass(u,/*glsl*/`
    uniform sampler2D uSource;
    uniform sampler2D uOld;
    uniform float uDt;
    uniform float uNominal;
    uniform float uNight;
    uniform bool uFirst;
    void main(){
      float acc=0.,mass=0.;
      for(int i=0;i<12;i++)for(int j=0;j<8;j++){
        vec2 p=(vec2(float(i),float(j))+.5)/vec2(12.,8.);
        float w=exp(-dot(p-.5,p-.5)*5.);
        vec3 c=textureLod(uSource,p,0.).rgb;
        float sampleY=dot(c,vec3(.2126,.7152,.0722));
        float d=clamp(log2(.00022+max(0.,sampleY)*uNominal),-6.7,.71);
        acc+=w*d;mass+=w;
      }
      float ev=log2(uNominal);
      float shift=clamp((mix(-2.145,-3.62,uNight)-acc/mass)*.51,-.63,.79);
      // The render target stores coarse and fine EV separately. On an 8-bit
      // path a near-settled adaptation step would otherwise round to zero.
      float last=dot(textureLod(uOld,vec2(.5),0.).rg,vec2(1.,1./255.))*8.-3.;
      float sensitivity=mix(2.33,4.46,smoothstep(-.11,.93,last-ev-shift));
      float a=1.-exp(-uDt*sensitivity);
      float target=uFirst?ev+shift:mix(last,ev+shift,a);
      float packedEV=clamp((target+3.)*.125,0.,1.)*255.;
      gl_FragColor=vec4(floor(packedEV)/255.,fract(packedEV),acc/mass*.125+1.,shift*.5+.5);
    }
  `);
  const levels=[0,1,2,3,4].map(()=>hdrTarget(renderer,4,4,0,false));
  const reduce=screenPass(u,/*glsl*/`
    uniform sampler2D uSource;
    uniform vec2 uSize;
    uniform bool uFirst;
    uniform float uNominal;
    vec3 energy(vec2 q){
      vec3 c=max(vec3(.0),textureLod(uSource,vT+q/uSize,0.).rgb);
      if(!uFirst)return c;
      float l=max(c.r,max(c.g,c.b));
      return c*smoothstep(.53,1.87,l*uNominal)*min(1.,105./max(.0001,l));
    }
    void main(){
      vec3 v=energy(vec2(-.83,.83))+energy(vec2(.83,.83))+energy(vec2(.83,-.83))+energy(vec2(-.83,-.83));
      v+=1.5*energy(vec2(0.));
      v+=.5*(energy(vec2(0.,1.57))+energy(vec2(0.,-1.57))+energy(vec2(1.57,0.))+energy(vec2(-1.57,0.)));
      gl_FragColor=vec4(v/7.5,1.);
    }
  `);
  const mergeU={uLow:{value:null},uUpper:{value:null},uSize:u.uSize};
  const merge=screenPass(mergeU,/*glsl*/`
    uniform sampler2D uLow;
    uniform sampler2D uUpper;
    uniform vec2 uSize;
    void main(){
      vec3 c=vec3(0.);
      for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){
        float w=float((2-abs(x))*(2-abs(y)));
        c+=w*textureLod(uLow,vT+vec2(x,y)*1.313/uSize,0.).rgb;
      }
      gl_FragColor=vec4(c*(.675/16.)+.325*textureLod(uUpper,vT,0.).rgb,1.);
    }
  `);
  const buffers=levels.slice(1).map(()=>hdrTarget(renderer,4,4,0,false));
  const out={
    uScattered:{value:null},uMeter:{value:null},uWhite:{value:new T.Color()},uSaturation:{value:1},
    uVeil:{value:.0316},uPrint:{value:.32},uAuto:{value:false}
  };
  function render(source,target,dt=0,automatic=false,snap=false){
    const a=sceneCamera.position,h=rig.uniforms.uHour.value,night=rig.uniforms.uNight.value;
    const indoor=(1.-smooth(.2,3.,-a.z-2.69))*(1.-smooth(4.22,5.01,a.z))*
      (1.-smooth(4.12,5.,Math.abs(a.x)))*(1.-smooth(1.65,2.2,Math.abs(a.y-HOME-1.41)));
    const bath=indoor*smooth(2.655,3.166,a.z)*(1.-smooth(-1.15,-.66,a.x));
    const sun=smooth(6.22,8.72,Math.min(h,24-h));
    const white=(1.-bath)*indoor;
    out.uWhite.value.setRGB(mix(.986,.866+.023*sun,white),1.,mix(.981,1.159-.051*sun,white));
    // Open daylight has a long, bright shoulder. In dim interiors and
    // under the low night lighting keep the toe open for dark detail.
    const direct=rig.uniforms.uDay.value*(1.-indoor);
    out.uPrint.value=.279-.097*night+(.117+.257*rig.uniforms.uTwilight.value)*direct;
    out.uSaturation.value=mix(1.108,.967,indoor);
    const daylight=mix(mix(1.31,.745,sun)*2**(rig.shelterEV??0),mix(2.32,2.42,sun),indoor);
    // The tunnel lights are independent of the mirror schedule. Restrict the
    // change to inside the lining and its portal's angular field of daylight.
    const bore=rig.inBore||0;
    const local=mix(mix(daylight,mix(5.81,8.52,indoor),night),3.23,bath);
    const gain=2**mix(Math.log2(local),Math.log2(.90),bore);
    u.uNight.value=mix(night,.076,bore);
    u.uSource.value=source;u.uDt.value=dt;u.uNominal.value=gain;u.uOld.value=dark.texture;
    u.uFirst.value=snap||!primed;
    if(automatic){meter.draw(renderer,bright);[dark,bright]=[bright,dark];primed=true}
    out.uAuto.value=automatic;out.uMeter.value=dark.texture;
    const count=quality===0?3:quality===1?4:5;
    let w=target.width,hp=target.height;
    for(let i=0;i<count;i++){
      u.uFirst.value=i===0;
      u.uSize.value.set(w,hp);
      const factor=i===0?quality===0?5:3:2;
      w=Math.max(1,Math.ceil(w/factor));hp=Math.max(1,Math.ceil(hp/factor));
      levels[i].setSize(w,hp);
      reduce.draw(renderer,levels[i]);
      u.uSource.value=levels[i].texture;
    }
    let previous=levels[count-1];
    for(let i=count-2;i>=0;i--){
      const level=levels[i],to=buffers[i];
      mergeU.uLow.value=previous.texture;mergeU.uUpper.value=level.texture;
      u.uSize.value.set(previous.width,previous.height);
      to.setSize(level.width,level.height);merge.draw(renderer,to);
      previous=to;
    }
    out.uScattered.value=previous.texture;
  }
  return {out,render,setQuality(tier){quality=tier},get meter(){return dark}};
}

