import {chromium} from 'playwright-core';
for (const args of [[],['--enable-gpu','--ignore-gpu-blocklist','--use-angle=gl'],['--enable-features=Vulkan','--enable-gpu','--ignore-gpu-blocklist','--use-angle=vulkan','--disable-vulkan-surface']]){
 const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true,args});
 try {
 const p=await b.newPage();
 console.log(args,await p.evaluate(()=>{
 const gl=document.createElement('canvas').getContext('webgl2');if(!gl)return 'not enabled';
 const d=gl.getExtension('WEBGL_debug_renderer_info');const a=Object.fromEntries(['MAX_TEXTURE_SIZE','MAX_DRAW_BUFFERS','MAX_SAMPLES','MAX_ARRAY_TEXTURE_LAYERS','MAX_VARYING_VECTORS','MAX_TEXTURE_IMAGE_UNITS'].map(k=>[k,gl.getParameter(gl[k])]));
 return {...a,renderer: gl.getParameter(d.UNMASKED_RENDERER_WEBGL),ext: gl.getSupportedExtensions()}
 }));
 } finally {await b.close()}
}
