import {touchComputer} from './touch-computer.mjs';
// Run against a production build. The test retains the input solely to
// compare every byte to the GPU round trip, so this is not an RSS test.
import {webkit} from 'playwright-core';
import {preview} from 'vite';
import assert from 'node:assert/strict';
const browser=await webkit.launch({executablePath:process.env.TEST_BROWSER});
const server=process.env.WORLD_URL?null:await preview({preview:{host:'127.0.0.1',port:0}});
try{
  const page=await browser.newPage({
    userAgent:touchComputer,
    viewport:{width:390,height:844},hasTouch:true});
  page.on('console',m=>console.log(m.text().slice(0,1100)));
  await page.addInitScript(()=>{
    const define=Object.defineProperty;
    window.originals=new Map();
    Object.defineProperty=function(obj,key,d){
      if(key==='array'&&d.get&&obj.isBufferAttribute)originals.set(obj,obj.array);
      return define(obj,key,d);
    };
  });
  const url=new URL(process.env.WORLD_URL||'http://127.0.0.1:'+server.httpServer.address().port+'/');
  url.search='freeze&safe=1';
  await page.goto(url.href);
  await page.waitForFunction(()=>window.app&&document.querySelector('#curtain.ready'),null,{timeout:120000});
  const report=await page.evaluate(()=>{
    const gl=app.renderer.getContext();
    let bytes=0,fields=0;
    for(const [a,input] of originals){
      if(!Object.getOwnPropertyDescriptor(a,'array').get){console.log('read',a.itemSize,input.constructor.name);continue;}
      const restored=a.array;
      if(input.constructor!==restored.constructor||input.length!==restored.length)throw Error('Type changed');
      const x=new Uint8Array(input.buffer),y=new Uint8Array(restored.buffer);
      for(let i=0;i<x.length;i++)if(x[i]!==y[i])throw Error('Changed byte '+i);
      fields++;bytes+=input.byteLength;
    }
    return {fields,bytes,total:originals.size,error:gl.getError()};
  });
  console.log(report);assert.equal(report.error,0);assert.ok(report.bytes>0);
}finally{await browser.close();await server?.close()}
