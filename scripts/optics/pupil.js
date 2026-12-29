// Validation only. Re-render a frozen inspection from distinct points on
// the actual iris and average radiance, before exposure and tone mapping.
import * as T from 'three';
import {screenPass} from '../../src/view/film.js';
import {rays} from '../../src/view/rays.js';
import {contactFilter} from '../../src/view/contact.js';
import {cloudGLSL} from '../../src/clouds/index.js';
import {source} from '../../src/optics/screen.js';

const pause=ms=>new Promise(done=>setTimeout(done,ms));

async function timer(r,draw,n){
  const gl=r.getContext(),ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');
  if(!ext||!n)return null;
  const queries=[[],[]];
  for(let i=0;i<10;i++)draw(i%2===1);
  await pause(24);
  for(let i=0;i<n;i++){
    for(let j=0;j<2;j++){
      const mode=(i+j)%2,q=gl.createQuery();
      gl.beginQuery(ext.TIME_ELAPSED_EXT,q);
      draw(mode===1);
      gl.endQuery(ext.TIME_ELAPSED_EXT);
      queries[mode].push(q);
    }
    if(i%8===7)await pause(4);
  }
  for(let i=0;i<360;i++){
    if(queries.every(row=>gl.getQueryParameter(row.at(-1),gl.QUERY_RESULT_AVAILABLE)))break;
    await pause(10);
  }
  const invalid=gl.getParameter(ext.GPU_DISJOINT_EXT);
  const result=queries.map(row=>{
    const durations=row.map(q=>{
      const ready=gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE);
      const ms=ready?gl.getQueryParameter(q,gl.QUERY_RESULT)*1e-6:NaN;
      gl.deleteQuery(q);
      return ms;
    }).sort((a,b)=>a-b);
    if(!durations.every(Number.isFinite))return null;
    const at=f=>+durations[Math.round(f*(n-1))].toFixed(4);
    return {median:at(.5),p95:at(.95)};
  });
  draw(true);
  if(invalid||result.some(x=>!x))return null;
  const [basic,active]=result;
  return {pairs:n,basic,active,addedMs:+(active.median-basic.median).toFixed(4)};
}

function error(a,b){
  let total=0,weighted=0,peak=0;
  const n=a.length*3/4;
  for(let i=0;i<a.length;i+=4){
    for(let j=0;j<3;j++){
      const d=Math.abs(a[i+j]-b[i+j]);
      total+=d;
      weighted+=d*d;
      peak=Math.max(peak,d);
    }
  }
  return {mean:total/n,rms:Math.sqrt(weighted/n),peak};
}

export async function measure(app,{id,samples=227,bench=0,save=false,zoom=1}){
  const {renderer:r,camera:c,scene,actions,settings,portals,time,view,user}=app;
  const {u,field,target}=view,gl=r.getContext();
  if(!field?.supported||!gl.getExtension('EXT_float_blend'))throw Error('Float targets and additive 32-bit blending are needed for this comparison.');
  const w=target.width,h=target.height;
  actions.reset();
  user.reset();
  Object.assign(time,{hour:10.83,elapsed:11.471,snap:true,meter:true,rate:0});
  const spec=actions.all.get(id)?.inspect;
  if(!spec)throw Error('Missing inspection '+id);
  actions.inspect(typeof spec==='function'?spec():spec);
  actions.focus.amount=1;
  actions.zoom(Math.log(zoom));
  actions.frame(0,58);
  app.draw(0);

  // Find the display pass without changing the release renderer or
  // duplicating its white balance, exposure, veiling glare and grain.
  let display,eye;
  const draw=r.render;
  r.render=function(object,camera){
    if(!this.getRenderTarget()&&object.material?.uniforms?.uGain===u.uGain){
      display=object;eye=camera;
    }
    return draw.call(this,object,camera);
  };
  try{app.draw(0)}finally{r.render=draw}
  if(!display)throw Error('Could not find display pass');
  const present=()=>{r.setRenderTarget(null);r.render(display,eye)};
  const post=enabled=>{
    field.enabled=enabled;
    field.render(target,settings.tier,actions.focus);
    present();
  };
  const images={};
  const record=label=>{
    const bytes=new Uint8Array(4*w*h);
    gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
    if(save)images[label]=r.domElement.toDataURL('image/png').split(',')[1];
    return bytes;
  };
  post(false);
  const pinhole=record('pinhole');
  post(true);
  const estimate=record('lens');
  const lens=field.stats;
  if(!lens)throw Error('Choose an active close inspection on quality 1 or above');
  const speed=await timer(r,post,bench);
  const {distance,pupil}=lens;
  const acc=new T.WebGLRenderTarget(w,h,{type:T.FloatType,depthBuffer:false,minFilter:T.NearestFilter,magFilter:T.NearestFilter});
  const stack=screenPass({...u,uWeight:{value:1/samples}},'uniform sampler2D uFrame;uniform float uWeight;\n'+
    rays+contactFilter+cloudGLSL+source+'\nvoid main(){gl_FragColor=vec4(sharpFrame(vT)*uWeight,0.);}'
  );
  Object.assign(stack.mat,{transparent:true,blending:T.CustomBlending,
    blendSrc:T.OneFactor,blendDst:T.OneFactor,blendEquation:T.AddEquation});
  const p0=c.position.clone(),projection=c.projectionMatrix.clone(),inverse=c.projectionMatrixInverse.clone();
  const px=new T.Vector3().setFromMatrixColumn(c.matrixWorld,0),py=new T.Vector3().setFromMatrixColumn(c.matrixWorld,1);
  const focal=c.getWorldDirection(new T.Vector3()).multiplyScalar(distance).add(p0);
  const clear=r.getClearColor(new T.Color()),alpha=r.getClearAlpha(),auto=r.autoClear;
  const old=['uFrame','uOpticalFrame','uNearSum','uOpticalActive'].map(name=>[name,u[name].value]);
  const center=u.uCloudEye.value.clone(),ray=u.uLens.value.clone();
  let maxShiftPx=0;
  try{
    r.setRenderTarget(acc);
    r.setClearColor(0x000000,0);
    r.clear(true,false,false);
    r.setClearColor(clear,alpha);
    portals.predraw();
    for(let i=0;i<samples;i++){
      // Off-axis frusta preserve exactly one plane across the full pupil.
      // One sample is reserved for a zero-aperture control experiment.
      const radius=samples===1?0:.0005*pupil*Math.sqrt((i+.5)/samples);
      const angle=i*2.399963229728653;
      const dx=radius*Math.cos(angle),dy=radius*Math.sin(angle);
      c.position.copy(p0).addScaledVector(px,dx).addScaledVector(py,dy);
      const e=c.projectionMatrix.elements;
      e[8]=projection.elements[8]-dx*e[0]/distance;
      e[9]=projection.elements[9]-dy*e[5]/distance;
      c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
      c.updateMatrixWorld(true);
      const point=focal.clone().project(c);
      maxShiftPx=Math.max(maxShiftPx,.5*Math.hypot(point.x*w,point.y*h));
      u.uCloudEye.value.copy(c.position);
      u.uLens.value.z=e[8];u.uLens.value.w=e[9];
      r.autoClear=true;
      r.setRenderTarget(target);
      r.render(scene,c);
      if(u.uOcclusion.value>0)view.relief.render(target,settings.tier);
      u.uFrame.value=portals.stats.enclosed?target.texture:
        view.river?.render(c,target,u.uClouds.value,settings.tier)??target.texture;
      r.autoClear=false;
      stack.draw(r,acc);
      if(i%16===15)await pause(3);
    }
    // Alpha is zero in both slots so the average passes through unaltered.
    u.uOpticalFrame.value=acc.texture;u.uNearSum.value=acc.texture;
    u.uOpticalActive.value=true;
    r.autoClear=auto;
    present();
    const reference=record('reference');
    return {id,w,h,samples,zoom,lens,maxShiftPx,speed,
      pinhole:error(pinhole,reference),estimate:error(estimate,reference),error:gl.getError(),images};
  }finally{
    portals.restore();
    r.autoClear=auto;
    for(const [key,value] of old)u[key].value=value;
    u.uCloudEye.value.copy(center);u.uLens.value.copy(ray);
    c.position.copy(p0);
    c.projectionMatrix.copy(projection);
    c.projectionMatrixInverse.copy(inverse);
    c.updateMatrixWorld(true);
    stack.mat.dispose();acc.dispose();
    app.draw(0);
  }
}
