// DIST=dist node tests/aperture.mjs
// Q=3 selects the highest mobile tier. FALLBACK=1 selects the byte cube.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {HalfFloatType} from 'three';
import {preview} from 'vite';
import {launch} from './browser.mjs';

const server=await preview({configFile:false,build:{outDir:resolve(process.env.DIST||'dist')},
  preview:{host:'127.0.0.1',port:0,open:false}});
const tier=Number(process.env.Q||0),fallback=process.env.FALLBACK==='1';
const url='http://127.0.0.1:'+server.httpServer.address().port+'/?freeze&adaptive=0&q='+tier;
const {browser,page,errors}=await launch({width:844,height:390,touch:true,dpr:2,url:null});
try{
  if(fallback)await page.addInitScript(()=>{
    const p=WebGL2RenderingContext.prototype,get=p.getExtension;
    p.getExtension=function(name){
      if(/astc|anisotropic|clip_control|parallel_shader|timer_query|color_buffer_(?:half_)?float/i.test(name))return null;
      return get.apply(this,arguments);
    };
  });
  await page.goto(url,{waitUntil:'domcontentloaded',timeout:120000});
  await page.waitForFunction(()=>window.app,null,{timeout:120000});
  const result=await page.evaluate(half=>{
    const {renderer:r,scene,studio:s,time,user,home,sun}=app;
    const gl=r.getContext(),shadow=sun.key.shadow.camera;
    time.meter=time.snap=true;time.rate=0;
    const masks=new Map();
    scene.traverse(o=>{if(o.isMesh)masks.set(o.layers,o.layers.mask)});
    const deck=s.setAperture(null);
    let count=0;
    const checked={
      restrict(p){
        deck?.restrict(p);
        for(const [layer,before] of masks)if(layer.mask!==before){
          if(!layer.test(shadow.layers)||layer.mask&1)throw Error('Caster is unavailable to solar pass');
          count++;
        }
      },
      restore(){deck?.restore()}
    };
    function read(mask){
      count=0;
      s.setAperture(mask);s.refresh(time.elapsed);
      for(const [layer,before] of masks)if(layer.mask!==before)throw Error('Unrestored layer');
      const texture=s.uniforms.uStudio.value,tex=r.properties.get(texture).__webglTexture;
      const {width,height}=texture.image[0],hdr=texture.type===half;
      const fb=gl.createFramebuffer(),prior=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING);
      const out=[],levels=hdr?texture.mipmaps.length:1+Math.floor(Math.log2(width));
      try{
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER,fb);
        for(let l=0;l<levels;l++)for(let j=0;j<6;j++){
          const w=width>>l,h=height>>l;
          gl.framebufferTexture2D(gl.READ_FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_CUBE_MAP_POSITIVE_X+j,tex,l);
          if(gl.checkFramebufferStatus(gl.READ_FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Incomplete cube');
          const buffer=new (hdr?Float32Array:Uint8Array)(w*h*4);
          gl.readPixels(0,0,w,h,gl.RGBA,hdr?gl.FLOAT:gl.UNSIGNED_BYTE,buffer);
          out.push(buffer);
        }
      }finally{
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER,prior);
        gl.deleteFramebuffer(fb);
      }
      if(gl.getError()!==gl.NO_ERROR)throw Error('GL error');
      return {hdr,levels,out,count};
    }
    function compare(a,b,c){
      let n=0,lit=0;
      for(let j=0;j<a.length;j++)for(let k=0;k<a[j].length;k++){
        const x=a[j][k];
        if(!Number.isFinite(x)||x!==b[j][k]||x!==c[j][k])
          throw Error('Radiance differed on face '+j%6+' mip '+Math.floor(j/6)+' channel '+k);
        if(k%4!==3&&x>0)lit++;
        n++;
      }
      if(!lit)throw Error('Empty cube');
      return n;
    }
    const report=[];
    try{
      for(const hour of [6.33,12.4,18.41,23.2]){
        time.choose(hour,0);user.reset();
        const open=hour>10?1:0;
        Object.assign(home.state,{front:open,slide:open,gather:open,bath:open,bathOpen:!!open});
        app.draw(0);app.draw(0);
        const before=read(null),masked=read(checked),after=read(null);
        const {hdr,levels,count}=masked;
        report.push({hour,tier:app.settings.tier,hdr,levels,count,components:compare(before.out,masked.out,after.out)});
      }
      if(app.settings.tier===0){
        for(const tier of [3,0]){
          app.display.setTier(tier);app.draw(0);
          const before=read(null),masked=read(checked),after=read(null);
          const {hdr,levels,count}=masked;
          report.push({tier,hdr,levels,count,components:compare(before.out,masked.out,after.out)});
        }
      }
    }finally{s.setAperture(deck)}
    return report;
  },HalfFloatType);
  assert.deepEqual(errors,[]);
  for(const {count,hdr,levels,components,tier:active} of result){
    if(active===0)assert(count>0);
    else assert.equal(count,0);
    if(fallback)assert(!hdr);
    assert.equal(levels,hdr?6:9);
    assert.equal(components,hdr?2096640:2097144);
  }
  console.log(JSON.stringify(result,null,2));
}finally{await browser.close();await server.close()}
