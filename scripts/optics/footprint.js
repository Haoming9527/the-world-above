// Isolate spatial sampling from all the other consequences of motion.
// Used by tests/footprint.mjs only. The app never calls this diagnostic.
import * as T from 'three';
import {screenPass} from '../../src/view/film.js';
import {rays} from '../../src/view/rays.js';
import {contactFilter} from '../../src/view/contact.js';
import {cloudGLSL} from '../../src/clouds/index.js';
import {source} from '../../src/optics/screen.js';
import {offsetFrustum} from '../../src/optics/integration.js';

const tick=()=>new Promise(r=>requestAnimationFrame(r));

export async function pixelStudy(a,{n=8,split=.221,pose=null,save=false,elapsed=1.625,variants,here=false,hz=60}){
  const {camera:c,renderer:r,user,home,view,scene,portals,settings,time}=a;
  const {emulsion:film,target,u}=view,{width:w,height:h}=target;
  const gl=r.getContext();
  const originalProfile={spread:film.spread,compact:film.compact,paired:film.paired,stagger:film.stagger,fringe:film.fringe,decay:film.decay};
  if(!gl.getExtension('EXT_float_blend'))throw Error('Need float blending');
  if(!here){
    if(pose)user.pose(...pose);else user.reset();
    home.state.slide=user.p.z< -1.22?1:.789;
    time.meter=true;
    time.hour=6.3;time.elapsed=elapsed;
  }
  time.snap=true;
  film.enabled=false;
  const box=new T.WebGLRenderTarget(w,h,{type:T.FloatType,minFilter:T.NearestFilter,
        magFilter:T.NearestFilter,depthBuffer:false});
  const t={...u,uWeight:{value:1/(n*n)}};
  const stack=screenPass(t,'uniform sampler2D uFrame; uniform float uWeight;\n'+
    rays+contactFilter+cloudGLSL+source+'\nvoid main(){gl_FragColor=vec4(sharpFrame(vT)*uWeight,1.);}');
  Object.assign(stack.mat,{transparent:true,blending:T.CustomBlending,
    blendSrc:T.OneFactor,blendDst:T.OneFactor,blendEquation:T.AddEquation});
  a.draw(0);a.draw(0);
  const projection=c.projectionMatrix.clone(),lens=u.uLens.value.clone();
  const exposure=r.getClearColor(new T.Color()),clearA=r.getClearAlpha(),old=r.render;
  const shadow=r.shadowMap.autoUpdate,auto=r.autoClear;
  let screen,quad;
  const images={},results={};
  const grab=name=>{
    const px=new Uint8Array(w*h*4);
    gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,px);
    if(save)images[name]=r.domElement.toDataURL().slice(22);
    return px;
  };
  const diff=(id,pixels,ref)=>{
    let total=0,sq=0,max=0;
    const hist=new Uint32Array(256);
    for(let i=0;i<pixels.length;i++){
      if((i&3)===3)continue;
      const x=Math.abs(pixels[i]-ref[i]);
      total+=x;sq+=x*x;max=Math.max(max,x);hist[x]++;
    }
    const count=3*w*h;
    let at=0,ix=0;
    while(at<.999*count)at+=hist[ix++];
    results[id]={mae:total/count,rms:Math.sqrt(sq/count),p999:ix-1,max};
  };
  try{
    r.render=function(obj,cam){
      if(this.getRenderTarget()==null&&obj.material?.uniforms?.uGain===u.uGain){screen=obj;quad=cam}
      return old.call(this,obj,cam);
    };
    a.draw(0);
    r.render=old;
    const raw=grab('raw');
    if(!screen)throw Error('Display pass missing');
    r.setRenderTarget(box);r.setClearColor(0,0);r.clear(true,false,false);
    r.setClearColor(exposure,clearA);
    r.shadowMap.autoUpdate=false;
    portals.predraw();
    // One ray per stratum with the additional physical separation of a
    // two-axis, four-spot low-pass filter. The sign pattern is balanced.
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){
      const x=n===1?0:(i+.5)/n-.5+((j&1)?split:-split);
      const y=n===1?0:(j+.5)/n-.5+((i&1)?-split:split);
      c.projectionMatrix.copy(projection);
      offsetFrustum(c,x,y,w,h);
      u.uLens.value.z=c.projectionMatrix.elements[8];
      u.uLens.value.w=c.projectionMatrix.elements[9];
      r.autoClear=true;r.setRenderTarget(target);
      r.render(scene,c);
      if(u.uOcclusion.value>0)view.relief.render(target,settings.tier);
      if(!portals.stats.enclosed)u.uClouds.value=view.clouds.render(c,target,settings.tier);
      u.uFrame.value=portals.stats.enclosed?target.texture:
        view.river?.render(c,target,u.uClouds.value,settings.tier)??target.texture;
      r.autoClear=false;
      stack.draw(r,box);
      if((i+1)%4===0)await tick();
    }
    portals.restore();
    r.autoClear=auto;
    u.uResolved.value=box.texture;
    u.uUseFilm.value=true;
    r.setRenderTarget(null);r.render(screen,quad);
    const ref=grab('reference');
    diff('raw',raw,ref);
    r.shadowMap.autoUpdate=shadow;
    c.projectionMatrix.copy(projection);
    c.projectionMatrixInverse.copy(projection).invert();
    u.uLens.value.copy(lens);
    film.enabled=true;
    for(const [id,options] of Object.entries(variants)){
      Object.assign(film,originalProfile,options);
      time.snap=true;a.draw(0);
      time.snap=false;
      const original=view.render;
      // Hold all other clocks, door positions and exposure rates fixed.
      // Only the camera gets the interval between successive frames.
      view.render=function(_, ...args){original.call(this,1/hz,...args)};
      try{
        for(let i=0;i<24;i++){a.draw(0);if(i%6===5)await tick()}
        a.draw(0);
        diff(id,grab(id),ref);
      }finally{view.render=original}
    }
    return {results,images,n,split,glError:gl.getError()};
  }finally{
    portals.restore();r.render=old;r.autoClear=auto;r.shadowMap.autoUpdate=shadow;
    c.projectionMatrix.copy(projection);c.projectionMatrixInverse.copy(projection).invert();
    u.uLens.value.copy(lens);
    Object.assign(film,originalProfile);film.enabled=true;film.reset();box.dispose();stack.mat.dispose();
  }
}
