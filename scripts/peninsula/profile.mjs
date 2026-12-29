import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {launch} from '../../tests/browser.mjs';
import {stage,placeCamera,views,audit} from './stage.mjs';

const base=process.env.WORLD_URL||'http://127.0.0.1:5178/';
const output=resolve(process.argv[2]||'../private/peninsula/profile');
const touch=!!process.env.TOUCH,limited=!!process.env.LIMITED;
const tier=+(process.env.QUALITY??(touch?0:2));
const frames=+(process.env.FRAMES||120);
const pulse=!!process.env.PULSE;
if(pulse)assert.equal(frames%4,0,'Pulse runs require complete control, field, field, control cycles');
const list=process.env.VIEWS?.split(',')||['dock','station','plots','apartment'];
const run=list.map(name=>views.find(r=>r[0]===name));
await mkdir(output,{recursive:true});

async function bench(skip){
  const name=skip?'base':'field';
  const {page,browser,errors,log}=await launch({url:null,touch,
    width:+(process.env.WIDTH||(touch?414:1920)),height:+(process.env.HEIGHT||(touch?868:1080))});
  try{
    await stage(page,{limited,skip});
    await page.goto(new URL('?freeze&trace=1&q='+tier,base).href,{waitUntil:'domcontentloaded',timeout:65000});
    await page.waitForFunction(()=>window.app||document.getElementById('curtain')?.innerText?.includes('Unable'),{},{timeout:70000});
    assert.equal(await page.evaluate(()=>!!window.app?.peninsula),!skip);
    await page.evaluate(placeCamera);
    const outputRows=[];
    for(const row of run){
      const data=await page.evaluate(async([pose,frames,pulse])=>{
        const {time,renderer}=app;
        const gl=renderer.getContext(),ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');
        const tick=()=>new Promise(resolve=>requestAnimationFrame(resolve));
        const queries=[],durations=[],timestamps=[],gpu=[];
        const flush=()=>{
          if(!ext)return;
          if(gl.getParameter(ext.GPU_DISJOINT_EXT))throw Error('GPU timing disjoint');
          while(queries.length&&gl.getQueryParameter(queries[0],gl.QUERY_RESULT_AVAILABLE)){
            const q=queries.shift();
            gpu.push(gl.getQueryParameter(q,gl.QUERY_RESULT)*1e-6);gl.deleteQuery(q);
          }
        };
        window.penPose(pose);app.draw(0);app.draw(0);
        time.snap=false;time.meter=true;
        for(let i=-38;i<frames;i++){
          const t=await tick();
          if(i>=0)timestamps.push(t);
          flush();
          time.elapsed+=1/60;
          if(pulse)app.peninsula.u.uPenWeight.value=i<0||((i&3)===1||(i&3)===2)?1:0;
          const q=i>=0&&ext?gl.createQuery():null;
          if(q)gl.beginQuery(ext.TIME_ELAPSED_EXT,q);
          const start=performance.now();
          app.draw(1/60);
          if(i>=0)durations.push(performance.now()-start);
          if(q){gl.endQuery(ext.TIME_ELAPSED_EXT);queries.push(q)}
        }
        for(let i=0;i<100&&queries.length;i++){await tick();flush()}
        const report=a=>{
          if(!a.length)return null;
          const sorted=a.slice().sort((x,y)=>x-y);
          return {n:a.length,mean:a.reduce((x,y)=>x+y)/a.length,
            p50:sorted[Math.floor(a.length*.5)],p95:sorted[Math.floor(a.length*.95)],max:sorted.at(-1)};
        };
        const delta=timestamps.slice(1).map((t,i)=>t-timestamps[i]);
        let phase=null;
        if(pulse&&ext){
          const on=(_,i)=>(i&3)===1||(i&3)===2;
          const paired=[];
          for(let i=0;i<gpu.length-3;i+=4){
            const aa=.5*(gpu[i]+gpu[i+3]);
            const bb=.5*(gpu[i+1]+gpu[i+2]);
            paired.push(bb-aa);
          }
          phase={active:report(gpu.filter(on)),idle:report(gpu.filter((v,i)=>!on(v,i))),delta:report(paired)};
        }
        let meter=null;
        if(app.peninsula){
          app.peninsula.u.uPenWeight.value=1;
          const loops=5000,samples=[];
          for(let k=0;k<7;k++){
            const start=performance.now();
            for(let i=0;i<loops;i++)app.peninsula.update(app.rig,app.camera);
            samples.push((performance.now()-start)*1e3/loops);
          }
          meter=report(samples);
        }
        return {id:pose[0],phase,meter,cpu:report(durations),gpu:report(gpu),frames:report(delta),fps:1000/report(delta).mean,
          calls:renderer.info.render.calls,tris:renderer.info.render.triangles,
          size:[renderer.domElement.width,renderer.domElement.height],error:gl.getError()};
      },[row,frames,pulse]);
      assert.equal(data.error,0);
      outputRows.push(data);
      if(data.phase)console.log('GPU active, idle and paired median delta ms',
        ...[data.phase.active,data.phase.idle,data.phase.delta].map(a=>a.p50.toFixed(3)));
      console.log(name,data.id,'fps',data.fps.toFixed(1),'CPU',data.cpu.mean.toFixed(2),'GPU',data.gpu?.mean.toFixed(2),
        'GPU p95',data.gpu?.p95.toFixed(2),'meter µs',data.meter?.p50.toFixed(2),'calls',data.calls,'pixels',data.size.join('×'));
    }
    const checks=await page.evaluate(audit);
    const boot=log.filter(x=>/assets ready|compiled|first frame submitted/.test(x));
    await writeFile(output+'/'+name+'.json',JSON.stringify({boot,checks,outputRows},null,2));
    console.log(name,boot);
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
}
for(const skip of pulse||process.env.FIELD_ONLY?[false]:[true,false])await bench(skip);
