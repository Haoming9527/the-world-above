// Sample an arrival on Tamarind Platform 1 directly in the running app.
// Repeat the same timeline with only the vehicle meshes submitted to
// measure the vehicle pass on the same camera, lights and HDR target.
export async function profile(app,proof,n=72){
  const {renderer,scene,camera,rig,railtime,tracks,transit,sun,view,time,settings}=app;
  const gl=renderer.getContext(),timer=gl.getExtension('EXT_disjoint_timer_query_webgl2');
  const debug=gl.getExtension('WEBGL_debug_renderer_info');
  const device=debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
  const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
  const percentile=list=>{
    if(!list.length)return null;
    const a=[...list].sort((a,b)=>a-b);
    const val=t=>a[Math.min(a.length-1,Math.floor(a.length*t))];
    return {n:a.length,p50:val(.5),p95:val(.95),mean:a.reduce((v,p)=>v+p,0)/a.length};
  };
  const timeline=k=>116.3+13.94*Math.max(0,k)/Math.max(1,n-1);
  const maxCars=[26,50,81,96][settings.tier];
  const summary={},frames={};
  // A first close train used to create an uncompiled colour-space
  // variant after the visitor had already stepped onto the platform.
  const shaders=new Set(transit.group.children.map(m=>m.material.name));
  const variants=()=>renderer.info.programs.filter(p=>shaders.has(p.name)).map(p=>[p.name,p.id]);
  const linkedAtStart=variants();
  const stats=()=>{
    const meshes=transit.group.children.filter(m=>m.visible);
    return {levels:[...transit.stats.levels],tris:transit.stats.triangles,draws:transit.stats.draws,
      links:meshes.map(m=>[m.name,m.count,m.count*m.geometry.index.count/3])};
  };
  proof.place({t:timeline(0),platform:0});
  app.draw(1/60);
  for(const kind of ['scene','vehicle']){
    const solo=kind==='vehicle';
    const records=[],queue=[];
    let prev=0;
    const hidden=[];
    if(solo){
      for(const item of scene.children){
        if(item!==transit.group&&item.visible&&!item.isLight&&item!==sun.key.target){
          hidden.push(item);item.visible=false;
        }
      }
    }
    const collect=()=>{
      if(!timer||!queue.length)return;
      const bad=gl.getParameter(timer.GPU_DISJOINT_EXT);
      while(queue.length&&gl.getQueryParameter(queue[0].query,gl.QUERY_RESULT_AVAILABLE)){
        const {query,record}=queue.shift();
        if(!bad)record.gpu=gl.getQueryParameter(query,gl.QUERY_RESULT)*1e-6;
        gl.deleteQuery(query);
      }
    };
    for(let k=-12;k<n;k++){
      if(solo&&k===0){gl.flush();await frame()}
      const clock=solo?performance.now():await frame();
      const t=timeline(k);
      const record={t,frameMs:clock-prev};prev=clock;
      proof.place({t,platform:0});
      time.snap=false;
      if(solo){
        rig.set(time.hour,t);
        sun.update(camera.position);
        const cars=railtime.update(t,camera,{maxCars});
        tracks.shade(cars);
        const tic=performance.now();
        transit.update(camera,cars,railtime.states);
        record.update=performance.now()-tic;
        renderer.info.reset();renderer.setRenderTarget(view.target);
      }
      const query=k>=0&&timer?gl.createQuery():null;
      const start=performance.now();
      if(query)gl.beginQuery(timer.TIME_ELAPSED_EXT,query);
      if(solo)renderer.render(scene,camera);
      else app.draw(1/60);
      if(query){gl.endQuery(timer.TIME_ELAPSED_EXT);queue.push({query,record})}
      record.submit=performance.now()-start;
      if(k>=0)records.push(Object.assign(record,stats(),{allDraws:renderer.info.render.calls,allTris:renderer.info.render.triangles}));
      collect();
      if(solo&&timer&&queue.length>=8){
        gl.flush();
        while(queue.length>=8){await frame();collect()}
      }
    }
    renderer.setRenderTarget(null);
    gl.flush();
    for(let i=0;queue.length&&i<40;i++){await frame();collect()}
    for(const item of hidden)item.visible=true;
    const quantize=key=>percentile(records.map(r=>r[key]).filter(Number.isFinite));
    const pacing=quantize('frameMs');
    summary[kind]={gpu:quantize('gpu'),update:quantize('update'),submit:quantize('submit'),pacing:solo?null:pacing,
      fps:solo?null:1000/pacing.mean,tris:quantize('tris'),draws:quantize('draws'),allDraws:quantize('allDraws'),
      error:gl.getError()};
    frames[kind]=records;
  }
  return {device,summary,frames,linkedAtStart,linkedAtEnd:variants()};
}
