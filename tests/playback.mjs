// Exercise the shipped scheduler, input, audio, adaptive settings and loading.
// No frozen clock, redraw, changed shader, synthetic frame count or GPU stalls.
// The first walk uses keyboard or touch. Later stationary measurements begin
// at specified stops to permit direct revision comparisons without a tour.
import {launch} from './browser.mjs';
import {preview} from 'vite';
import {writeFile,mkdir} from 'node:fs/promises';
import {strict as assert} from 'node:assert';
import {resolve} from 'node:path';

const out=resolve(process.argv[2]||'../scratch/playback');
const opt=JSON.parse(process.argv[3]||'{}');
const {views={square:[[.086,.119,7.362],.1,-.083],waterfront:[[.46,-1.50,-138.023],-1.561,-.032],
  quay:[[-.14,.119,-128],0,-.221],hillside:[[-155.296,.08,32.915],-1.77,.057]},
  hold=3800,settle=1300,bed=2500,balcony=4300,density={}}=opt;
const profiles=(opt.devices||'desktop,touch').split(',');
let server,url=process.env.WORLD_URL;
function summarize(rows){
  if(rows.length<2)return null;
  const sorted=key=>rows.map(r=>r[key]).sort((a,b)=>a-b);
  const arr=sorted('ms'),pick=f=>arr[Math.floor(f*arr.length)],sum=arr.reduce((a,b)=>a+b,0);
  const {pose,start,elapsed}=rows[0],last=rows.at(-1);
  return {frames:rows.length,seconds:sum*.001,fps:1000*arr.length/sum,
    p50:pick(.5),p90:pick(.9),p95:pick(.95),p99:pick(.99),max:arr.at(-1),
    over25:arr.filter(t=>t>25).length,over50:arr.filter(t=>t>50.01).length,
    sizes:[...new Set(rows.map(r=>r.size))],from:pose,to:last.pose,
    simulation:last.elapsed-elapsed,wall:(last.start-start)*.001,
    programCount:sorted('programs').at(-1),textures:sorted('textures').at(-1)};
}

async function profile(name){
  const touch=name==='touch';
  const {width=touch?390:1920,height=touch?844:1080,dpr=touch?2:1}=density[name]||{};
  const {browser,page,requests,log,errors}=await launch({width,height,dpr,touch,url:null});
  try{
    await page.addInitScript(()=>{
      performance.setResourceTimingBufferSize(4096);
      window.lag=[];
      if(PerformanceObserver.supportedEntryTypes.includes('longtask')){
        const observer=new PerformanceObserver(list=>{
          for(const x of list.getEntries())lag.push([x.startTime,x.duration]);
        });
        observer.observe({type:'longtask',buffered:true});
      }
    });
    const target=new URL(url);
    if(opt.tier!==undefined)target.searchParams.set('q',opt.tier);
    if(opt.adaptive===false)target.searchParams.set('adaptive',0);
    await page.goto(target.toString(),{waitUntil:'domcontentloaded',timeout:120000});
    await page.waitForFunction(()=>!!window.app,{},{timeout:180000});
    const start=await page.evaluate(()=>{
      const {time:t,renderer:r,display:d,user:u,view:v}=app;
      const gl=r.getContext(),debug=gl.getExtension('WEBGL_debug_renderer_info');
      const stats=window.timeline=[];
      let previous;
      window.atStop='bed';
      const frame=stamp=>{
        if(!window.atStop)return;
        if(previous!==undefined){
          stats.push({phase:window.atStop,start:stamp,ms:stamp-previous,
            pose:u.p.toArray(),eye:app.camera.position.toArray(),elapsed:t.elapsed,hour:t.hour,
            slide:app.home.state.slide,programs:r.info.programs.length,textures:r.info.memory.textures,
            size:app.canvas.width+'x'+app.canvas.height});
        }
        previous=stamp;
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
      return {at:performance.now(),age:t.elapsed,mode:app.settings,initial:[app.canvas.width,app.canvas.height],
        gpu:debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),
        hash:app.indirect.hash,samples:v.target.samples,ratio:d.ratio,visibility:document.visibilityState,
        pose:u.p.toArray(),eye:app.camera.position.toArray(),context:gl.getError()};
    });
    assert.ok(!start.mode.freeze&&start.visibility==='visible'&&start.context===0);
    const segment=(name,ms=0,pose)=>page.evaluate(([name,ms,pose])=>{
      if(pose){
        if(Number.isFinite(pose.hour))app.time.choose(pose.hour,0);
        app.user.pose(...(pose.pose??pose));
      }
      window.atStop=name;
      if(ms)return new Promise(resolve=>setTimeout(resolve,ms));
    },[name,ms,pose]);
    await segment('bed',bed);
    const cdp=await page.context().newCDPSession(page);
    const move=(type,y)=>cdp.send('Input.dispatchTouchEvent',{type,
      touchPoints:type==='touchEnd'?[]:[{id:1,x:Math.round(width*.254),y:Math.round(height*.728)+y,force:1}]});
    await segment('walk');
    if(touch){await move('touchStart',0);await move('touchMove',-50)}
    else await page.keyboard.down('w');
    await page.waitForFunction(()=>app.user.p.z< -6.163,{},{timeout:45000,polling:60});
    if(touch)await move('touchEnd');else await page.keyboard.up('w');
    await segment('balcony',balcony);
    for(const [key,pose] of Object.entries(views)){
      await segment('arrival '+key,settle,pose);
      await segment(key,hold);
    }
    const end=await page.evaluate(()=>{
      window.atStop='';
      const r=performance.getEntriesByType('resource');
      return {rows:window.timeline,longTasks:window.lag,shifts:app.display.transitions,
        resources:r.length,body:r.reduce((s,x)=>s+x.encodedBodySize,0),
        received:r.reduce((s,x)=>s+x.transferSize,0),duration:performance.now(),
        errors:app.depot.failures,gl:app.renderer.getContext().getError(),sound:app.sound.status()};
    });
    const {rows,...details}=end;
    const byPhase=Object.groupBy(rows,s=>s.phase);
    const report=Object.fromEntries(Object.entries(byPhase).map(([key,a])=>[key,summarize(a)]));
    const file=resolve(out,name+'.json');
    await writeFile(file,JSON.stringify({config:{width,height,dpr,touch,bed,settle,hold,balcony},start,
      details,report,requests:requests.length,errors,log,rows},null,2));
    console.log(name,JSON.stringify({start,bytes:end.received,shifts:end.shifts,errors}));
    for(const [key,r] of Object.entries(report)){
      if(!r)continue;
      console.log(key,r.frames,r.fps.toFixed(2),'fps',r.p95.toFixed(1),'p95',r.max.toFixed(1),'worst',r.sizes);
    }
    assert.deepEqual(errors,[]);assert.equal(end.gl,0);assert.deepEqual(end.errors,[]);
    assert.ok(report.walk.frames>20);
    assert.ok(report.balcony.to[2]<-6.163&&report.balcony.to[2]>-6.18);
    assert.ok(byPhase.balcony.at(-1).slide>.99);
    assert.ok(rows.at(-1).hour>rows[0].hour);
    assert.ok(rows.every(r=>[...r.pose,...r.eye,r.elapsed,r.ms].every(Number.isFinite)));
  }finally{await browser.close()}
}

try{
  await mkdir(out,{recursive:true});
  if(!url){
    server=await preview({configFile:false,build:{outDir:resolve(process.env.DIST||'dist')},
      preview:{host:'127.0.0.1',port:0,open:false}});
    url='http://127.0.0.1:'+server.httpServer.address().port+'/';
  }
  for(const device of profiles)await profile(device);
}finally{await server?.close()}

