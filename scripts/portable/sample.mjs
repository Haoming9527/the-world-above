// Sample the same compact atlas on Chromium's high-quality image resize path.
// Read the actual RGBA texels, including colour under partial transparency.
import {preview} from 'vite';
import {launch} from '../../tests/browser.mjs';
import {resolve} from 'node:path';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const dir=resolve(process.argv[2]||'.cache/portable');
const source=resolve('public');
await mkdir(dir,{recursive:true});
const files=[
  ...['cloth.webp','weave.webp'].map(v=>['residents/'+v,3/8]),
  ...['wood.webp','wood-nr.jpg','sprigs.webp','sprigs-nr.webp'].map(v=>['grove/'+v,.5]),
  ...['orchard.webp','orchard-nr.jpg','spurs.webp','spurs-nr.webp'].map(v=>['pear/'+v,.5]),
  ...['garden.webp','garden-nr.jpg'].map(v=>['botany/'+v,.5]),
];
const server=await preview({configFile:false,build:{outDir:source},preview:{host:'127.0.0.1',port:0,open:false}});
const {page,browser,errors}=await launch({url:null});
try{
  await page.route('**/__fixture',route=>route.fulfill({body:'<!doctype html><link rel="icon" href="data:,">',contentType:'text/html'}));
  await page.goto('http://127.0.0.1:'+server.httpServer.address().port+'/__fixture');
  const manifest=[];
  for(const [file,scale] of files){
    const result=await page.evaluate(async({file,scale})=>{
      const source=new Image();source.src='/'+file;
      await source.decode();
      const w=source.width*scale,h=source.height*scale;
      const bitmap=await createImageBitmap(source,{
        resizeWidth:w,resizeHeight:h,resizeQuality:'high',
        premultiplyAlpha:'none',colorSpaceConversion:'none'
      });
      const gl=window.gl||(window.gl=document.createElement('canvas').getContext('webgl2'));
      const texture=gl.createTexture(),fb=gl.createFramebuffer();
      gl.bindTexture(gl.TEXTURE_2D,texture);
      gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,bitmap);
      bitmap.close();
      gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0);
      if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Incomplete');
      const pixels=new Uint8Array(w*h*4);
      gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
      gl.deleteFramebuffer(fb);gl.deleteTexture(texture);
      if(gl.getError())throw Error('Readback failed');
      const raw=await new Promise(done=>{const r=new FileReader();r.onloadend=()=>done(r.result);r.readAsDataURL(new Blob([pixels]))});
      return {w,h,b64:raw.split(',')[1]};
    },{file,scale});
    const {w,h,b64}=result;const bytes=Buffer.from(b64,'base64');assert.equal(bytes.length,w*h*4);
    console.log(file,w,h);
    const raw=file.replace('/','-')+'.rgba';
    await writeFile(resolve(dir,raw),bytes);
    manifest.push({file,w,h,raw});
  }
  // Preserve the original CPU sampling grid for deterministic grass cover.
  const png=await page.evaluate(async()=>{
    const src=new Image();src.src='/geography/cover.webp';await src.decode();
    const canvas=document.createElement('canvas');canvas.width=canvas.height=768;
    const ctx=canvas.getContext('2d');ctx.imageSmoothingQuality='high';ctx.drawImage(src,0,0,768,768);
    return canvas.toDataURL().split(',')[1];
  });
  await writeFile(resolve(dir,'habitat.png'),Buffer.from(png,'base64'));
  assert.deepEqual(errors,[]);
  await writeFile(resolve(dir,'manifest.json'),JSON.stringify(manifest,null,2));
} finally {await browser.close();await server.close()}
