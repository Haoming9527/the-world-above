import * as T from 'three';
import {rays} from '../view/rays.js';
import {contactFilter} from '../view/contact.js';
import {cloudGLSL} from '../clouds/index.js';
import {prescription} from './lens.js';
import {source,record,separate,extent,spread,gather} from './screen.js';
export {depthOfFieldGLSL} from './screen.js';

export function createDepthOfField({renderer,camera,screenPass,hdrTarget,uniforms}){
  const gl=renderer.getContext();
  const supported=!!renderer.extensions.has('EXT_color_buffer_float')&&gl.getParameter(gl.MAX_DRAW_BUFFERS)>=4;
  const u={
    uOpticalActive:{value:false},uPackedUV:{value:new T.Vector2(1,1)},
    uOpticalFrame:{value:null},uNearSum:{value:null},uFarSum:{value:null},uBackSum:{value:null},
  };
  Object.assign(uniforms,u);
  const v={...uniforms,uPrescription:{value:new T.Vector3()},uTransmission:{value:null},
    uForeground:{value:null},uBackground:{value:null},uMiddle:{value:null},uOpticalGuide:{value:null},
    uExtent:{value:null},uSpread:{value:null},uSamples:{value:40},uSplit:{value:7},uClose:{value:0}
  };
  const exposed=screenPass(v,'uniform sampler2D uFrame;\n'+rays+contactFilter+cloudGLSL+source+record);
  const separatePass=screenPass(v,separate);
  const reducePass=screenPass(v,extent);
  const coverPass=screenPass(v,spread);
  const gatherPass=screenPass(v,gather);
  const frame=hdrTarget(renderer,1,1,0,false);
  frame.texture.name='Pupil | focused image and radius';
  const layers=new T.WebGLRenderTarget(1,1,{count:4,type:T.HalfFloatType,depthBuffer:false,
    generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
  const image=new T.WebGLRenderTarget(1,1,{count:3,type:T.HalfFloatType,depthBuffer:false});
  const max=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,format:T.RGBAFormat,depthBuffer:false});
  const cover=max.clone();
  u.uOpticalFrame.value=frame.texture;
  [v.uForeground.value,v.uBackground.value,v.uOpticalGuide.value,v.uMiddle.value]=layers.textures;
  [u.uNearSum.value,u.uFarSum.value,u.uBackSum.value]=image.textures;
  v.uExtent.value=max.texture;
  v.uSpread.value=cover.texture;
  // Some tablets report a fine pointer when a keyboard is attached.
  // Reserve full-size working space early only on a non-touch desktop.
  const desktop=globalThis.matchMedia?.('(pointer: fine) and (hover: hover)')?.matches
    &&!globalThis.navigator?.maxTouchPoints;
  let warm=false,allocated=false;
  function resize(w,h){
    const hw=Math.ceil(w/2),hh=Math.ceil(h/2);
    const tw=Math.ceil(hw/8),th=Math.ceil(hh/8);
    u.uPackedUV.value.set(w/(2*hw),h/(2*hh));
    frame.setSize(w,h);layers.setSize(hw,hh);image.setSize(hw,hh);
    max.setSize(tw,th);cover.setSize(tw,th);
  }
  // The same full-resolution plate can carry axial depth for ordinary
  // walking, or signed optical radii for a dedicated close inspection.
  function plate(target){
    frame.setSize(target.width,target.height);
    v.uPrescription.value.set(0,0,0);
    v.uTransmission.value=target.texture;
    exposed.draw(renderer,frame);
    return frame.texture;
  }
  function render(target,tier,focus){
    const active=api.enabled&&supported&&tier>0;
    const lens=active?prescription(camera,focus,target.height,tier):null;
    api.stats=lens;
    u.uOpticalActive.value=!!lens;
    if(!active){
      if(!tier&&warm){resize(1,1);warm=false;allocated=false}
      return;
    }
    if(lens){
      resize(target.width,target.height);allocated=true;
      v.uPrescription.value.set(lens.factor,1/lens.distance,lens.maxRadius);
      // Avoid combining fine leaf edges and much broader blur circles in
      // the same mip level. The layers crossfade while the eye moves.
      const width=Math.min(lens.factor/lens.distance,lens.maxRadius);
      v.uSplit.value=Math.max(6.8,.668*width);
      v.uClose.value=Math.min(16,1.78+.224*width);
    }else{
      const full=desktop&&tier>=2&&target.width*target.height<=3145728;
      if(warm&&(!full||allocated))return;
      // Prepare shader bindings while the opening view loads. Deferring
      // larger allocations keeps startup costs down on portable displays.
      if(full){resize(target.width,target.height);allocated=true}
      else resize(8,8);
      v.uPrescription.value.set(0,0,8);
    }
    v.uTransmission.value=target.texture;
    v.uSamples.value=[0,21,40,68][tier];
    exposed.draw(renderer,frame);
    separatePass.draw(renderer,layers);
    reducePass.draw(renderer,max);
    coverPass.draw(renderer,cover);
    gatherPass.draw(renderer,image);
    warm=true;
  }
  function dispose(){
    for(const rt of [frame,layers,max,cover,image])rt.dispose();
    for(const pass of [exposed,separatePass,reducePass,coverPass,gatherPass])pass.mat.dispose();
  }
  const api={plate,render,dispose,enabled:true,supported,stats:null,targets:{frame,layers,image,max,cover}};
  return api;
}
