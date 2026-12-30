// Matched sequences on the same warmed device and canvas. Alternate the
// order to offset startup and thermal drift. Keep native pacing separate
// from unrestricted GPU timestamp samples. Use only on an idle device.
import assert from 'node:assert/strict';
import {writeFile,mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {launch} from './browser.mjs';
const dest=resolve(process.argv[2]||'../private/checks/openings-rate');
const options=JSON.parse(process.argv[3]||'{}');
const {touch=false,q=touch?0:2,width=touch?390:1920,height=touch?844:1080,dpr=touch?2:1,
  frames=108,warm=29,rounds=2,unlimited=false,track=['bed','turn','stand','approach','track','rail','walk'],
  variants={full:{enabled:false},cut:{enabled:true}},hz=touch?30:60}=options;
const url=(process.env.WORLD_URL||'http://127.0.0.1:5178/')+'?freeze&q='+q;
await mkdir(dest,{recursive:true});
const {page,browser,errors}=await launch({width,height,dpr,url,touch,unlimited});
try{
  const config={touch,q,width,height,dpr,frames,warm,rounds,unlimited,track,variants,hz};
  const result=await page.evaluate(async({frames,warm,rounds,track,variants,hz})=>{
    const {camera,user,settings,display,renderer:r,view,home,time,portals}=window.app;
    const gl=r.getContext(),sight=portals.sight;
    const debug=gl.getExtension('WEBGL_debug_renderer_info');
    const card=gl.getParameter(debug?.UNMASKED_RENDERER_WEBGL??gl.RENDERER);
    const ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');
    const base={enabled:true,terrain:true,objects:true,trees:true};
    // The standing viewpoints follow the first continuous keyboard walk.
    const starts={bed:null,turn:null,stand:[[-1.517,54,.984],-.284,-.095],
      approach:[[-.769,54,-1.549],-.267,-.008],track:[[-.375,54,-3.38],-.158,.095],
      wall:[[-3.544,54,.454],-.641,.043],rail:[[-.11,54,-6.169],-.037,.211],walk:null};
    const initial={...home.state};
    Object.assign(settings,{freeze:false,adaptive:false,reduce:false});
    display.resize();Object.assign(time,{freeze:true,meter:true,snap:false,rate:1});
    const tick=()=>new Promise(ok=>requestAnimationFrame(ok));
    const byte=new Uint8Array(4),rows=[];
    const dt=1/hz,still={x:0,z:0,run:false},walk={...still,z:-1};
    const sequence=Object.entries(variants);
    for(let round=0;round<rounds;round++){
      for(const id of track){
        for(const [variant,overrides] of sequence){
          Object.assign(sight,base,overrides);
          const start=starts[id];
          if(start)user.pose(...start);else user.reset();
          Object.assign(home.state,initial);
          if(id==='approach'||id==='track'||id==='rail')Object.assign(home.state,{slide:1,slider:true});
          time.elapsed=1.625;time.choose(6.3,0);time.snap=true;app.draw(0);time.snap=false;
          const n=id==='walk'?Math.ceil(hz*5.1):frames;
          const seq=[],queue=[];
          let lost=0;
          const poll=()=>{
            if(!ext||!queue.length)return;
            const bad=gl.getParameter(ext.GPU_DISJOINT_EXT);
            while(queue[0]&&gl.getQueryParameter(queue[0].query,gl.QUERY_RESULT_AVAILABLE)){
              const {query,sample}=queue.shift();
              if(!bad)sample.gpu=gl.getQueryParameter(query,gl.QUERY_RESULT)*1e-6;
              else lost++;
              gl.deleteQuery(query);
            }
          };
          let previous=null,zone=sight.live;
          for(let i=-warm;i<n;i++){
            const clock=await tick();
            if(previous)previous.frame=clock-previous.start;
            const step=id==='walk';
            if(!step){
              time.elapsed+=dt;
              if(id==='turn'||id==='stand'||id==='approach'||id==='track'){
                user.look(Math.sin(i*.092)*.006,Math.cos(i*.049)*.00095);
                user.align(0,true);
              }
            }
            const query=ext&&i>=0?gl.createQuery():null;
            const t=performance.now();
            if(query)gl.beginQuery(ext.TIME_ELAPSED_EXT,query);
            if(step)app.step(dt,i>=0?walk:still);else app.draw(dt);
            if(query)gl.endQuery(ext.TIME_ELAPSED_EXT);
            const cpu=performance.now()-t;
            if(i>=0){
              const sample={i,start:clock,cpu,faces:r.info.render.triangles,calls:r.info.render.calls,
                objects:sight.count,tiles:portals.hills.count,z:camera.position.z,transition:zone!==sight.live};
              previous=sample;seq.push(sample);
              if(query)queue.push({query,sample});
            }
            zone=sight.live;
            poll();
          }
          previous.frame=(await tick())-previous.start;
          gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,byte);
          for(let i=0;queue.length&&i<32;i++){await tick();poll()}
          rows.push({id,round,variant,lost,pending:queue.length,seq});
        }
      }
      sequence.reverse();
    }
    return {card,timer:!!ext,rows,glError:gl.getError(),size:[gl.drawingBufferWidth,gl.drawingBufferHeight],
      plate:[view.target.width,view.target.height,view.target.samples]};
  },config);
  await writeFile(resolve(dest,'timing.json'),JSON.stringify({config,result,errors}));
  assert.ok(!result.glError);
  assert.deepEqual(errors,[]);
  const report=[];
  for(const id of track)for(const variant in variants){
    const all=result.rows.filter(x=>x.id===id&&x.variant===variant).flatMap(x=>x.seq);
    const by=key=>all.map(s=>s[key]).filter(Number.isFinite).sort((a,b)=>a-b);
    const mean=key=>by(key).reduce((a,b)=>a+b,0)/by(key).length;
    const quant=(key,f)=>by(key)[Math.floor(f*by(key).length)]?.toFixed(2);
    report.push({id,variant,n:all.length,triangles:Math.round(mean('faces')),calls:Math.round(mean('calls')),
      fps:(1000/mean('frame')).toFixed(1),gpu:quant('gpu',.5),gpu95:quant('gpu',.95),
      cpu:quant('cpu',.5),cpu95:quant('cpu',.95),frame95:quant('frame',.95)});
  }
  console.log(result.card,result.size,result.plate,result.timer);console.table(report);
}finally{await browser.close()}
