// Compare camera motion with district probes and with residential charts.
// Each run starts a clean browser so material caches stay independent.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {launch} from '../../../tests/browser.mjs';
import {stage} from '../stage.mjs';
import {housingViews,stageHouses} from './stage.mjs';

const url=process.env.WORLD_URL||'http://127.0.0.1:5178/';
const touch=!!process.env.TOUCH;
const out=resolve(process.argv[2]);
const frames=Number(process.env.FRAMES||72);
const views=process.env.VIEWS?.split(',')||['littleQuay','terraces','spire','nightRoom'];
const modes=process.env.MODES?.split(',')||['paired'];
await mkdir(out,{recursive:true});

for(const mode of modes){
  const {page,browser,errors}=await launch({url:null,width:touch?414:1920,height:touch?868:1080,touch});
  try{
    await stage(page,{limited:touch||!!process.env.LIMITED});
    await stageHouses(page,{mode});
    await page.goto(new URL('?freeze&trace=1&q='+(touch?0:2),url).href,{waitUntil:'domcontentloaded',timeout:60000});
    await page.waitForFunction(()=>window.app,{},{timeout:80000});
    const store={stats:await page.evaluate(()=>app.houses.stats),measurements:[]};
    assert.equal(!!store.stats.attached,mode!=='base');
    if(mode==='paired'){
      assert.equal(frames%8,0);
      await page.evaluate(()=>{
        if(!globalThis.houseVariants?.length)throw Error('Missing material controls');
        for(const {original} of houseVariants)app.peninsula.attach(original);
      });
    }
    for(const title of views){
      const row=housingViews.find(v=>v[0]===title);
      assert.ok(row,'Unknown test view '+title);
      const report=await page.evaluate(async({row,frames})=>{
        const [name,p,yaw,pitch,hour]=row;
        const {renderer,user,time,draw}=app;
        const gl=renderer.getContext(),ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');
        const tick=()=>new Promise(resolve=>requestAnimationFrame(resolve));
        const gpu=[],cpu=[],frame=[],queue=[];
        const variants=globalThis.houseVariants;
        // Reverse the sequence every four frames so each side sees every
        // phase of the application's regular probe and shadow updates.
        const enabled=i=>(((i&3)===1||(i&3)===2)!==!!(i&4));
        const measure=()=>{
          if(!ext)return;
          if(gl.getParameter(ext.GPU_DISJOINT_EXT))throw Error('Disjoint timer');
          while(queue.length&&gl.getQueryParameter(queue[0],gl.QUERY_RESULT_AVAILABLE)){
            const query=queue.shift();
            gpu.push(gl.getQueryParameter(query,gl.QUERY_RESULT)*1e-6);
            gl.deleteQuery(query);
          }
        };
        user.pose(p,yaw,pitch);
        Object.assign(time,{freeze:true,snap:true,meter:true,hour,elapsed:96});
        user.align(0,true);draw(0);draw(0);time.snap=false;
        for(let i=-32,last=0;i<frames;i++){
          const stamp=await tick();if(i>=0)frame.push(stamp-last);last=stamp;
          measure();
          if(variants)for(const {mesh,direct,original} of variants){
            original.emissiveIntensity=direct.emissiveIntensity;
            mesh.material=enabled(i)?direct:original;
          }
          time.elapsed+=1/60;
          user.look(Math.sin(i*.096)*.0035,Math.cos(i*.049)*.0010);
          user.align(0,true);
          const query=i>=0&&ext?gl.createQuery():null;
          if(query)gl.beginQuery(ext.TIME_ELAPSED_EXT,query);
          const a=performance.now();draw(1/60);
          if(i>=0)cpu.push(performance.now()-a);
          if(query){gl.endQuery(ext.TIME_ELAPSED_EXT);queue.push(query)}
        }
        for(let i=0;i<90&&queue.length;i++){await tick();measure()}
        const stats=values=>{
          if(!values.length)return null;
          values.sort((a,b)=>a-b);
          const at=f=>values[Math.floor(values.length*f)];
          return {n:values.length,mean:values.reduce((a,b)=>a+b,0)/values.length,p50:at(.5),p95:at(.95)};
        };
        const clock=stats(frame);
        let paired;
        if(variants&&gpu.length){
          const delta=[],on=[],off=[];
          for(let i=0;i<gpu.length;i+=4){
            let sum=0;
            for(let j=0;j<4;j++){
              const active=enabled(i+j);
              (active?on:off).push(gpu[i+j]);
              sum+=gpu[i+j]*(active?1:-1);
            }
            delta.push(sum*.5);
          }
          paired={on:stats(on),off:stats(off),delta:stats(delta)};
        }
        return {name,paired,fps:1000/clock.mean,clock,cpu:stats(cpu),gpu:stats(gpu),size:[gl.drawingBufferWidth,gl.drawingBufferHeight],
          calls:renderer.info.render.calls,tris:renderer.info.render.triangles,textures:renderer.info.memory.textures,error:gl.getError()};
      },{row,frames});
      assert.equal(report.error,0);
      if(report.gpu)assert.equal(report.gpu.n,frames);
      console.log(mode,title,report.size.join('×'),report.fps.toFixed(2),'fps p50 ms',
        'CPU',report.cpu.p50.toFixed(2),'GPU',report.gpu?.p50.toFixed(2),'draws',report.calls);
      if(report.paired)console.log('Median ms on/off/paired delta',
        ...['on','off','delta'].map(k=>report.paired[k].p50.toFixed(3)));
      store.measurements.push(report);
    }
    await writeFile(out+'/'+mode+'.json',JSON.stringify(store,null,2));
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
}
