// Run a real passenger through both bores in the local application. The page
// clock advances only through app.step or an explicit reproducible seek.
import { launch } from '../../tests/browser.mjs';
import { mkdir,writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const phone=process.env.MOBILE==='1';
const width=Number(process.env.WIDTH||(phone?414:1440)),height=Number(process.env.HEIGHT||(phone?868:810));
const tier=Number(process.env.QUALITY??(phone?0:2));
const destination=process.argv[2]||'../private/tracks/live';
await mkdir(destination,{recursive:true});
const address=new URL(process.env.WORLD_URL||'http://127.0.0.1:5178/');
address.searchParams.set('freeze','');
address.searchParams.set('adaptive','0');
address.searchParams.set('q',String(tier));
const {browser,page,errors,requests}=await launch({width,height,touch:phone,url:address.href});
const report={phone,width,height,tier,errors,frames:[]};
try{
  const ready=await page.evaluate(()=>{
    const {user,time,renderer,actions}=app,gl=renderer.getContext();
    const hud=document.getElementById('hud');
    hud.hidden=false;hud.classList.add('active');hud.style.transition='none';
    Object.assign(time,{elapsed:12,hour:9.3,meter:true,snap:true});
    user.pose([26.34,10.1,-42.69],0,-.209);
    app.step(.02);
    const ext=gl.getExtension('WEBGL_debug_renderer_info');
    return {selected:actions.current?.id,gpu:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),
      mobile:app.settings.mobile,size:[gl.drawingBufferWidth,gl.drawingBufferHeight]};
  });
  report.ready=ready;
  console.log('Station',ready);
  assert.equal(ready.selected,'rim-tamarind-1-door-5');
  if(phone)await page.touchscreen.tap(width/2,height/2);
  else await page.keyboard.press('e');
  report.boarding=await page.evaluate(()=>{
    const {user,time,trip,settings}=app;
    const neutral={x:0,z:0,run:false};
    time.snap=false;settings.freeze=false;
    if(!trip.ride)throw Error('Unable to board the train');
    for(let i=0;i<60&&!trip.ride.stable;i++)app.step(.08,neutral);
    user.yaw=Math.PI;user.pitch=-.038;
    for(let i=0;i<20;i++)app.step(.0775,{...neutral,z:-1});
    for(let i=0;i<8;i++)app.step(.08,neutral);
    return {phase:trip.ride.phase,id:trip.ride.now.id,u:trip.ride.u,elapsed:time.elapsed};
  });
  console.log('Passenger',report.boarding);
  assert.equal(report.boarding.id,'R01');assert.equal(report.boarding.phase,'aboard');
  assert.ok(Math.abs(report.boarding.u-24.25)<.06);

  const frame=async(name,t,hour,quality,compare=false)=>{
    const {png,...state}=await page.evaluate(({t,hour,quality,compare})=>{
      const {settings,tracks,time,trip,renderer,portals}=app,gl=renderer.getContext();
      const peak=t=>{
        // The first service passes the reference point once per lap.
        for(let at=30;at<2100;at+=2){
          const s=app.railtime.train('R01',at);
          if(s.d>=t)return at;
        }
        throw Error('No call near '+t);
      };
      if(quality!==undefined)app.display.setTier(quality);
      settings.freeze=true;
      Object.assign(time,{elapsed:t>1000?peak(t):t,hour,snap:true});
      app.draw(0);app.draw(0);
      const stats={...tracks.stats,visible:tracks.stats.visible.slice()};
      const mask=portals.stats.mask,normal=app.camera.layers.mask;
      const png=renderer.domElement.toDataURL('image/png');
      let comparison;
      if(compare){
        const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
        const before=new Uint8Array(w*h*4),after=new Uint8Array(before.length);
        gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,before);
        const update=tracks.update;
        tracks.update=(...args)=>{
          const result=update(...args);tracks.stats.enclosed=false;return result;
        };
        try{
          app.draw(0);
          if(portals.stats.mask==='tunnel')throw Error('Expected exterior control frame');
          gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,after);
        }finally{tracks.update=update;}
        let changed=0,peak=0,sum=0;
        for(let i=0;i<before.length;i+=4){
          const r=Math.abs(before[i]-after[i]),g=Math.abs(before[i+1]-after[i+1]),b=Math.abs(before[i+2]-after[i+2]);
          const s=Math.max(r,g,b);
          sum+=r+g+b;
          if(s>1)changed++;
          peak=Math.max(peak,s);
        }
        comparison={pixels:w*h,changed,peak,mean:sum/(3*w*h)};
      }
      const pages=tracks.group.children.filter(g=>g.visible&&g.name.endsWith(' · 2'));
      const missing=pages.filter(p=>p.layers.mask!==tracks.group.layers.mask);
      const station=trip.ride.now;
      settings.freeze=false;time.snap=false;
      return {time:time.elapsed,quality:settings.tier,mask,normal,stats,comparison,missing:missing.length,
        station:station.station,d:station.d,active:pages.length,gl:gl.getError(),png};
    },{t,hour,quality,compare});
    report.frames.push({name,...state});
    console.log('Frame',name,state.d.toFixed(1),state.quality,state.mask,state.stats.inBore,state.comparison||'');
    await writeFile(destination+'/'+name+'.png',Buffer.from(png.split(',')[1],'base64'));
    assert.equal(state.gl,0);
    assert.equal(state.missing,0);
    assert.equal(state.normal,1);
    assert.ok(state.active>=1&&state.stats.queued===0);
    if(compare){
      assert.equal(state.mask,'tunnel');
      assert.ok(state.stats.enclosed&&state.stats.inBore===1);
      assert.ok(state.comparison.mean<.008&&state.comparison.changed<.002*state.comparison.pixels);
    }
  };

  await frame('observation',18,9.3);
  await frame('canal',52,9.3);
  await frame('mouth',116.8,9.3);
  report.transition=await page.evaluate(()=>{
    const {trip,time,tracks,portals,settings}=app;
    const neutral={x:0,z:0,run:false};
    settings.freeze=false;time.snap=false;
    for(let i=0;i<3;i++)trip.faster();
    const rate=trip.status().speed;
    let updates=0,hidden=0,steps=0,missed=0,maxDifference=0,last=0;
    while(time.elapsed<221&&updates<280){
      app.step(1/24,neutral);updates++;
      const s=tracks.stats;
      if(s.inBore>0&&s.inBore<1)steps++;
      maxDifference=Math.max(maxDifference,Math.abs(s.inBore-last));
      last=s.inBore;
      if(s.enclosed){
        if(portals.stats.mask!=='tunnel')throw Error('Tunnel does not own the camera mask');
        hidden++;
      }
      if(!tracks.group.children.some(m=>m.visible&&m.name.endsWith(' · 2')&&m.layers.mask===tracks.group.layers.mask))missed++;
    }
    trip.faster();
    return {rate,updates,hidden,steps,missed,maxDifference,elapsed:time.elapsed};
  });
  console.log('Fast ride',report.transition);
  assert.equal(report.transition.missed,0);
  assert.ok(report.transition.hidden>4&&report.transition.steps>1);
  await frame('orchard',146,9.3,tier,true);
  await frame('ridge',11254,9.3,0,true);
  await frame('late',146,22,phone?0:3,true);
  await frame('crown',12600,6.25,tier,true);
  await frame('return',144,9.3,tier,true);
  await frame('exit',184,9.3);
  if(Number(process.env.BENCH)){
    const frames=Number(process.env.BENCH);
    report.timing=await page.evaluate(async n=>{
      const {renderer,settings,time,tracks}=app;
      const gl=renderer.getContext(),ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');
      const tick=()=>new Promise(r=>requestAnimationFrame(r));
      const summarize=a=>{
        if(!a.length)return null;
        a.sort((x,y)=>x-y);
        return {n:a.length,mean:a.reduce((x,y)=>x+y,0)/a.length,p50:a[Math.floor(a.length*.5)],p95:a[Math.floor(a.length*.95)],max:a.at(-1)};
      };
      const out=[];
      for(const [view,start] of [['canal',52],['orchard',146]]){
        settings.freeze=true;time.elapsed=start;time.snap=true;app.draw(0);
        settings.freeze=false;time.snap=false;
        const cpu=[],gpu=[],calls=[],triangles=[],build=[],deltas=[],pending=[];
        const longTasks=[],holds=[];
        const observer=typeof PerformanceObserver==='function'&&PerformanceObserver.supportedEntryTypes.includes('longtask')?
          new PerformanceObserver(group=>{
            for(const t of group.getEntries())longTasks.push({time:t.startTime,ms:t.duration,name:t.name});
          }):null;
        observer?.observe({type:'longtask'});
        const collect=()=>{
          if(!ext)return;
          const invalid=gl.getParameter(ext.GPU_DISJOINT_EXT);
          while(pending.length&&gl.getQueryParameter(pending[0],gl.QUERY_RESULT_AVAILABLE)){
            const q=pending.shift();
            if(!invalid)gpu.push(gl.getQueryParameter(q,gl.QUERY_RESULT)*1e-6);
            gl.deleteQuery(q);
          }
        };
        let last=0,submitted=0;
        for(let j=-18;j<n;j++){
          const t=await tick();
          const woke=performance.now();
          if(j>=0&&t-last>28){
            holds.push({j,t,ms:t-last,wait:woke-submitted,lastCpu:cpu.at(-1),lastBuild:tracks.stats.lastBuildMs,
              backlog:tracks.stats.queued,ready:document.visibilityState});
          }
          const q=ext&&j>=0?gl.createQuery():null;
          if(q)gl.beginQuery(ext.TIME_ELAPSED_EXT,q);
          const now=performance.now();
          app.step(1/60,{x:0,z:0,run:false});
          if(j>=0){
            cpu.push(performance.now()-now);deltas.push(t-last);
            calls.push(renderer.info.render.calls);triangles.push(renderer.info.render.triangles);
            if(tracks.stats.lastBuildMs)build.push(tracks.stats.lastBuildMs);
          }
          if(q){gl.endQuery(ext.TIME_ELAPSED_EXT);pending.push(q);gl.flush();}
          collect();last=t;submitted=performance.now();
        }
        for(let n=0;n<20&&pending.length;n++){await tick();collect();}
        if(gl.getError())throw Error('WebGL error during '+view);
        observer?.disconnect();
        out.push({view,fps:1000/summarize(deltas).mean,cpu:summarize(cpu),gpu:summarize(gpu),build:summarize(build),holds,longTasks,
          calls:summarize(calls),triangles:summarize(triangles),pacing:summarize(deltas)});
      }
      return out;
    },frames);
    console.log('Live timing',JSON.stringify(report.timing));
  }
  report.requests=requests.length;
  assert.deepEqual(errors,[]);
}finally{
  await writeFile(destination+'/report.json',JSON.stringify(report,null,2));
  await browser.close();
}
