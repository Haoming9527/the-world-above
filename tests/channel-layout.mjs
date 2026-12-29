// Verify each channel sampled from the narrower material atlases. Set
// REFERENCE_DIST to compare an unmodified build and FALLBACK=1 to exclude
// optional clip control, shader completion, timer, compression and AF.
import {launch} from './browser.mjs';
import {preview} from 'vite';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
const dir=resolve(process.argv[2]||'../private/checks/channels');
await mkdir(dir,{recursive:true});
const profiles={};
if(process.env.REFERENCE_DIST)profiles.control=resolve(process.env.REFERENCE_DIST);
profiles.test=resolve(process.env.DIST||'dist');
const fallback=process.env.FALLBACK==='1';
const width=414,height=896;
function setup(fallback){
 const proto=WebGL2RenderingContext.prototype;
 const extension=proto.getExtension;
 if(fallback)proto.getExtension=function(name){
   if(/EXT_clip_control|KHR_parallel_shader_compile|EXT_disjoint_timer_query|compressed_texture|anisotropic/.test(name))return null;
   return extension.call(this,name);
 };
 const original=proto.texSubImage2D;
 window.__maskRefs=new Map();
 const match=/^\/(?:flotilla\/letters|scope\/(?:peel-r|cut-r|marks-i)|linen\/slubs|radio\/contact|breakfast\/(?:compact\/)?roughness|bath\/(?:hone-r|residue)|lido\/faience-r|(?:fieldmats|surfaces|understory)\/(?:compact\/)?[^/]+-r)\.webp$/;
 proto.texSubImage2D=function(target,level){
  const src=arguments[arguments.length-1];
  const result=original.apply(this,arguments);
  if(target!==this.TEXTURE_2D||level!==0||!src?.currentSrc)return result;
  const key=new URL(src.currentSrc).pathname;
  if(!match.test(key))return result;
  const chans=/letters|slubs|contact/.test(key)?1:2;
  window.__maskRefs.set(key,{key,ref:this.getParameter(this.TEXTURE_BINDING_2D),w:src.width,h:src.height,chans});
  return result;
 };
}
async function check({variant}){
 const {renderer,user,time,draw}=window.app;
 time.freeze=true;time.meter=true;
 const gl=renderer.getContext();
 if(!window.app.settings.compact||!window.app.settings.mobile)throw Error('Expected touch and compact profile');
 const frame=()=>new Promise(requestAnimationFrame),checks=[];
 for(let [name,...pose] of [['wake'],['scope',[2.25,54,-5],-.1,-.31],['street',[.23,.119,-15],0,.1],['river',[-.14,.119,-128],0,-.2],['bridge',[82.45,.119,-347],3.12,-.11],['home',[.4,54,.15],2.84,-.1]]){
   if(pose.length)user.pose(...pose);
   for(let i=0;i<5;i++){await frame();draw(1/60)}
   if(gl.getError()||gl.isContextLost())throw Error('Draw failed at '+name);
   const raw=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4);
   gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,raw);
   let h=2166136261,sum=0;
   for(let i=0;i<raw.length;i+=4){const v=raw[i]+256*raw[i+1]+65536*raw[i+2];h=Math.imul(h^v,16777619);sum+=!!v}
   checks.push({name,hash:h,active:sum/(raw.length/4)});
 }
 const fb=gl.createFramebuffer(),prev=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING);
 const handle=gl.getParameter(gl.TEXTURE_BINDING_2D);
 const output=[];
 let bytes=0;
 try{
   gl.bindFramebuffer(gl.READ_FRAMEBUFFER,fb);
   for(let {key,ref,w,h,chans} of window.__maskRefs.values()){
     gl.bindTexture(gl.TEXTURE_2D,ref);
     const sizes=[];
     for(let level=0;;level++){
       gl.framebufferTexture2D(gl.READ_FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,ref,level);
       const status=gl.checkFramebufferStatus(gl.READ_FRAMEBUFFER);
       if(status!==gl.FRAMEBUFFER_COMPLETE)throw Error(key+' mip '+level+' status '+status);
       const raw=new Uint8Array(4*w*h);
       gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,raw);
       if(gl.getError())throw Error('Mip read failed '+key+' '+level);
       let digest=2166136261;
       for(let i=0;i<raw.length;i+=4){
         if(variant&&(raw[i+2]!==0||raw[i+3]!==255||chans===1&&raw[i+1]!==0))throw Error('Unexpected expanded channels in '+key);
         const value=raw[i]+(chans===1?0:256*raw[i+1]);
         digest=Math.imul(digest^value,16777619);
       }
       sizes.push({w,h,digest});
       bytes+=w*h*(4-chans);
       if(w===1&&h===1)break;
       w=Math.max(1,w>>1);h=Math.max(1,h>>1);
     }
     output.push({key,chans,sizes});
   }
 }finally{
   gl.bindFramebuffer(gl.READ_FRAMEBUFFER,prev);
   gl.deleteFramebuffer(fb);
   gl.bindTexture(gl.TEXTURE_2D,handle);
 }
 output.sort((a,b)=>a.key.localeCompare(b.key));
 return {output,checks,bytes};
}
let baseline;
for(const [variant,folder] of Object.entries(profiles)){
 const srv=await preview({configFile:false,build:{outDir:folder},preview:{port:0,host:'127.0.0.1',open:false}});
 const {browser,page,errors}=await launch({width,height,dpr:2.75,touch:true,url:null});
 try{
   await page.addInitScript(setup,fallback);
   await page.goto('http://127.0.0.1:'+srv.httpServer.address().port+'/?q=0&freeze',{waitUntil:'domcontentloaded',timeout:90000});
   await page.waitForFunction(()=>window.app,null,{timeout:90000});
   const r=await page.evaluate(check,{variant:variant==='test'});
   await writeFile(resolve(dir,(fallback?'fallback-':'')+variant+'.json'),JSON.stringify(r));
   console.log(variant,errors.length,'errors',r.output.length,'maps',r.output.reduce((s,t)=>s+t.sizes.length,0),'mips',r.bytes/1048576,'MiB represented by unused channels',r.checks);
   assert.deepEqual(errors,[]);assert.ok(r.output.length>=16);
   for(const item of r.checks)assert.ok(item.active>.4);
   if(!baseline)baseline=r;
   else{
     assert.deepEqual(r.output,baseline.output);
     assert.deepEqual(r.checks,baseline.checks);
   }
 }finally{await browser.close();await srv.close()}
}
