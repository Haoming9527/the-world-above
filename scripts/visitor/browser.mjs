// Local Chrome verification of the running WebGL2 asset. This deliberately
// excludes the rest of the world from the GPU times. No server is required.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {chromium} from 'playwright-core';

const root=fileURLToPath(new URL('../../',import.meta.url));
const compact=process.argv.includes('--compact');
const browser=await chromium.launch({
  executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',
  args:['--enable-gpu','--ignore-gpu-blocklist',...(process.platform==='linux'?['--use-angle=gl']:[])]
});
try{
  const page=await browser.newPage({viewport:{width:1200,height:900}});
  const errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())});
  await page.route('**/*',async route=>{
    const {origin,pathname}=new URL(route.request().url());
    if(origin!=='https://sparrow.test')return route.abort();
    if(pathname==='/')return route.fulfill({
      contentType:'text/html',body:`<!doctype html><script type="importmap">
      {"imports":{"three":"/node_modules/three/build/three.module.js",
      "three/addons/":"/node_modules/three/examples/jsm/"}}</script>`
    });
    const image=pathname.startsWith('/visitor/');
    if(!image&&!/^\/(src|node_modules\/three)\//.test(pathname))return route.abort();
    return route.fulfill({body:await readFile(path.join(root,image?'public':'',pathname)),
      contentType:pathname.endsWith('.bin')?'application/octet-stream':image?'image/webp':'text/javascript'});
  });
  await page.goto('https://sparrow.test/');
  const result=await page.evaluate(async compact=>{
    const T=await import('three');
    const {lightRig}=await import('/src/base/day.js');
    const {solar}=await import('/src/light/solar.js');
    const {softenShadows}=await import('/src/light/penumbra.js');
    const {createVisitor}=await import('/src/visitor/index.js');
    const W=1200,H=900;
    const gl=document.createElement('canvas').getContext('webgl2',{antialias:true,preserveDrawingBuffer:true});
    const renderer=new T.WebGLRenderer({canvas:gl.canvas,context:gl,
      reversedDepthBuffer:!!gl.getExtension('EXT_clip_control')});
    renderer.setSize(W,H);
    renderer.toneMapping=T.AgXToneMapping;renderer.toneMappingExposure=1.34;
    const debug=gl.getExtension('WEBGL_debug_renderer_info');
    const metrics={compact,renderer:debug&&gl.getParameter(debug.UNMASKED_RENDERER_WEBGL)};
    const manager=new T.LoadingManager(),loader=new T.TextureLoader(manager);
    const ready=new Promise((resolve,reject)=>{manager.onLoad=resolve;manager.onError=reject});
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(38,W/H,.038,26000);
    const rig=lightRig(),lights=solar(scene,renderer,rig,compact?0:2);
    softenShadows(compact?0:2);
    const start=performance.now();
    const bird=await createVisitor({loader,compact},rig);
    metrics.buildMs=performance.now()-start;
    metrics.decodedGeometry=bird.mesh.geometry.userData.bones;
    const {body,mesh,update}=bird;
    const travel=mesh.parent;
    scene.add(body);
    body.position.set(-.6,55.094,-6.465);
    await ready;
    const membrane=mesh.material.find(m=>m.name==='Nictitating membrane');
    const target=new T.Vector3(),from=new T.Vector3();
    function aim(y,fov,x,high,z,turn=true){
      target.copy(body.position).add(travel.position);
      target.y+=y;
      from.set(x,high-y,z);
      if(turn)from.applyQuaternion(travel.quaternion);
      camera.position.copy(target).add(from);
      camera.fov=fov;
      camera.lookAt(target);
      camera.updateProjectionMatrix();
      lights.update(camera.position);
    }
    function frame(){
      renderer.render(scene,camera);
      const data=new Uint8Array(W*H*4);
      gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,data);
      return data;
    }
    function change(a,b){
      let n=0,sum=0;
      for(let i=0;i<a.length;i+=4){
        const d=Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]);
        if(d>18)n++;
        sum+=d;
      }
      return {pixels:n,mean:sum/(W*H*3)};
    }
    function width(frame){
      let lo=W,hi=0;
      for(let i=0;i<frame.length;i+=4)if(frame[i]+frame[i+1]+frame[i+2]>21){
        lo=Math.min(lo,i/4%W);hi=Math.max(hi,i/4%W);
      }
      return hi-lo;
    }
    rig.set(8.32);update(0,0,null);
    aim(.045,39,.12,.32,.56,false);
    await renderer.compileAsync(scene,camera);
    // Compare the exact same head and illuminant with and without the
    // membrane. Then keep the head and camera still and move the sun.
    update(.852,.016,null);
    aim(.064,18,.158,.089,-.088);
    const closed=frame();
    metrics.membraneActive=membrane.visible;
    membrane.visible=false;
    const clear=frame();
    metrics.blink=change(closed,clear);
    rig.set(17.1);lights.update(camera.position);
    metrics.light=change(clear,frame());
    rig.set(9.1);
    update(1.202,.016,null);
    aim(.042,44,.001,.293,.027);
    metrics.foldedPx=width(frame());
    update(1.32,.016,null,{forceAway:true});
    metrics.launchSound=update(1.32+.176+.131,.016,null);
    aim(.042,44,.001,.293,.027);
    metrics.extendedPx=width(frame());
    update(4,.016,null);
    metrics.away=!body.visible;
    update(150,.016,null);
    metrics.approachSound=update(152,.016,null);
    update(152.51,.016,null);
    aim(.045,39,.12,.32,.56,false);
    frame();
    metrics.drawCalls=renderer.info.render.calls;
    // Batched timing avoids the 0.1 ms quantization of the browser timer.
    const cpu=[];
    let t=153;
    for(let j=-5;j<52;j++){
      const mark=performance.now();
      for(let i=0;i<30;i++){t+=1/60;update(t,1/60,null)}
      if(j>=0)cpu.push((performance.now()-mark)/30);
    }
    cpu.sort((a,b)=>a-b);
    metrics.controllerMs={median:cpu[26],p90:cpu[46]};
    const timer=gl.getExtension('EXT_disjoint_timer_query_webgl2');
    if(timer){
      const queries=[],times=[];
      for(let i=-10;i<64;i++){
        t+=1/60;update(t,1/60,null);
        const q=gl.createQuery();
        gl.beginQuery(timer.TIME_ELAPSED_EXT,q);
        renderer.render(scene,camera);
        gl.endQuery(timer.TIME_ELAPSED_EXT);
        if(i>=0)queries.push(q);else gl.deleteQuery(q);
      }
      gl.flush();
      const start=performance.now();
      while(queries.length){
        await new Promise(r=>setTimeout(r,10));
        if(gl.getParameter(timer.GPU_DISJOINT_EXT)||performance.now()-start>10000)
          throw Error('GPU timer invalid, repeat this test');
        while(queries.length&&gl.getQueryParameter(queries[0],gl.QUERY_RESULT_AVAILABLE)){
          const q=queries.shift();
          times.push(gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6);gl.deleteQuery(q);
        }
      }
      times.sort((a,b)=>a-b);
      metrics.isolatedGPUms={samples:times.length,median:times[32],p90:times[57]};
    }
    return metrics;
  },compact);
  console.log(result);
  assert.deepEqual(errors,[]);
  assert(result.decodedGeometry>150,'Check mesh decoding');
  assert(result.membraneActive&&result.blink.pixels>300,'Eye membrane not visible');
  assert(result.light.mean>2,'Feathers need to respond to light');
  assert(result.foldedPx>50&&result.extendedPx>result.foldedPx*2.4,'Wing extension');
  assert(result.launchSound==='fly'&&result.approachSound==='fly'&&result.away,'Flight state');
}finally{await browser.close()}
