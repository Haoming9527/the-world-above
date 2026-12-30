// Boot the real app with a coarse pointer and the minimum WebGL2 sampler
// limits. Use touch events to stand, walk onto the loggia, then look around.
import {launch} from './browser.mjs';
import {preview} from 'vite';
import {gzipSync} from 'node:zlib';
import {resolve} from 'node:path';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const mode=process.argv[2]||'off';
const output=resolve(process.argv[3]||'../private/checks/portable/'+mode);
assert(['off','native','retry','reference'].includes(mode));
const server=process.env.DIST?await preview({configFile:false,build:{outDir:resolve(process.env.DIST)},preview:{host:'127.0.0.1',open:false,port:0}}):null;
const url=server?'http://127.0.0.1:'+server.httpServer.address().port+'/':process.env.WORLD_URL||'http://127.0.0.1:5178/';
const {page,browser,errors,requests}=await launch({url:null,width:390,height:844,touch:true,dpr:2});
try{
  await mkdir(output,{recursive:true});
  await page.addInitScript(mode=>{
    performance.setResourceTimingBufferSize(2000);
    const proto=WebGL2RenderingContext.prototype;
    const original=proto.getParameter,ext=proto.getExtension;
    proto.getParameter=function(k){
      const value=original.call(this,k);
      if(k===this.MAX_TEXTURE_IMAGE_UNITS||k===this.MAX_VERTEX_TEXTURE_IMAGE_UNITS)return Math.min(value,16);
      if(k===this.MAX_COMBINED_TEXTURE_IMAGE_UNITS)return Math.min(value,32);
      return value;
    };
    if(mode==='off')proto.getExtension=function(k){
      if(k==='WEBGL_compressed_texture_astc')return null;
      return ext.call(this,k);
    };
  },mode);
  // Keep the transport stream valid so Chrome consumes every byte. Each
  // decompressed texture packet deliberately has an invalid header.
  if(mode==='retry')await page.route('**/blocks/**/*.bin',r=>r.fulfill({status:200,contentType:'application/octet-stream',body:gzipSync(Buffer.alloc(16))}));
  await page.goto(url+'?q=0',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.app||document.querySelector('.problem'),null,{timeout:120000});
  const snap=()=>page.evaluate(()=>{
    const {renderer,user,home,settings,depot,camera,quay,sun}=window.app;
    const gl=renderer.getContext(),expected=sun.key.position.clone().sub(sun.key.target.position).normalize();
    const angleError=quay.light.u.uLocalKey.value.angleTo(expected);
    return {position:user.p.toArray(),eye:camera.position.toArray(),yaw:user.yaw,pitch:user.pitch,
      mobile:settings.mobile,stream:settings.stream,compact:depot.compact,maxUnits:depot.maxTextures,slide:home.state.slide,
      angularError:angleError,links:renderer.info.programs.length,gl:gl.getError(),visible:!gl.isContextLost(),
      astc:!!gl.getExtension('WEBGL_compressed_texture_astc')};
  });
  const bed=await snap();
  assert(bed.mobile&&bed.compact&&bed.maxUnits===16);
  const client=await page.context().newCDPSession(page);
  const touch=(type,x,y)=>client.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y,id:1,force:1}]});
  await touch('touchStart',96,618);
  await touch('touchMove',96,533);
  await page.waitForFunction(()=>app.user.p.z<=-6.09,null,{timeout:25000});
  await touch('touchEnd');
  await page.waitForFunction(()=>app.home.state.slide>.99);
  const rail=await snap();
  assert(rail.position[2]<-6&&rail.position[1]>53.99&&rail.eye[1]>55.46&&rail.slide>.99);
  await page.screenshot({path:output+'/balcony.png'});
  await touch('touchStart',332,342);await touch('touchMove',239,298);await touch('touchEnd');
  await page.waitForFunction(yaw=>Math.abs(app.user.yaw-yaw)>.18,rail.yaw,{timeout:6000});
  await page.setViewportSize({width:844,height:390});
  await page.waitForFunction(()=>app.canvas.width>app.canvas.height,null,{timeout:6000});
  const turn=await snap();
  await page.screenshot({path:output+'/turn.png'});
  const audit=await page.evaluate(()=>{
    const {renderer}=app,gl=renderer.getContext();
    const types=new Set([gl.SAMPLER_2D,gl.SAMPLER_3D,gl.SAMPLER_CUBE,gl.SAMPLER_2D_ARRAY,
      gl.SAMPLER_2D_SHADOW,gl.SAMPLER_CUBE_SHADOW,gl.SAMPLER_2D_ARRAY_SHADOW,gl.INT_SAMPLER_2D,gl.UNSIGNED_INT_SAMPLER_2D]);
    const programs=renderer.info.programs.map(({program,name})=>{
      const n=gl.getProgramParameter(program,gl.ACTIVE_UNIFORMS),uniforms=[];
      let hasSun=false;
      for(let i=0;i<n;i++){
        const u=gl.getActiveUniform(program,i);
        if(types.has(u.type))uniforms.push([u.name.replace(/\[0\]$/,''),u.size]);
        if(u.name==='uLocalKey')hasSun=true;
      }
      const shaders=gl.getAttachedShaders(program).map(s=>{
        const code=gl.getShaderSource(s);
        const count=uniforms.reduce((n,[k,size])=>n+(code.includes(k)?size:0),0);
        let fingerprint=2166136261;
        for(let i=0;i<code.length;i++)fingerprint=Math.imul(fingerprint^code.charCodeAt(i),16777619);
        return {fingerprint,count};
      });
      const units=uniforms.reduce((n,v)=>n+v[1],0);
      return {name,units,stages:shaders,sun:hasSun,linked:!!gl.getProgramParameter(program,gl.LINK_STATUS)};
    });
    const responseBytes=performance.getEntriesByType('resource').reduce((n,e)=>n+e.encodedBodySize,0);
    return {programs,responseBytes,gl:gl.getError(),envelope:gl.getParameter(gl.MAX_COMBINED_TEXTURE_IMAGE_UNITS)};
  });
  const packets=requests.filter(k=>k.includes('/blocks/')&&k.endsWith('.bin')).map(k=>new URL(k).pathname);
  const report={mode,bed,rail,turn,audit,packets,errors};
  await writeFile(output+'/boot.json',JSON.stringify(report,null,2));
  const stages=audit.programs.flatMap(p=>p.stages.map(s=>s.count));
  const max=Math.max(...stages),sun=audit.programs.filter(p=>p.sun).length;
  console.log({mode,rail:rail.position,turn:turn.yaw,packets:packets.length,links:[bed.links,rail.links,turn.links],max,sun,gl:audit.gl});
  for(const step of [bed,rail,turn])assert(step.gl===0&&step.visible&&step.angularError<1e-6);
  assert(audit.gl===0&&audit.envelope===32&&max<=16&&sun>0);
  assert(audit.programs.every(p=>p.units<=32&&p.linked));
  // A streamed boot should leave offscreen programs unlinked. Bound the
  // work deferred until the balcony and catch a return to all 359 links.
  if(bed.stream){
    assert(bed.links<=240&&turn.links<=bed.links+24);
  }else assert.equal(turn.links,bed.links);
  assert.equal(packets.length,mode==='reference'||mode==='off'||!bed.astc?0:11);
  if(mode==='retry')for(const packet of packets){
    const path=packet.replace('/blocks/','/').replace(/\.bin$/,packet.includes('/compact/')?'.jpg':'.webp');
    assert(requests.some(url=>new URL(url).pathname===path),'Missing retry '+path);
  }
  if(process.env.REFERENCE){
    const reference=JSON.parse(await readFile(resolve(process.env.REFERENCE),'utf8'));
    const hashes=r=>r.audit.programs.map(p=>p.stages.map(s=>s.fingerprint).join('/')).sort();
    assert.deepEqual(hashes(report),hashes(reference));
  }
  assert.deepEqual(errors,[]);
}finally{
  await browser.close();await server?.close();
}
