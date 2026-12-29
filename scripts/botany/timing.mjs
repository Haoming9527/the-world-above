// Instrument draw calls in the installed Three.js renderer. The query covers
// the plant's single forward draw or its depth draw, including driver work
// inside those markers. Use a whole-frame profiler for overall frame pacing.
import assert from 'node:assert/strict';
import {launch} from '../../tests/browser.mjs';

const root=process.env.WORLD_URL||'http://127.0.0.1:5178/';
const samples=Number(process.env.SAMPLES||60);
assert(Number.isInteger(samples)&&samples>=8);
const aperture=process.argv.includes('--aperture');
const moving=process.argv.includes('--sway');
const repeat=process.argv.includes('--repeat-fixed');
const macro=process.argv.includes('--macro');
assert(!repeat||moving,'--repeat-fixed requires --sway');
const q=Number(process.env.Q||2);
const {page,browser,errors}=await launch({url:root+'?freeze&q='+q,width:1920,height:1080,dpr:1});
try{
  const report=await page.evaluate(async ({count,aperture,moving,repeat,macro})=>{
    const {camera,home,renderer,settings,user,view,time}=app;
    const gl=renderer.getContext();
    const timer=gl.getExtension('EXT_disjoint_timer_query_webgl2');
    const info=gl.getExtension('WEBGL_debug_renderer_info');
    if(!timer)throw Error('This GPU does not expose WebGL2 timer queries');
    settings.freeze=false;
    settings.adaptive=false;
    settings.reduce=false;
    app.display.resize();
    time.meter=true;
    time.snap=true;
    user.reset();
    app.draw(0);
    time.snap=false;
    time.rate=1;
    for(let i=0;i<24;i++)app.step(1/60);
    const money=home.room.getObjectByName('Garden • pachira');
    if(!money||!time.freeze)throw Error('Missing tree or active animation loop');
    const original=renderer.renderBufferDirect;
    const metric=timer.TIME_ELAPSED_EXT;
    let pending=[],gather=false;
    renderer.renderBufferDirect=function(cam,scene,g,m,o,part){
      const key=o!==money?null:m.isMeshDepthMaterial?'depth':
        cam===camera&&m===money.material?'front':null;
      if(!key||!gather)return original.apply(this,arguments);
      const id=gl.createQuery();
      gl.beginQuery(metric,id);
      original.apply(this,arguments);
      gl.endQuery(metric);
      pending.push({id,key});
    };
    function stats(values){
      values.sort((a,b)=>a-b);
      const quantile=q=>values[Math.min(values.length-1,Math.floor(values.length*q))];
      return {n:values.length,median:quantile(.5),p95:quantile(.95)};
    }
    function readAperture(){
      // The scene target is linear half-float before bloom and exposure.
      // The first channel flags covered fragments, including at MSAA edges.
      const m=money.material,build=m.onBeforeCompile,key=m.customProgramCacheKey();
      m.customProgramCacheKey=()=>key+'-aperture-readback';
      m.onBeforeCompile=function(s,r){
        build.call(this,s,r);
        s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
          vec3 skyward=power*material.diffuseContribution*(sides.x+sides.y*forward);
          outgoingLight=vec3(100.,skyward.g,outgoingLight.g);
          #include <opaque_fragment>`);
      };
      m.needsUpdate=true;
      const w=720,h=540;
      if(view.target.width!==1920||view.target.height!==1080){
        throw Error('Aperture sampling requires a 1920 by 1080 target');
      }
      const raw=new Uint16Array(w*h*4);
      const decode=x=>x<1024?x*2**-24:(1+(x&1023)/1024)*2**((x>>>10)-15);
      return [[6.30,0],[6.30,.37],[6.30,.68],[6.30,1],[12,0],[22,0]].map(([hour,fold])=>{
        time.snap=true;
        time.choose(hour,0);
        Object.assign(home.state,{gather:fold,drawn:fold===1});
        app.draw();app.studio.refresh();app.draw();
        renderer.readRenderTargetPixels(view.target,820,440,w,h,raw);
        let n=0,source=0;
        for(let i=0;i<raw.length;i+=4)if(decode(raw[i])>98){
          source+=decode(raw[i+1]);
          n++;
        }
        return {hour,fold,n,green:source/n};
      });
    }
    async function test(name,sway){
      const times={front:[],depth:[]};
      for(let i=0;i<8;i++)app.draw();
      gl.finish();
      gl.getParameter(timer.GPU_DISJOINT_EXT);
      gather=true;
      for(let i=0;i<count;i++){
        if(sway)time.elapsed+=1/60;
        app.draw();
      }
      gather=false;
      gl.flush();
      const deadline=performance.now()+16000;
      while(pending.length){
        if(performance.now()>deadline)throw Error('GPU timing timeout');
        await new Promise(r=>setTimeout(r,12));
        pending=pending.filter(({id,key})=>{
          if(!gl.getQueryParameter(id,gl.QUERY_RESULT_AVAILABLE))return true;
          times[key].push(gl.getQueryParameter(id,gl.QUERY_RESULT)/1e6);
          gl.deleteQuery(id);
          return false;
        });
      }
      if(gl.getParameter(timer.GPU_DISJOINT_EXT))throw Error('Invalid GPU clock interval');
      if(times.front.length!==count)throw Error('Unexpected forward draw count '+times.front.length);
      if(sway&&times.depth.length===0)throw Error('No refreshed shadow map during wind');
      return {name,front:stats(times.front),depth:stats(times.depth)};
    }
    const milliseconds=[];
    async function sample(name){
      const result=await test(name,moving);
      if(repeat)result.fixed=await test(name,false);
      milliseconds.push(result);
    }
    function aim(x,y,z,dx,dy,dz,fov){
      user.pose([x,54,z],Math.atan2(-dx,-dz),Math.atan2(dy,Math.hypot(dx,dz)),y);
      camera.fov=fov;
      camera.updateProjectionMatrix();
      app.draw();app.studio.refresh();
    }
    const canopy=()=>aim(-2.57,1.39,-1.388,-.23,.136,-1.368,47);
    try{
      await sample('wake');
      canopy();
      await sample('near');
      if(macro){
        // Centre of blade 13.1, viewed along the upper surface normal.
        const nearTime=time.elapsed;
        aim(-2.47,1.899,-2.43,-.041,-.075,-.238,39);
        await sample('macro');
        if(aperture){time.elapsed=nearTime;canopy()}
      }
      return {gpu:gl.getParameter(info?info.UNMASKED_RENDERER_WEBGL:gl.RENDERER),
        target:[view.target.width,view.target.height],samples:view.target.samples,
        hash:app.indirect.hash,triangles:money.geometry.index.count/3,
        milliseconds,scattered:aperture?readAperture():undefined,error:gl.getError()};
    }finally{
      renderer.renderBufferDirect=original;
    }
  },{count:samples,aperture,moving,repeat,macro});
  console.log(JSON.stringify(report));
  if(aperture){
    const [a,b,c,d,e,f]=report.scattered;
    assert(a.n>1000&&a.green>b.green&&b.green>c.green&&c.green>d.green,'gather response');
    assert(d.green<a.green*.14&&e.green===0&&f.green===0,'sun and curtain position');
  }
  assert.equal(report.error,0);
  assert.deepEqual(errors,[]);
}finally{
  await browser.close();
}

