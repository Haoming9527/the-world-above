import {worldContext} from './context.js';
import {createDepthOfField,depthOfFieldGLSL} from '../optics/index.js';
import {sceneSamples,plateBudget} from './samples.js';
import {strayTransport,strayGLSL} from '../optics/stray.js';
import {integration} from '../optics/integration.js';
import {travelExposure,travelGLSL} from '../optics/travel.js';
import {lensTransport} from './optics.js';
import {contacts,contactFilter} from './contact.js';
import {cloudGLSL} from '../clouds/index.js';
import {prepareGuard} from '../home/laminate.js';
import {lens,rays} from './rays.js';
import * as T from 'three';

const fullscreen=new T.BufferGeometry();
fullscreen.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));

export function getRenderer(canvas,gl=worldContext(canvas)){
  const reverse=!!gl.getExtension('EXT_clip_control');
  const renderer=new T.WebGLRenderer({canvas,context:gl,alpha:false,antialias:false,reversedDepthBuffer:reverse,logarithmicDepthBuffer:!reverse,powerPreference:'high-performance'});
  renderer.info.autoReset=false;
  renderer.setPixelRatio(1);
  renderer.toneMapping=T.AgXToneMapping;
  renderer.toneMappingExposure=1;
  renderer.setClearColor(0x7e97ad,1);
  return renderer;
}
export function hdrTarget(renderer,width,height,samples=0,depth=true){
  const float=renderer.extensions.has('EXT_color_buffer_float')||renderer.extensions.has('EXT_color_buffer_half_float');
  const target=new T.WebGLRenderTarget(width,height,{
    type:float?T.HalfFloatType:T.UnsignedByteType,format:T.RGBAFormat,
    generateMipmaps:false,depthBuffer:depth,samples:Math.min(renderer.capabilities.maxSamples,samples),
    depthTexture:depth?new T.DepthTexture(width,height,renderer.capabilities.reversedDepthBuffer?T.FloatType:T.UnsignedIntType):null
  });
  return target;
}

export function screenPass(uniforms,fragmentShader,tonemap=false){
  const mat=new T.ShaderMaterial({
    uniforms,
    vertexShader:`varying vec2 vT;void main(){vT=position.xy*.5+.5;gl_Position=vec4(position.xy,.5,1.);}`,
    fragmentShader:'varying vec2 vT;\n'+fragmentShader,
    depthWrite:false,depthTest:false,blending:T.NoBlending,toneMapped:tonemap,
  });
  const mesh=new T.Mesh(fullscreen,mat);mesh.frustumCulled=false;const camera=new T.OrthographicCamera(-1,1,1,-1,0,1);
  return {draw(renderer,target){renderer.setRenderTarget(target);renderer.render(mesh,camera)},uniforms,mat};
}
export function film(renderer,scene,camera,rig,quality=2,rescue=false){
  const samples=sceneSamples(renderer);
  if(rescue)samples[0]=0;
  const target=hdrTarget(renderer,32,32,samples[quality]);
  const gate=renderer.domElement;
  const canFilter=target.texture.type===T.HalfFloatType&&!rescue;
  const ray=lens();
  const relief=contacts(renderer,screenPass,ray,quality);
  const transport=lensTransport(screenPass,hdrTarget,renderer,camera,rig,quality);
  const u={...transport.out,...ray.uniforms,...relief.u,uClouds:{value:null},uFrame:{value:target.texture},uGain:{value:2.0},uTime:rig.uniforms.uTime};
  const field=createDepthOfField({renderer,camera,screenPass,hdrTarget,uniforms:u});
  const emulsion=integration({renderer,screenPass,hdrTarget,camera,uniforms:u});
  const stray=strayTransport({renderer,camera,rig,screenPass,hdrTarget,uniforms:u});
  const travel=travelExposure();
  Object.assign(u,travel.u);
  const output=screenPass(u,/*glsl*/`
    uniform sampler2D uFrame;
    uniform float uGain;
    uniform sampler2D uResolved;
    uniform bool uUseFilm;
    uniform sampler2D uMeter;
    uniform sampler2D uScattered;
    uniform vec3 uWhite;
    uniform float uSaturation;
    uniform float uVeil;
    uniform float uPrint;
    uniform bool uAuto;
    uniform float uTime;
    ${rays}
    ${cloudGLSL}
    ${contactFilter}
    ${depthOfFieldGLSL}
    ${strayGLSL}
    ${travelGLSL}
    void main(){
      vec3 color=uUseFilm?roadLight(vT):throughPupil(vT);
      vec2 d=(vT-.5)*vec2(1.,.77);
      float vignette=1.-.44*dot(d,d);
      float gain=uAuto?exp2(dot(texture2D(uMeter,vec2(.5)).rg,vec2(1.,1./255.))*8.-3.):uGain;
      color+=texture2D(uScattered,vT).rgb*uVeil+strayLight(vT);
      color*=gain*vignette*uWhite;
      // Compress highlights together before the film transform. Keep
      // relative channel energy as a ripple crosses the print shoulder.
      float peak=max(0.,max(max(color.r,color.b),color.g))/2.60;
      color*=pow(1.+peak*peak*peak,-.1366666667);
      color=pow(max(color,vec3(0.)),vec3(1.035));
      gl_FragColor=vec4(color,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      vec3 c=gl_FragColor.rgb;
      vec3 printColor=vec3(.021,.024,.03)+vec3(.977,.974,.97)*smoothstep(vec3(.055),vec3(.976),c);
      gl_FragColor.rgb=mix(c,printColor,uPrint);
      gl_FragColor.rgb=mix(vec3(dot(gl_FragColor.rgb,vec3(.2126,.7152,.0722))),gl_FragColor.rgb,uSaturation);
      float grain=fract(52.982*(fract(dot(gl_FragCoord.xy+mod(floor(uTime*24.),101.),vec2(.06711056,.00583715)))))-.5;
      gl_FragColor.rgb+=grain*.007;
    }
  `,true);
  let cutPending=false;
  return {
    target,u,samples,clouds:null,relief,transport,field,emulsion,
    cut(){cutPending=true},
    setQuality(tier){
      quality=tier;transport.setQuality(tier);emulsion.reset();
      this.resize(gate.width,gate.height);
    },
    resize(w,h,headroom=0){
      const next=plateBudget(w,h,quality,samples,renderer.capabilities.maxTextureSize,
        canFilter?headroom:0);
      if(next.samples!==target.samples){
        target.dispose();
        target.samples=next.samples;
      }
      if(next.w!==target.width||next.h!==target.height)emulsion.reset();
      target.setSize(next.w,next.h);
      u.uSize.value.set(next.w,next.h);
      if(gate.width!==w||gate.height!==h)renderer.setSize(w,h,false);
    },
    render(dt,auto=false,snap=false,enclosed=false,focus=null){
      // A teleport invalidates both the previous frame and the exposure meter.
      snap=snap||cutPending;cutPending=false;
      renderer.info.reset();
      const record=emulsion.expose(target,quality,dt,snap,focus,gate);
      try{
        renderer.setRenderTarget(target);
        const thin=record?this.filaments?.prepare(camera,target):null;
        const guard=prepareGuard(scene,camera);
        try{renderer.render(scene,camera)}finally{thin?.restore();guard?.restore()}
        ray.update(camera,target);
        if(u.uOcclusion.value>0.)relief.render(target,quality);
        if(!enclosed||!u.uClouds.value)u.uClouds.value=this.clouds.render(camera,target,quality);
        u.uFrame.value=enclosed?target.texture:this.river?.render(camera,target,u.uClouds.value,quality)??target.texture;
        if(!record)guard?.draw(renderer,camera,target,u.uFrame.value.renderTarget,quality,rig,this.river?.landscape);
        transport.render(u.uFrame.value,target,dt,auto,snap);
        field.render(target,quality,focus);
        if(record){
          const plate=field.plate(target);
          thin?.draw(renderer,camera,target,plate.renderTarget);
          guard?.draw(renderer,camera,target,plate.renderTarget,quality,rig,this.river?.landscape);
          emulsion.develop(plate);
        }
        stray.render(field.stats);
        const cycling=record&&!snap&&dt>0&&dt<=.14?this.cycling:null;
        travel.update(camera,cycling,rig.uniforms.uDay.value);
        output.draw(renderer,null);
      }finally{emulsion.close()}
    }
  }
}
