// Read all mip levels uploaded by the ordinary image and damaged-packet
// paths to distinguish texture errors from moving scene samples.
import {launch} from './browser.mjs';
import {createServer} from 'vite';
import {gzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
const server=await createServer({configFile:false,server:{host:'127.0.0.1',port:0,hmr:false,watch:null}});
await server.listen(0);
const {page,browser,errors}=await launch({url:null});
try{
  await page.route('**/__fixture',r=>r.fulfill({body:'<!doctype html><link rel="icon" href="data:,">',contentType:'text/html'}));
  await page.route('**/blocks/**/*.bin',r=>r.fulfill({
    status:200,contentType:'application/octet-stream',body:gzipSync(Buffer.alloc(16))}));
  await page.goto('http://127.0.0.1:'+server.httpServer.address().port+'/__fixture');
  const result=await page.evaluate(async()=>{
    const T=await import('/tests/engine.js');
    const {plates}=await import('/src/base/loader.js');
    const manager=new T.LoadingManager(),renderer=new T.WebGLRenderer();
    // This test never submits a compressed block to the renderer.
    const reference=plates(manager,true);
    const retry=plates(manager,true,{extensions:{has:()=>true,get:()=>({getSupportedProfiles:()=>['ldr']})}});
    const gl=renderer.getContext(),fb=gl.createFramebuffer();
    const urls=['geography/cover','civic/c','civic/n','civic/rm','cycles/c',
      'lido/faience-c','lido/faience-n','residents/compact/weave','grove/compact/wood-nr',
      'pear/compact/orchard-nr','botany/compact/garden-nr'];
    let levels=0,components=0;
    for(const name of urls){
      const path='/'+name+(name.includes('/compact/')?'.jpg':'.webp');
      const srgb=['civic/c','cycles/c','lido/faience-c'].includes(name);
      const group=await Promise.all([reference.loadAsync(path),retry.loadAsync(path)]);
      group[0].flipY=!(name.includes('/compact/')||name==='geography/cover');
      for(const t of group){
        if(t.isCompressedTexture||t.flipY!==group[0].flipY)throw Error('Failed image retry '+name);
        if(srgb)t.colorSpace=T.SRGBColorSpace;
        renderer.initTexture(t);
      }
      const {width,height}=group[0].image;
      gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
      for(let level=0;level<=Math.floor(Math.log2(Math.max(width,height)));level++){
        const w=Math.max(1,width>>level),h=Math.max(1,height>>level);
        const data=group.map(t=>{
          const native=renderer.properties.get(t).__webglTexture;
          gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,native,level);
          if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error(name+' mip '+level);
          const bytes=new Uint8Array(w*h*4);
          gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
          if(gl.getError())throw Error('Read failure '+name);
          return bytes;
        });
        for(let i=0;i<data[0].length;i++)if(data[0][i]!==data[1][i])throw Error(name+' at mip '+level+' offset '+i);
        levels++;components+=data[0].length;
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      group.forEach(t=>t.dispose());
    }
    gl.deleteFramebuffer(fb);renderer.dispose();
    return {chains:urls.length,levels,components};
  });
  console.log(result);
  assert.equal(result.chains,11);
  assert.deepEqual(errors,[]);
}finally{await browser.close();await server.close()}
