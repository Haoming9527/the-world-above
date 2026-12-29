// Measure native playback pacing separately from uncapped GL timestamp samples.
import {launch} from './browser.mjs';
import fs from 'node:fs/promises';
const options=JSON.parse(process.argv[2]||'{}'), report=process.argv[3];
const {url='http://127.0.0.1:5178/',width=1920,height=1080,frames=100,q=2,views={seat:null,balcony:[[0,54,-6.12],-.041,.207],flight:[[1240,411,-611],1.19,-.27]},mobile=false,dpr=mobile?2:1,live=false}=options;
const {browser,page,errors}=await launch({url:url+'?q='+q+'&freeze',touch:mobile,width,height,dpr,debug:true,unlimited:false});
try{
  if(errors.length)throw Error(JSON.stringify(errors));
  const raw=await page.evaluate(async ({frames,views,live})=>{
    const {renderer,user,scene,draw,time,view,camera}=window.app;
    // Keep the scheduler under test control while using the release
    // lighting, streaming, and shadow refresh policies on a fixed view.
    time.meter=true;
    if(live){app.settings.freeze=false;app.settings.adaptive=false;app.display.resize()}
    const gl=renderer.getContext();
    const debug=gl.getExtension('WEBGL_debug_renderer_info');
    const device=debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
    const ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');
    const container={gpu:device,cache:window.app.indirect?.hash,timer:!!ext,display:[renderer.domElement.width,renderer.domElement.height],samples:{}};
    const tick=()=>new Promise(r=>requestAnimationFrame(r));
    const stats=(list)=>{
      if(!list.length)return null;
      list.sort((a,b)=>a-b);
      const at=t=>list[Math.min(list.length-1,Math.floor(t*list.length))];
      return {n:list.length,mean:list.reduce((a,b)=>a+b,0)/list.length,p50:at(.50),p90:at(.90),p95:at(.95),p99:at(.99)};
    };
    const out=new Uint8Array(4);
    const dawn=time.hour;
    for(const [name,stop] of Object.entries(views)){
      const pose=stop?.pose??stop;
      time.choose(stop?.hour??dawn,0);
      if(pose)user.pose(...pose);else user.reset();
      const gpu=[],clock=[],submit=[],queue=[];
      const collect=()=>{
        if(!ext||!queue.length)return;
        const bad=gl.getParameter(ext.GPU_DISJOINT_EXT);
        while(queue[0]&&gl.getQueryParameter(queue[0],gl.QUERY_RESULT_AVAILABLE)){
          const x=queue.shift();
          if(!bad)gpu.push(gl.getQueryParameter(x,gl.QUERY_RESULT)*1e-6);
          gl.deleteQuery(x);
        }
      };
      for(let i=-18,prev=0;i<frames;i++){
        const t=await tick();
        if(i>=0)clock.push(t-prev);prev=t;
        time.elapsed+=1/60;
        user.look(Math.sin(i*.092)*.006,Math.cos(i*.049)*.00095);user.align(0,true);
        const a=performance.now(),query=i>=0&&ext?gl.createQuery():null;
        if(query)gl.beginQuery(ext.TIME_ELAPSED_EXT,query);
        draw(1/60);
        if(query){gl.endQuery(ext.TIME_ELAPSED_EXT);queue.push(query)}
        if(i>=0)submit.push(performance.now()-a);
        collect();
      }
      const info=renderer.info;
      gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,out);
      for(let attempts=20;queue.length&&attempts-->0;){await tick();collect()}
      const pacing=stats(clock);
      container.samples[name]={hour:time.hour,pacing,observedFPS:1000/pacing.mean,gpu:stats(gpu),submit:stats(submit),calls:info.render.calls,triangles:info.render.triangles,textures:info.memory.textures,programs:info.programs.length,glError:gl.getError()};
    }
    return container;
  },{frames,views,live});
  console.log(JSON.stringify(raw));
  if(report)await fs.writeFile(report,JSON.stringify({url,width,height,dpr,frames,q,views,mobile,live,raw,errors},null,2));
}finally{await browser.close()}
if(errors.length)throw Error(errors.join('\n'));

