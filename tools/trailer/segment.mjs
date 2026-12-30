// Render the production Three.js canvas with a fixed clock, hiding only the HTML controls.
// Run from the project root after npm run build. The edit is end-exclusive at 660 frames.
import {launch} from '../../tests/browser.mjs';
import {preview} from 'vite';
import {resolve} from 'node:path';
import {mkdir,writeFile,rename,readFile,access} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';

const root=resolve(process.env.OUT||'../private/trailer');
const name=process.argv[2]?.startsWith('--')||!process.argv[2]?'opening':process.argv[2];
assert.match(name,/^[a-z]+$/);
const source=await readFile(new URL('./segments/'+name+'.mjs',import.meta.url));
const shots=name==='opening'?resolve(root,'wide'):resolve(root,'extended',name);
const out=process.argv.includes('--check')?resolve(root,'check',name):shots;
const dist=resolve(process.env.DIST||await access(resolve(root,'dist/index.html')).then(()=>resolve(root,'dist'),()=> 'dist'));
await mkdir(out,{recursive:true});
const width=3840,height=2160,fps=30,samples=3;
const stamps=process.argv.includes('--check')?(process.env.STAMPS?process.env.STAMPS.split(',').map(Number):name==='opening'?[20,198,586]:true):null;
const start=Number(process.env.START||0),end=Number(process.env.END||660);
const upload='/frame-'+randomUUID();
const writeFrames={
  name:'save-camera-frames',configurePreviewServer(server){
    server.middlewares.use(upload,async(req,res)=>{
      if(req.url==='/camera.mjs'&&req.method==='GET'){
        res.setHeader('Content-Type','text/javascript');res.end(source);return;
      }
      const match=req.url.match(/^\/(\d{4})$/);
      if(!match||req.method!=='POST'||req.headers['content-length']>38*1024*1024){res.statusCode=400;res.end();return}
      const chunks=[];for await(const c of req)chunks.push(c);
      const bytes=Buffer.concat(chunks);
      assert.equal(bytes.subarray(1,4).toString(),'PNG');
      assert.deepEqual([bytes.readUInt32BE(16),bytes.readUInt32BE(20)],[width,height]);
      const file=resolve(out,match[1]+'.png');
      await writeFile(file+'.tmp',bytes);
      await rename(file+'.tmp',file);
      res.end('ok');
    });
  }
};
const server=await preview({configFile:false,plugins:[writeFrames],build:{outDir:dist},preview:{host:'127.0.0.1',port:0,open:false}});
const url='http://127.0.0.1:'+server.httpServer.address().port+'/?freeze&q=3&adaptive=0&full=1';
let session;
try{
  session=await launch({width,height,url,unlimited:true,debug:true,wait:false});
  const {page,errors}=session;
  await page.waitForFunction(()=>!!window.app,null,{timeout:210000});
  // Keep cuts independent. The first 300 frames form one move from bed to balcony.
  const sessionCDP=await page.context().newCDPSession(page);
  // Free finished captures before Chrome exhausts the in-memory headless blob quota.
  await page.exposeFunction('purgeCompleted',()=>sessionCDP.send('HeapProfiler.collectGarbage'));
  const report=await page.evaluate(async({fps,samples,upload,start,end,stamps,width,height})=>{
    const {user,world,time,canvas,camera,renderer,draw,settings,display}=window.app;
    settings.freeze=false;settings.adaptive=false;settings.reduce=false;display.resize();
    if(canvas.width!==width||canvas.height!==height)throw Error('Unexpected canvas size');
    time.rate=0;time.meter=true;
    const gl=renderer.getContext(),debug=gl.getExtension('WEBGL_debug_renderer_info');
    const gpu=debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
    const frame=document.createElement('canvas');
    frame.width=width;frame.height=height;
    const ctx=frame.getContext('2d',{alpha:false});
    const queue=[],poses=[];
    async function save(n){
      const data=await new Promise(r=>frame.toBlob(r,'image/png'));
      const path=upload+'/'+String(n).padStart(4,'0');
      const response=await fetch(path,{method:'POST',headers:{'Content-Type':'image/png'},body:await data.arrayBuffer()});
      if(!response.ok||(await response.text())!=='ok')throw Error('Capture failed on frame '+n);
    }
    const ease=(a,b,x)=>{
      let v=Math.max(0,Math.min(1,(x-a)/(b-a)));return v*v*(3-2*v);
    };
    // [s,h,z,yaw,pitch,eye,vertical FOV]. Height is measured from the rotating rim.
    const {cuts:makeCuts}=await import(upload+'/camera.mjs');
    const cuts=makeCuts(window.app,ease);
    const selected=stamps===true?cuts.map(c=>Math.floor((c.first+c.last)/2)):stamps;
    const timings=[];
    for(const cut of cuts){
      const {first,last,pose,hour,elapsed}=cut;
      const list=selected?selected.filter(n=>n>=first&&n<=last):Array.from({length:last-first+1},(_,i)=>first+i).filter(n=>n>=start&&n<end);
      if(!list.length)continue;
      await cut.prepare?.(window.app);
      let lastTime;
      const expose=t=>{
        const dt=lastTime===undefined?0:t-lastTime;lastTime=t;
        time.elapsed=(elapsed??1.625)+t;
        time.choose(cut.when?cut.when(t):typeof hour==='function'?hour(t):(hour??6.3)+t/3600,0);
        const [s,h,z,yaw,pitch,eye=1.62,fov=58]=pose(t,dt);

        user.pose([s,h,z],yaw,pitch,eye);
        camera.fov=fov;camera.updateProjectionMatrix();
        world.update(dt);draw(dt);
      };
      const since=performance.now();
      for(const n of list){
        const t=(n-first+.5)/fps;
        if(lastTime===undefined||t-lastTime>.07){
          lastTime=undefined;time.snap=true;
          for(let i=12;i>0;i--){expose(t-i/60);time.snap=false}
        }
        // 180 degree shutter. Draw independent scene times to the same frame.
        for(let j=0;j<samples;j++){
          expose(t+((j+.5)/samples-.5)*.5/fps);
          ctx.globalAlpha=1/(j+1);ctx.drawImage(canvas,0,0);
        }
        const error=gl.getError();if(error||gl.isContextLost())throw Error('GL error '+error+' at '+n);
        poses.push([n,...camera.position.toArray(),user.yaw,user.pitch,camera.fov,time.hour,time.elapsed]);
        queue.push(save(n));if(queue.length>=3)await queue.shift();
        if(n%30===29){await Promise.all(queue.splice(0));await window.purgeCompleted()}
        if(n%30===0)console.info('Frame',n,'elapsed',((performance.now()-since)*.001).toFixed(2));
      }
      await cut.finish?.(window.app);
      await Promise.all(queue.splice(0));timings.push([first,list.length,performance.now()-since]);
    }
    return {gpu,fps,samples,width,height,timings,poses};
  },{fps,samples,upload,start,end,stamps,width,height});
  assert.deepEqual(errors,[]);
  console.log(report.gpu,report.timings);
  await writeFile(resolve(out,stamps?'keyframes.json':'camera-'+start+'.json'),JSON.stringify(report,null,2));
}finally{await session?.browser.close();await server.close()}
