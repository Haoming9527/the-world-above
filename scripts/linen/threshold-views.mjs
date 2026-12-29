// Render the prefilter and the geometric control with identical exposure.
// A narrow off-centre frustum supplies an independent linear-light reference
// without allocating a full 32K frame. See docs/roller.md.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {launch,capture} from '../../tests/browser.mjs';

const base=process.env.WORLD_URL||'http://127.0.0.1:5178/';
const rescue=process.env.RECOVERY==='1',touch=rescue||process.env.TOUCH==='1';
const tier=rescue?0:Number(process.env.Q??(touch?0:2));
const kind=rescue?'recovery':touch?'touch':'desktop';
const out=resolve(process.argv[2]||'../work/threshold',kind);
await mkdir(out,{recursive:true});
const h=6.3001111111;
const look=([x,y,z],[a,b,c],hour=h,fov=touch?79:57.7912)=>({
  pose:[[x,54,z],Math.atan2(x-a,z-c),Math.atan2(b-y,Math.hypot(a-x,c-z)),y],fov,hour
});
const views={
  bed:{start:true,hour:h},
  rise:look([-1.78,1.13,1.57],[-.381,.577,-3.82]),
  stand:look([-1.537,1.608,.915],[-.302,.846,-3.846]),
  turn:look([-2.028,.928,1.666],[0,.017,-3.745]),
  step:look([-.768,1.62,-1.36],[0,.02,-3.8]),
  cap:look([-.348,.105,-3.316],[-.079,.024,-3.765],h,41),
  return:look([.145,.652,-6.178],[0,.019,-3.77]),
  straight:look([0,.926,1.3],[0,.022,-3.795]),
  noon:{start:true,hour:12},
  gate:{start:true,hour:h,slide:.08},
  night:{start:true,hour:22},
  sunset:{start:true,hour:17.7},
  reverse:look([.145,.652,-6.178],[0,.019,-3.77],17.7)
};

async function install({touch,rescue}){
  const T=await import('/tests/engine.js');
  const a=window.app,{renderer:r,scene,camera,time,user,view,home,settings}=a;
  const pairs=[];
  // Frame totals can include other progressive detail in the city.
  // Count the actual three home batches at the main camera.
  const work={draws:0,triangles:0};
  window.sillWork=work;
  home.room.traverse(o=>{
    const live=o.material;
    if(!live?.customProgramCacheKey?.().includes('-sill-room-light-0'))return;
    const old=live.clone();
    old.customProgramCacheKey=()=>live.customProgramCacheKey().replace('-sill-room-light-0','-plain-');
    old.onBeforeCompile=function(s,renderer){
      live.onBeforeCompile.call(this,s,renderer);
      if(s.uniforms.trackLiner)throw Error('Control must use the original material');
    };
    const before=o.onBeforeRender;
    o.onBeforeRender=function(...args){
      before.apply(this,args);
      if(args[2]===camera&&args[4]===o.material){
        work.draws++;
        work.triangles+=o.geometry.index.count/3;
      }
    };
    pairs.push({o,live,old});
  });
  if(pairs.length!==3)throw Error('Expected two metallic finishes and one seal');
  const toggle=live=>{for(const pair of pairs)pair.o.material=live?pair.live:pair.old};
  settings.freeze=false;settings.adaptive=false;settings.reduce=false;
  a.display.resize();
  time.freeze=true;time.meter=time.snap=true;
  user.reset();a.draw(0);
  const baseFov=camera.fov,W=view.target.width,H=view.target.height;
  const w=touch?274:390,k=touch?42:62;
  const scale=Math.min(touch?16:12,Math.floor(r.capabilities.maxTextureSize/w));
  const gl=r.getContext();
  if(scale<6)throw Error('This measurement needs a 2340 pixel framebuffer');
  if(rescue&&(view.target.samples!==0||!r.capabilities.logarithmicDepthBuffer))throw Error('Recovery path inactive');

  function crop(x,y,n){
    const c=camera.clone();
    c.setViewOffset(W,H,x,y,w,k);
    c.updateMatrixWorld();
    const t=new T.WebGLRenderTarget(w*n,k*n,{type:T.HalfFloatType,depthBuffer:true});
    const prev=r.getRenderTarget(),auto=r.shadowMap.autoUpdate;
    const bytes=new Uint16Array(t.width*t.height*4);
    try{
      r.shadowMap.autoUpdate=false;r.setRenderTarget(t);r.render(scene,c);
      r.readRenderTargetPixels(t,0,0,t.width,t.height,bytes);
    }finally{r.shadowMap.autoUpdate=auto;r.setRenderTarget(prev);t.dispose()}
    const Y=new Float64Array(w*k);
    const decode=T.DataUtils.fromHalfFloat;
    for(let i=0;i<t.height;i++)for(let j=0;j<t.width;j++){
      const p=Math.floor(i/n)*w+Math.floor(j/n);
      const q=4*((t.height-1-i)*t.width+j);
      Y[p]+=(.2126*decode(bytes[q])+.7152*decode(bytes[q+1])+.0722*decode(bytes[q+2]))/(n*n);
    }
    if(!Y.every(Number.isFinite)||gl.getError())throw Error('Invalid scene colour');
    return Y;
  }

  // Only accept central rays with a half-pixel of clearance from
  // either material boundary. Exclude jambs and the adjacent boards.
  function select(x,y){
    const set=new Uint8Array(w*k);
    const {x:X,y:Y,z:Z}=camera.position,D=Z+3.797;
    const q=2*Math.tan(camera.fov*Math.PI/360)/H;
    const v=new T.Vector3();
    const ray=(i,j)=>v.set((x+i+.5-W*.5)*q,(H*.5-y-j-.5)*q,-1).applyQuaternion(camera.quaternion);
    function height(i,j){ray(i,j);return Y-54-D*v.y/v.z}
    for(let i=0;i<w;i++)for(let j=0;j<k;j++){
      const p=height(i,j);
      const t=Math.sign(D)*v.y/v.z;
      const side=X-D*v.x/v.z;
      const width=.5*Math.max(Math.abs(height(i+1,j)-p),Math.abs(height(i,j+1)-p));
      const crest=Math.max(.026+.0545*t,.02541421+.05591421*t,.024+.0565*t);
      set[i+w*j]=+(Math.abs(side)<.95&&p>width+.0135-.074*t&&p<crest-width);
    }
    if(!set.some(Boolean))throw Error('No visible measurement area');
    return set;
  }
  const log=x=>Math.log2(x+.03);
  function measure(x,y,set,reference,motion){
    const first=crop(x,y,1);
    const summary={n:0,mean:0,rms:0,peak:0};
    for(let i=0;i<first.length;i++)if(set[i]){
      summary.n++;summary.mean+=first[i];
      summary.rms+=(first[i]-reference[i])**2;
      summary.peak=Math.max(summary.peak,first[i]);
    }
    summary.rms=Math.sqrt(summary.rms/summary.n);summary.mean/=summary.n;
    if(motion){
      let older,last=first,total=0,n=0;
      for(let j=1;j<16;j++){
        const now=crop(x,y+j/16,1);
        if(older)for(let i=0;i<now.length;i++)if(set[i]&&set[i+w]){
          total+=(log(now[i])-2*log(last[i])+log(older[i]))**2;
          n++;
        }
        older=last;last=now;
      }
      summary.curvature=Math.sqrt(total/n);
    }
    return summary;
  }
  window.evaluateRail=([config,motion])=>{
    toggle(false);time.meter=time.snap=true;
    if(config.start)user.reset();else user.pose(...config.pose);
    camera.fov=config.fov??baseFov;camera.updateProjectionMatrix();
    user.align(0,true);Object.assign(time,{hour:config.hour,elapsed:2.025});
    home.state.slide=config.slide??.789;
    a.draw(0);a.draw(0);
    const field=new Uint8Array(4);
    r.readRenderTargetPixels(view.transport.meter,0,0,1,1,field);
    time.meter=false;const gain=2**((field[0]+field[1]/255)*8/255-3);
    view.u.uGain.value=gain;
    const at=new T.Vector3(0,54.023,-3.8).project(camera);
    const x=Math.min(W-w,Math.max(0,Math.round((1+at.x)*W*.5-w*.5)));
    const y=Math.min(H-k,Math.max(0,Math.round((1-at.y)*H*.5-k*.5)));
    const set=select(x,y),reference=crop(x,y,scale);
    const mean=reference.reduce((sum,x,i)=>sum+x*set[i],0)/set.reduce((a,b)=>a+b);
    const control=measure(x,y,set,reference,motion);
    toggle(true);
    const filtered=measure(x,y,set,reference,motion);
    return {x,y,mean,control,filtered,gain};
  };
  window.switchRail=on=>{work.draws=work.triangles=0;toggle(on)};
  return {W,H,w,k,scale,hash:a.indirect.hash,stale:!!a.indirect.stale,log:r.capabilities.logarithmicDepthBuffer,samples:view.target.samples};
}

const {page,browser,errors}=await launch({url:null,touch,width:touch?390:1920,height:touch?844:1080,dpr:touch?2:1});
try{
  if(rescue)await page.addInitScript(()=>{
    history.replaceState({tamarindRecovery:Date.now()},'');
    Object.defineProperty(window,'DecompressionStream',{value:undefined});
    const original=WebGL2RenderingContext.prototype.getExtension;
    WebGL2RenderingContext.prototype.getExtension=function(name){
      return name==='EXT_clip_control'?null:original.call(this,name);
    };
  });
  await page.goto(new URL('?freeze&q='+tier,base).href,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.app||document.querySelector('.problem'),null,{timeout:90000});
  const info=await page.evaluate(install,{touch,rescue});
  assert.ok(info.hash&&!info.stale);
  const results={info};console.log(kind,info);
  for(const [name,v] of Object.entries(views)){
    const m=await page.evaluate(args=>window.evaluateRail(args),[v,name==='bed']);
    const captures=[];
    for(const live of [false,true]){
      await page.evaluate(live=>window.switchRail(live),live);
      captures.push(await capture(page,resolve(out,name+(live?'-new':'-base')+'.png'),{exposure:m.gain}));
      captures.at(-1).sill=await page.evaluate(()=>window.sillWork);
    }
    assert.equal(captures[0].exposure,captures[1].exposure);
    assert.ok(captures[0].sill.draws>0);
    assert.deepEqual(captures[0].sill,captures[1].sill);
    assert.equal(await page.evaluate(()=>app.renderer.getContext().getError()),0);
    results[name]={...m,captures};
    console.log(name,...[m.mean,m.control.mean,m.filtered.mean,m.control.rms,m.filtered.rms].map(v=>v.toFixed(6)));
  }
  assert.deepEqual(errors,[]);
  await writeFile(resolve(out,'report.json'),JSON.stringify(results,null,2));
  const {control,filtered}=results.bed;
  assert.ok(filtered.rms<control.rms*.5);
  assert.ok(filtered.curvature<control.curvature*.5);
  assert.ok(Math.abs(results.cap.control.rms-results.cap.filtered.rms)<.001);
}finally{await browser.close()}
