// Price the extra projection at each update, separately from how often it
// is reused. Force identical moving shadows on each side of the comparison.
import {launch} from './browser.mjs';
import {strict as assert} from 'node:assert';
const q=Number(process.env.Q??2),touch=q===0;
const {browser,page,errors}=await launch({width:touch?390:1920,height:touch?844:1080,
  dpr:touch?2:1,touch,url:(process.env.WORLD_URL||'http://127.0.0.1:5178/')+'?q='+q+'&freeze'});
try{
  const report=await page.evaluate(async n=>{
    const {renderer:r,camera:c,shadows:shadow,time:t,user:u,view:v}=app;
    const gl=r.getContext(),ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');
    if(!ext)throw Error('No WebGL2 timer queries');
    const berth=shadow.waterfront,render=berth.render;
    const tick=()=>new Promise(requestAnimationFrame);
    const rows=[],pending=[];
    app.settings.freeze=false;app.settings.adaptive=false;app.display.resize();
    t.meter=true;
    const stats=a=>{
      const b=[...a].sort((a,b)=>a-b);
      return [0.1,.5,.9].map(q=>Number(b[Math.floor(b.length*q)]?.toFixed(3)));
    };
    let active;
    const empty=()=>{berth.u.sTexel.value.x=0};
    const pendingQuery=()=>{
      if(!pending.length)return;
      const bad=gl.getParameter(ext.GPU_DISJOINT_EXT);
      while(pending.length&&gl.getQueryParameter(pending[0][0],gl.QUERY_RESULT_AVAILABLE)){
        const [query,observation]=pending.shift();
        if(!bad)observation.gpu=gl.getQueryParameter(query,gl.QUERY_RESULT)*1e-6;
        gl.deleteQuery(query);
      }
    };
    const poses={rail:[[.245,54,-4.866],-.031,.145],platform:[[12,-1.5,-138.091],.92,-.07],shore:[[33,.12,-127],.67,-.16]};
    for(const [key,pose] of Object.entries(poses)){
      u.pose(...pose);t.hour=6.3;t.snap=true;app.draw(0);t.snap=false;
      const shadowPairs=[],fullPairs=[];
      let refreshes=0,calls=0,tris=0;
      try{
        berth.render=(...args)=>{
          const query=active&&gl.createQuery();
          if(query)gl.beginQuery(ext.TIME_ELAPSED_EXT,query);
          const before={...r.info.render};
          const start=performance.now();
          render(...args);
          if(query){
            gl.endQuery(ext.TIME_ELAPSED_EXT);
            active.cpu=performance.now()-start;
            calls=r.info.render.calls-before.calls;
            tris=r.info.render.triangles-before.triangles;
            pending.push([query,active]);
          }
          refreshes++;
        };
        for(let i=-4;i<n;i++){
          if(i%3===0)await tick();
          active=i<0?null:{};
          shadow.update(c,true);
          if(active)shadowPairs.push(active);
          pendingQuery();
        }
        active=null;refreshes=0;
        for(let i=0;i<300;i++){
          t.hour+=1/3600/60;t.elapsed+=1/60;
          app.rig.set(t.hour,t.elapsed);
          shadow.update(c);
        }
        for(let i=-5;i<n;i++){
          const row=[{},{}];if(i>=0)fullPairs.push(row);
          for(const mode of i%2?[1,0]:[0,1]){
            berth.render=mode?render:empty;
            // No cache rebuild while measuring receiver cost.
            t.hour=6.3;app.rig.set(t.hour,t.elapsed);
            shadow.update(c,true);
            const query=i>=0?gl.createQuery():null;
            if(query)gl.beginQuery(ext.TIME_ELAPSED_EXT,query);
            app.draw(1/60);
            if(query){gl.endQuery(ext.TIME_ELAPSED_EXT);pending.push([query,row[mode]])}
          }
          await tick();pendingQuery();
        }
        for(let n=0;pending.length&&n<90;n++){await tick();pendingQuery()}
        if(pending.length)throw Error('GPU queue');
        const valid=fullPairs.filter(a=>a.every(b=>b.gpu));
        const measures=shadowPairs.filter(a=>a.gpu);
        if(valid.length<n/2||measures.length<n/2)throw Error('Disjoint timers');
        rows.push({key,extraCalls:calls,tris,refreshes,shadowCPU:stats(measures.map(a=>a.cpu)),shadowGPU:stats(measures.map(a=>a.gpu)),
          before:stats(valid.map(a=>a[0].gpu)),after:stats(valid.map(a=>a[1].gpu)),receiverGPU:stats(valid.map(a=>a[1].gpu-a[0].gpu))});
      }finally{berth.render=render}
    }
    return {rows,size:[v.target.width,v.target.height],samples:v.target.samples,
      bytes:berth.target.width*berth.target.height*8,error:gl.getError()};
  },Number(process.env.FRAMES??27));
  console.log(JSON.stringify(report));
  assert.equal(report.error,0);assert.deepEqual(errors,[]);
}finally{await browser.close()}

