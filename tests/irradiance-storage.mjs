// Exercise all twelve illumination coefficients through the actual renderer.
// Reload the original assets only after startup, one interior at a time.
// This is a correctness fixture with synchronous readback, not a timing run.
import {launch} from './browser.mjs';
import {preview} from 'vite';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';

const dir=resolve(process.argv[2]||'../private/checks/irradiance');
await mkdir(dir,{recursive:true});
const profiles=(process.env.PROFILES||'desktop,touch').split(',');
const srv=await preview({configFile:false,build:{outDir:resolve(process.env.DIST||'dist')},preview:{port:0,host:'127.0.0.1',open:false}});
async function inspect(){
  const a=window.app;
  const {renderer,settings,quay,ward,indirect}=a;
  const cases=[
    ['/light',indirect.uniforms],['/light/gallery',quay.transfer.u],
    ['/light/cafe',ward.cafe.transfer.u],
    ...['grafts','workshop','archive'].map(k=>['/light/'+k,ward.market[k].transfer.u])
  ];
  const gl=renderer.getContext();
  const fb=gl.createFramebuffer(),prev=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING);
  const handle=gl.getParameter(gl.TEXTURE_BINDING_2D),scratch=gl.createTexture();
  const prevFlip=gl.getParameter(gl.UNPACK_FLIP_Y_WEBGL),prevPremul=gl.getParameter(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL);
  const stats=[];
  try{
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER,fb);
    gl.bindTexture(gl.TEXTURE_2D,scratch);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
    for(const [path,u] of cases){
      if(!u||u.mapMore.value)throw Error('Expected packed lighting in '+path);
      const maps=[u.mapSky.value,u.mapBeam.value,u.mapLamp.value];
      const {width,height}=maps[0].image;
      const bytes=width*height*4;
      function read(texture,dst){
        if(!texture)throw Error('Texture missing in '+path);
        gl.framebufferTexture2D(gl.READ_FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0);
        if(gl.checkFramebufferStatus(gl.READ_FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Cannot sample '+path);
        gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,dst);
        if(gl.getError())throw Error('Readback failed at '+path);
      }
      const source=async(id,data)=>{
        const res=await fetch(path+(settings.compact?'/compact/':'/')+id+'.webp');
        if(!res.ok)throw Error('Missing source '+path+'/'+id);
        const bitmap=await createImageBitmap(await res.blob(),{colorSpaceConversion:'none',premultiplyAlpha:'none'});
        try{
          if(bitmap.width!==width||bitmap.height!==height)throw Error('Chart dimensions changed at '+path);
          gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,bitmap);
        }finally{bitmap.close()}
        read(scratch,data);
      };
      const aux=new Uint8Array(bytes),before=new Uint8Array(bytes),after=new Uint8Array(bytes);
      await source('aux',aux);
      let changed=0,max=0;
      for(const [i,id] of ['sky','sun','lamp'].entries()){
        await source(id,before);
        read(renderer.properties.get(maps[i]).__webglTexture,after);
        for(let j=0;j<bytes;j+=4){
          before[j+3]=aux[j+i];
          for(let k=0;k<4;k++)if(before[j+k]!==after[j+k]){
            changed++;
            max=Math.max(max,Math.abs(before[j+k]-after[j+k]));
          }
        }
      }
      stats.push({path,width,height,coefficients:bytes*3,bytesSaved:bytes,changed,max});
    }
  }finally{
    gl.bindTexture(gl.TEXTURE_2D,handle);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER,prev);gl.deleteFramebuffer(fb);gl.deleteTexture(scratch);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,prevFlip);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,prevPremul);
  }
  return stats;
}
try{
  for(const name of profiles){
    const touch=name==='touch';
    const {browser,page,errors}=await launch({url:null,touch,width:touch?414:1280,height:touch?896:720,dpr:touch?2.75:1});
    try{
      await page.goto('http://127.0.0.1:'+srv.httpServer.address().port+'/?q='+(touch?0:2)+'&freeze',{waitUntil:'domcontentloaded',timeout:120000});
      await page.waitForFunction(()=>window.app||document.querySelector('#curtain')?.innerText.includes('Unable'),null,{timeout:120000});
      const charts=await page.evaluate(inspect);
      await writeFile(resolve(dir,name+'.json'),JSON.stringify({charts,errors},null,2));
      const total=charts.reduce((s,v)=>s+v.coefficients,0);
      console.log(name,total,'coefficients',total/3/1048576,'MiB savings');
      assert.deepEqual(errors,[]);
      for(const row of charts)assert.equal(row.changed,0,row.path+' source and target differ');
    }finally{await browser.close()}
  }
}finally{await srv.close()}
