// Emulate a WebGL 2 browser without native stream decompression or
// clip control. Keep the actual hardware texture limits and renderer.
import {launch,capture} from './browser.mjs';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const base=process.env.WORLD_URL||'http://127.0.0.1:5178/';
const out=process.env.OUT||'../private/checks/compat';
const touch=!process.argv.includes('--desktop');
const {page,browser,errors}=await launch({url:null,touch,width:touch?390:1366,height:touch?844:768,dpr:touch?2:1});
await mkdir(out,{recursive:true});
try{
  await page.addInitScript(()=>{
    Object.defineProperty(window,'DecompressionStream',{value:undefined});
    const original=WebGL2RenderingContext.prototype.getExtension;
    WebGL2RenderingContext.prototype.getExtension=function(name){
      return name==='EXT_clip_control'?null:original.call(this,name);
    };
  });
  await page.goto(base+'?freeze&q='+(touch?0:2),{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.app||document.querySelector('.problem'),{},{timeout:90000});
  const result=await page.evaluate(()=>{
    if(!window.app)throw Error(document.querySelector('.problem').innerText);
    const {renderer,indirect,settings}=app;
    const {logarithmicDepthBuffer,reversedDepthBuffer}=renderer.capabilities;
    return {native:typeof DecompressionStream==='function',logarithmicDepthBuffer,reversedDepthBuffer,hash:indirect.hash,compact:settings.compact};
  });
  console.log(result);
  assert.ok(!result.native&&!result.reversedDepthBuffer&&result.logarithmicDepthBuffer&&result.hash);
  for(const [key,pose] of Object.entries({bed:null,rail:[[.16,54,-6.11],0,.248],square:[[1,.12,-43],.241,.069],pier:[[96,2.8,-141],-.229,.088]})){
    await page.evaluate(()=>{app.time.meter=app.time.snap=true});
    console.log(key,await capture(page,out+'/'+key+(touch?'-touch':'-desktop')+'.png',{pose}));
    assert.equal(await page.evaluate(()=>app.renderer.getContext().getError()),0);
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
