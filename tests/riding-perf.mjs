// Measure real rAF intervals on a stationary street view and two adjacent
// stretches of Spindle Bridge. One fixed step per frame keeps the wheel path
// repeatable even when a display misses a refresh. Use an idle desktop.
import {launch} from './browser.mjs';
import {preview} from 'vite';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {S,Z,ground} from '../src/fold/route.js';
const touch=process.argv.includes('--touch'),ultra=process.argv.includes('--ultra');
const bell=process.argv.includes('--bell');
const q=touch?0:ultra?3:2;
const w=touch?390:ultra?1920:1600,h=touch?844:w*9/16;
const out=resolve(process.env.OUT||'../scratch/cycling',touch?'touch':ultra?'ultra':'desktop');
await mkdir(out,{recursive:true});
const server=await preview({build:{outDir:resolve(process.env.DIST||'dist')},preview:{port:0,host:'127.0.0.1'}});
let browser;
try{
 const url='http://127.0.0.1:'+server.httpServer.address().port+'/?freeze&adaptive=0&q='+q+(touch?'&ride=1':'');
 const begin=performance.now();
 const r=await launch({width:w,height:h,url,wait:false,touch});browser=r.browser;
 const {page,errors}=r;
 await page.waitForFunction(()=>window.app||document.querySelector('.problem'),null,{timeout:180000});
 const head=await page.evaluate(()=>{
   if(!window.app)throw Error(document.body.innerText);
   const {canvas,renderer,settings,ui,time}=app;
   time.meter=true;time.rate=0;time.hour=6.54;
   settings.hints=false;settings.freeze=false;
   document.getElementById('hud').hidden=false;
   ui.start();ui.frame();
   const gl=renderer.getContext();
   return {gpu:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),tier:settings.tier,w:canvas.width,h:canvas.height,samples:app.view.target.samples,compact:settings.compact};
 });
 const result={...head,load:performance.now()-begin};
 console.log(result);
 const bridge=[[S+.05,ground(71,.05),Z(71)],0,-.3],walk=[[0,.119,-9],0,-.11];
 const sample=async(key,n,skip)=>{
   const rec=await page.evaluate(async({n,skip,bell})=>{
    const {renderer,user:u,step,bikes}=app;
    const intervals=[],counts=[],triangles=[],work=[];let last,t;
    const stats=xs=>{const sorted=[...xs].sort((a,b)=>a-b);return {mean:xs.reduce((a,b)=>a+b,0)/xs.length,p50:sorted[Math.floor(.50*xs.length)],p95:sorted[Math.floor(.95*xs.length)],max:sorted.at(-1)}};
    let start;
    const first=bikes.active?.strikes??0;
    for(let i=0;i<n+skip;i++){
      await new Promise(requestAnimationFrame);
      t=performance.now();if(i===skip)start=u.p.clone();
      const begin=performance.now();
      if(bell&&bikes.active&&i%48===18)bikes.ring();
      step(1/60);
      if(i>=skip){
        work.push(performance.now()-begin);
        intervals.push(t-last);
        counts.push(renderer.info.render.calls);
        triangles.push(renderer.info.render.triangles);
      }
      last=t;
    }
    const times=stats(intervals);
    return {intervals,times,fps:1000/times.mean,work:stats(work),drawCalls:stats(counts),triangles:stats(triangles),distance:u.p.distanceTo(start),kmh:u.speed*3.6,third:bikes.active?.third,strikes:(bikes.active?.strikes??0)-first,gl:renderer.getContext().getError(),...renderer.info.memory};
   },{n,skip,bell});
   if(bell&&rec.third!==undefined&&rec.strikes<4)throw Error('Missing bell strikes');
   if(rec.gl)throw Error('gl '+rec.gl);
   console.log(key,rec.fps.toFixed(2),'fps',rec.times.p95.toFixed(2),'ms p95',rec.distance.toFixed(2),'m',rec.kmh.toFixed(1),'kmh',rec.third,rec.drawCalls.p50,rec.triangles.p50);
   result[key]=rec;
 };
 const reset=pose=>page.evaluate(p=>{app.trip.teleport(p);app.view.cut();for(let i=0;i<16;i++)app.step(1/60)},pose);
 await reset(walk);await sample('street',180,30);
 await reset(bridge);
 const start=performance.now();
 await page.keyboard.press('b');await page.waitForFunction(()=>!!app.bikes.personal);
 result.summon=performance.now()-start;
 // Include the first submit separately. A cold shader can stall the
 // first draw even when the input and subsequent ride are responsive.
 result.firstDraw=await page.evaluate(()=>{
   const t=performance.now();
   app.step(1/60);
   const draw=performance.now()-t;
   for(let j=1;j<30;j++)app.step(1/60);
   return draw;
 });
 const mount=performance.now();
 await page.keyboard.press('e');await page.waitForFunction(()=>!!app.bikes.active);
 result.mount=performance.now()-mount;
 console.log('First summon, submit and mount (ms)',result.summon,result.firstDraw,result.mount);
 await page.keyboard.down('Shift');await page.keyboard.down('w');
 await sample('handlebars',206,87);
 await page.keyboard.press('c');
 await sample('chase',206,66);
 await page.keyboard.up('w');await page.keyboard.up('Shift');
 await page.keyboard.press('e');
 await page.evaluate(()=>{for(let i=0;i<216;i++)app.step(1/60);if(app.bikes.active)throw Error('failed to park')});
 if(result.handlebars.gl||result.chase.gl||result.handlebars.third||!result.chase.third||result.chase.distance<20||result.handlebars.distance<16)throw Error('bad route');
 await reset(walk);await sample('return',180,30);result.errors=errors;
 await writeFile(out+'/info.json',JSON.stringify(result,null,2));
 if(errors.length)throw Error(errors[0]);
}finally{await browser?.close();await server.close()}
