// A short, moving performance run in the same browser as the captures.
// Timers measure the geometry pass separately, then the complete test scene.
const tick=()=>new Promise(resolve=>requestAnimationFrame(resolve));
function summary(arr){
  if(!arr.length)return null;
  arr.sort((a,b)=>a-b);
  const percentile=p=>arr[Math.min(arr.length-1,Math.floor(p*arr.length))];
  return {n:arr.length,mean:arr.reduce((a,b)=>a+b,0)/arr.length,p50:percentile(.5),p95:percentile(.95),max:arr.at(-1)};
}
export async function benchmark(api,{frames=40,profile='both',narrow=false}={}){
  const {tracks,app,net,view,track,cab,fleet}=api;
  const {camera,renderer}=app,gl=renderer.getContext();
  const exterior=app.scene.children.filter(o=>o!==tracks.group&&o!==fleet?.group&&!o.isLight);
  const saved=[];
  const ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');
  const samples=gl.getParameter(gl.MAX_SAMPLES),read=new Uint8Array(4);
  const result={width:gl.drawingBufferWidth,height:gl.drawingBufferHeight,samples:Math.min(view.target.samples,samples),timer:!!ext,cases:[]};
  const flush=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,read);
  const nearby=tracks.stats;
  const runs=narrow?[['bridge',52]]:[['bridge',52],['bore',146]];
  const modes=profile==='both'?['track','all']:[profile];
  for(const [name,start] of runs){
    // Clear stale CPU work before the timed loop.
    api.render(name==='bridge'?'cab':'below',{hour:9.3});
    app.settings.freeze=false;
    for(const mode of modes){
      const scene=mode==='all';
      const gpu=[],clock=[],cpu=[],build=[],draw=[],calls=[],tri=[],pending=[];
      const submit=()=>{
        if(scene) {
          if(nearby.enclosed){
            for(const o of exterior)if(o.visible){o.visible=false;saved.push(o);}
          }
          view.render(1/60,true,false,nearby.enclosed);
          for(const o of saved)o.visible=true;
          saved.length=0;
        }else {
          renderer.info.reset();
          const shadow=renderer.shadowMap;
          const old=shadow.autoUpdate;
          shadow.autoUpdate=false;
          renderer.setRenderTarget(view.target);
          renderer.render(tracks.group,camera);
          renderer.setRenderTarget(null);
          shadow.autoUpdate=old;
        }
      };
      function collect(){
        if(!ext||pending.length===0)return;
        const invalid=gl.getParameter(ext.GPU_DISJOINT_EXT);
        while(pending.length&&gl.getQueryParameter(pending[0],gl.QUERY_RESULT_AVAILABLE)){
          const q=pending.shift();
          if(!invalid)gpu.push(gl.getQueryParameter(q,gl.QUERY_RESULT)*1e-6);
          gl.deleteQuery(q);
        }
      }
      let before=0,peakBytes=0,maxQueued=0;
      for(let j=-14;j<frames;j++){
        const t=await tick();
        if(j>=0)clock.push(t-before);
        before=t;
        const seconds=start+j/60;
        if(scene&&fleet)cab('R01',seconds);
        else track(net.lines.rim,(name==='bridge'?203:894)+.407*j);
        camera.updateMatrixWorld(true);
        app.rig.set(9.3,seconds);
        const cars=net.update(seconds,camera,{pinned:'R01'});
        const now=performance.now();
        tracks.update(camera);
        tracks.shade(cars);
        app.rig.inBore=nearby.inBore;
        if(j>=0) {
          cpu.push(performance.now()-now);
          if(nearby.lastBuildMs>0)build.push(nearby.lastBuildMs);
          peakBytes=Math.max(peakBytes,nearby.cachedBytes);
          maxQueued=Math.max(maxQueued,nearby.queued);
        }
        if(scene){
          app.land.update(camera);
          app.sun.update(camera.position);
          app.shadows.update(camera);
          fleet?.update(camera,cars);
        }
        const q=ext&&j>=0?gl.createQuery():null;
        if(q)gl.beginQuery(ext.TIME_ELAPSED_EXT,q);
        const begin=performance.now();
        submit();
        if(j>=0){
          draw.push(performance.now()-begin);calls.push(renderer.info.render.calls);
          tri.push(renderer.info.render.triangles);
        }
        if(q){gl.endQuery(ext.TIME_ELAPSED_EXT);pending.push(q);gl.flush();}
        collect();
      }
      flush();
      for(let tries=0;pending.length&&tries<24;tries++) {await tick();collect();}
      // Wall time of a fixed-view burst including a final synchronous pixel.
      const begin=performance.now();
      const timer=ext&&gl.createQuery();
      if(timer)gl.beginQuery(ext.TIME_ELAPSED_EXT,timer);
      for(let j=0;j<16;j++)submit();
      if(timer){gl.endQuery(ext.TIME_ELAPSED_EXT);gl.flush();}
      flush();
      const burst=(performance.now()-begin)/16;
      let burstGpu=null;
      if(timer){
        for(let tries=0;tries<24&&!gl.getQueryParameter(timer,gl.QUERY_RESULT_AVAILABLE);tries++)await tick();
        if(!gl.getParameter(ext.GPU_DISJOINT_EXT)&&gl.getQueryParameter(timer,gl.QUERY_RESULT_AVAILABLE))
          burstGpu=gl.getQueryParameter(timer,gl.QUERY_RESULT)*1e-6/16;
        gl.deleteQuery(timer);
      }
      const pacing=summary(clock);
      result.cases.push({name,mode,frames,fps:1000/pacing.mean,pacing,peakBytes,maxQueued,glError:gl.getError(),
        updateMs:summary(cpu),buildMs:summary(build),submitMs:summary(draw),gpuMs:summary(gpu),
        calls:summary(calls),triangles:summary(tri),burstMs:burst,burstGpuMs:burstGpu,enclosed:nearby.enclosed});
    }
  }
  app.settings.freeze=true;
  return result;
}

// Accelerate a cab along both survey axes in small fixed increments without
// waiting for display refresh. This isolates generation spikes and stale
// caches from the cost of presentation and other scene updates.
export async function streaming(api,frames=600){
  const {app,tracks,net,track}=api,{camera,renderer}=app;
  camera.fov=58;camera.updateProjectionMatrix();
  app.settings.freeze=false;
  const results=[];
  for(const tier of [0,1,2,3,0]){
    const cpu=[],job=[],steady=[];
    let peak=0,queued=0,missed=0,ready=0,enclosed=0;
    tracks.setQuality(tier);
    for(const line of [net.lines.rim,net.lines.express]){
      const first=line.closed?180:10100;
      const count=Math.ceil(line.length/92);
      track(line,first);
      tracks.update(camera,true);
      for(let j=0;j<frames;j++){
        const d=first+2.4*j;
        track(line,d);
        const start=performance.now();
        const s=tracks.update(camera);
        const elapsed=performance.now()-start;
        cpu.push(elapsed);
        (s.lastBuildMs?job:steady).push(elapsed);
        peak=Math.max(peak,s.cachedBytes);queued=Math.max(queued,s.queued);
        if(s.enclosed)enclosed++;
        const origin=line.length*Math.floor(d*count/line.length)/count;
        const label='Aster '+line.route+' '+Math.round(origin)+' m · 2';
        if(!tracks.group.children.some(m=>m.visible&&m.name===label))missed++;
        if(!s.queued)ready++;
        if(j%90===89)await tick();
      }
    }
    results.push({tier,frames:cpu.length,total:summary(cpu),jobs:summary(job),steady:summary(steady),
      peak,missed,queued,ready,enclosed,glError:renderer.getContext().getError()});
  }
  tracks.setQuality(app.settings.tier);
  app.settings.freeze=true;
  return results;
}
