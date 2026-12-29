// Use the same isolated WebGL2 stage as verify.mjs. Time the moving vehicle
// pass (including its directional-depth draw) apart from the post process.
import {launch} from '../../tests/browser.mjs';
import {writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const base=process.env.BASE_URL||'http://127.0.0.1:5178';
const file=process.argv[2],empty=!!process.env.EMPTY;
const output=[];
for(const [name,width,height,touch] of [['desktop',1600,900,false],['touch',414,896,true]]){
  const url=base+'/scripts/transit/proof.html?'+(touch?'compact':'desk')+(empty?'&empty':'');
  const {browser,page,errors}=await launch({url,wait:false,width,height,touch,unlimited:true});
  try{
    await page.waitForFunction(()=>!!window.proof,null,{timeout:20000});
    const sample=await page.evaluate(async count=>{
      const {renderer,camera,prepare,views,scene,pipeline,fleet,rendererName,construct}=proof;
      const gl=renderer.getContext();
      const query=gl.getExtension('EXT_disjoint_timer_query_webgl2');
      const next=()=>new Promise(res=>requestAnimationFrame(res));
      const measured={};
      for(const key of ['front','cabin','rider','near','crossing','atSpeed']){
        const times=[],gpu=[],total=[];
        let stats;
        const queue=[];
        const retire=async()=>{
          const sample=queue.shift();
          const {q,before,index}=sample;
          let elapsed;
          if(query){
            while(!gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE))await next();
            if(!gl.getParameter(query.GPU_DISJOINT_EXT))elapsed=gl.getQueryParameter(q,gl.QUERY_RESULT)*1e-6;
            gl.deleteQuery(q);
          }else{
            while(gl.clientWaitSync(q,0,0)===gl.TIMEOUT_EXPIRED)await next();
            gl.deleteSync(q);
          }
          if(index>=0){
            if(elapsed!==undefined)gpu.push(elapsed);
            total.push(performance.now()-before);
          }
        };
        for(let j=-12;j<count;j++){
          const before=performance.now();
          prepare(views[key],j*.01341);
          const placed=performance.now();
          renderer.info.reset();renderer.setRenderTarget(pipeline.target);
          const q=query?gl.createQuery():null;
          if(q)gl.beginQuery(query.TIME_ELAPSED_EXT,q);
          renderer.render(scene,camera);
          if(q)gl.endQuery(query.TIME_ELAPSED_EXT);
          if(j>=0)times.push(placed-before);
          queue.push({q:q||gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0),before,index:j});
          // Queue several draws, otherwise the browser sleeps between queries
          // and the graphics driver may change power states every frame.
          if(queue.length>=8){gl.flush();await retire()}
          stats={...fleet.stats,passengers:proof.people?fleet.passengers.length:0,levels:[...fleet.stats.levels],stageDraws:renderer.info.render.calls,stageTriangles:renderer.info.render.triangles};
        }
        gl.flush();while(queue.length)await retire();
        const summary=a=>{
          a.sort((x,y)=>x-y);
          return a.length?{p50:a[Math.floor(.5*a.length)],p95:a[Math.min(a.length-1,Math.floor(.95*a.length))],n:a.length}:null;
        };
        measured[key]={...stats,updateMs:summary(times),sceneGpuMs:summary(gpu),queryLatencyMs:summary(total)};
      }
      return {rendererName,constructMs:construct,measured};
    },+(process.env.FRAMES||96));
    const result={name,width,height,...sample};output.push(result);
    console.log(name,sample.rendererName,sample.constructMs.toFixed(2)+'ms');
    for(const [key,value] of Object.entries(sample.measured))
      console.log(key,value.triangles,value.stageTriangles,value.passengers,value.updateMs.p50.toFixed(3),value.sceneGpuMs||value.queryLatencyMs);
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
}
if(file)await writeFile(file,JSON.stringify(output,null,2));
