import {webkit} from 'playwright-core';
import {preview} from 'vite';
import assert from 'node:assert/strict';
// Synthetic worst case. Retain all canvas allocations across GC and deny
// new 2D contexts above a test budget, independent of the OS memory limit.
const browser=await webkit.launch({executablePath:process.env.TEST_BROWSER});
const server=process.env.WORLD_URL?null:await preview({preview:{port:0,host:'127.0.0.1'}});
try{
 const page=await browser.newPage({viewport:{width:1194,height:834},hasTouch:true,isMobile:true,deviceScaleFactor:2,
 userAgent:'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1'});
 page.on('response',r=>{if(r.status()>=400)console.log(r.status(),r.url())});
 page.on('pageerror',e=>console.log(e.message));
 page.on('console',m=>console.log(m.text().slice(0,140)));
 await page.addInitScript(limit=>{
   const canvases=new Set(),get=HTMLCanvasElement.prototype.getContext;
   window.peak=0;
   HTMLCanvasElement.prototype.getContext=function(type,...args){
     if(type==='2d'){
       canvases.add(this);
       let area=0;
       for(const c of canvases)area+=c.width*c.height*4/1048576;
       window.peak=Math.max(peak,area);
       if(area>limit)return null;
     }
     return get.call(this,type,...args);
   };
 },Number(process.env.LIMIT||128));
 await page.goto(process.env.WORLD_URL||'http://127.0.0.1:'+server.httpServer.address().port+'/');
 await page.waitForFunction(()=>(window.app&&document.querySelector('#curtain.ready'))||document.querySelector('.problem'),null,{timeout:180000});
 const state=await page.evaluate(()=>({peak,problem:document.querySelector('.problem')?.innerText,compact:window.app?.settings.compact,tier:window.app?.settings.tier,gl:window.app?.renderer.getContext().getError()}));
 console.log(state);
 assert.equal(state.gl,0);assert.equal(state.compact,true);assert.equal(state.tier,0);
 await page.keyboard.down('w');
 await page.waitForFunction(()=>app.user.p.z< -6.16,null,{timeout:60000});
 await page.keyboard.up('w');
 console.log(await page.evaluate(()=>[app.user.p.z,app.home.state.slide,app.renderer.getContext().getError()]));
}finally{await browser.close();await server?.close()}
