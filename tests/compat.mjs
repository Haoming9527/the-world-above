// Emulate a WebGL 2 browser without native stream decompression or
// clip control. Keep the actual hardware texture limits and renderer.
import {launch,capture} from './browser.mjs';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const base=process.env.WORLD_URL||'http://127.0.0.1:5178/';
const out=process.env.OUT||'../private/checks/compat';
const touch=!process.argv.includes('--desktop');
const limited=process.argv.includes('--rgba8');
const {page,browser,errors}=await launch({url:null,touch,width:touch?390:1366,height:touch?844:768,dpr:touch?2:1});
await mkdir(out,{recursive:true});
try{
  await page.addInitScript(limited=>{
    Object.defineProperty(window,'DecompressionStream',{value:undefined});
    const original=WebGL2RenderingContext.prototype.getExtension;
    WebGL2RenderingContext.prototype.getExtension=function(name){
      if(name==='EXT_clip_control'||limited&&/^EXT_color_buffer_(half_)?float$/.test(name))return null;
      return original.call(this,name);
    };
  },limited);
  await page.goto(base+'?freeze&q='+(touch?0:2),{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.app||document.querySelector('.problem'),{},{timeout:90000});
  const result=await page.evaluate(()=>{
    if(!window.app)throw Error(document.querySelector('.problem').innerText);
    const {renderer,indirect,settings}=app;
    const {logarithmicDepthBuffer,reversedDepthBuffer}=renderer.capabilities;
    const hasFloat=['EXT_color_buffer_float','EXT_color_buffer_half_float'].some(x=>renderer.extensions.has(x));
    return {hasFloat,native:typeof DecompressionStream==='function',logarithmicDepthBuffer,reversedDepthBuffer,hash:indirect.hash,compact:settings.compact};
  });
  console.log(result);
  if(limited)assert.equal(result.hasFloat,false);
  assert.ok(!result.native&&!result.reversedDepthBuffer&&result.logarithmicDepthBuffer&&result.hash);
  for(const [key,pose] of Object.entries({bed:null,rail:[[.16,54,-6.11],0,.248],square:[[1,.12,-43],.241,.069],pier:[[96,2.8,-141],-.229,.088]})){
    await page.evaluate(()=>{app.time.meter=app.time.snap=true});
    console.log(key,await capture(page,out+'/'+key+(limited?'-rgba8':'')+(touch?'-touch':'-desktop')+'.png',{pose}));
    assert.equal(await page.evaluate(()=>app.renderer.getContext().getError()),0);
  }
  if(limited){
    // Verify all the levels consumed by sampleStudio in both live rooms.
    // Attach the texture to a private read framebuffer to leave the
    // renderer’s draw framebuffer and viewport intact.
    const probe=await page.evaluate(()=>{
      const {renderer:r,studio:s,user,time}=app;
      const g=r.getContext(),fb=g.createFramebuffer(),mode=g.READ_FRAMEBUFFER;
      const previous=g.getParameter(g.READ_FRAMEBUFFER_BINDING);
      function read(map){
        const texture=map.uStudio.value;
        if(!texture?.isCubeTexture||map.uStudioWeight.value!==1)throw Error('Missing interior reflection');
        const raw=r.properties.get(texture).__webglTexture;
        const means=[];
        g.bindFramebuffer(mode,fb);
        for(let face=0;face<6;face++)for(let level=0;level<6;level++){
          g.framebufferTexture2D(mode,g.COLOR_ATTACHMENT0,g.TEXTURE_CUBE_MAP_POSITIVE_X+face,raw,level);
          if(g.checkFramebufferStatus(mode)!==g.FRAMEBUFFER_COMPLETE)throw Error('Missing reflection level');
          const n=texture.image[face].width>>level;
          const data=new Uint8Array(n*n*4);
          g.readPixels(0,0,n,n,g.RGBA,g.UNSIGNED_BYTE,data);
          let sum=0;
          for(let i=0;i<data.length;i+=4)sum+=data[i]+data[i+1]+data[i+2];
          means.push(sum/(n*n*3));
        }
        g.bindFramebuffer(mode,previous);
        return means;
      }
      try{
        user.reset();time.snap=true;time.choose(9.5,0);app.draw(0);
        const day=read(s.uniforms);s.bathLight(time.elapsed,true);
        const bath=read(s.bath);
        time.choose(22,0);app.draw(0);s.refresh();
        const night=read(s.uniforms);
        return {day,bath,night,gl:g.getError()};
      }finally{g.bindFramebuffer(mode,previous);g.deleteFramebuffer(fb)}
    });
    assert.equal(probe.gl,0);
    const mean=a=>a.reduce((s,x)=>s+x)/a.length;
    for(const k of ['day','bath','night']){
      const a=probe[k];
      console.log('Reflection',k,a.length,'face levels, mean',mean(a));
      assert.equal(a.length,36);assert.ok(a.every(x=>x>=0&&x<255));
      assert.ok(mean(a)>0&&Math.max(...a)-Math.min(...a)>1);
    }
    assert.ok(mean(probe.day)>mean(probe.night));
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
