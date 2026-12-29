// Alternate whole-frame GPU queries with individual material calls.
// Collect on later frames to avoid an implicit fence per draw.
export async function bench(samples){
  const app=window.app,{renderer,land,woods,camera,time,draw}=app;
  const gl=renderer.getContext(),ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');
  if(!ext)throw Error("No GPU timer query extension");
  function summary(vector){
    const a=vector.slice().sort((a,b)=>a-b);
    const p=n=>+(a[Math.floor(n*a.length)]??0).toFixed(4);
    return {n:a.length,min:p(0),p10:p(.1),median:p(.5),p90:p(.9),max:p(.9999)};
  }
  function mode(o){
    if(o.parent===land.ground.group)return 'ground';
    if(o.material?.name==='Surveyed paths')return o.name==='Public ways • farm lanes'?'remote':'local';
    if(o.material?.name==='Distant woodland • measured canopy')return 'stands';
    if(o.material?.name==='Woodland • crowns')return 'crowns';
    if(o.parent?.name==='Woodland • the north bank')return 'willows';
    if(o.parent?.parent?.name==='Woodland • under the canopy')return 'branches';

    return '';
  }
  const groups=[land.ground.group,woods.forest.group,app.ways.group];
  let bytes=0;
  const used=new Set();
  function collectBytes(attr){
    const a=attr?.array??attr?.data?.array;
    if(!a||used.has(a))return;
    bytes+=a.byteLength;used.add(a);
  }
  for(const group of groups)group.traverse(o=>{
    const layer=mode(o);
    if(layer){
      for(const attr of [o.instanceMatrix,o.instanceColor,o.geometry?.index,...Object.values(o.geometry?.attributes??{})])collectBytes(attr);
    }
  });
  const tick=()=>new Promise(requestAnimationFrame), pixel=new Uint8Array(4);
  const elapsed=ext.TIME_ELAPSED_EXT,queue=[],frames=[],total=[],cpu=[],logic=[];
  function query(row,key,fn){
    const q=gl.createQuery();
    queue.push({row,key,q});
    gl.beginQuery(elapsed,q);
    try{return fn()}finally{gl.endQuery(elapsed)}
  }
  function collect(){
    const disjoint=gl.getParameter(ext.GPU_DISJOINT_EXT);
    if(disjoint)throw Error('Disjoint query');
    while(queue.length&&gl.getQueryParameter(queue[0].q,gl.QUERY_RESULT_AVAILABLE)){
      const {row,key,q}=queue.shift();
      row[key]+=gl.getQueryParameter(q,gl.QUERY_RESULT)*1e-6;
      gl.deleteQuery(q);
    }
  }
  let row;
  const orig=renderer.renderBufferDirect;
  function probe(main,scene,geometry,material,object,group){
    const key=mode(object);
    if(!key)return orig.apply(this,arguments);
    row[key+'Calls']++;
    return query(row,key,()=>orig.apply(this,arguments));
  }
  const anchor=camera.position.clone(),start=time.elapsed;
  time.snap=false;
  try{
    const warm=12;
    for(let i=-warm;i<samples*2;i++){
      const whole=i%2===0;
      row={full:0,ground:0,stands:0,local:0,remote:0,crowns:0,willows:0,willowsCalls:0,branches:0,branchesCalls:0,groundCalls:0,
           localCalls:0,remoteCalls:0,standsCalls:0,crownsCalls:0};
      renderer.renderBufferDirect=whole?orig:probe;
      camera.position.x=anchor.x+(i%9)*.002;
      camera.updateMatrixWorld(true);
      time.elapsed=start+(i+warm)*.015;
      if(i>=0){
        if(whole)total.push(row);
        else frames.push(row);
      }
      if(whole){
        query(row,'full',()=>{
          const t=performance.now();
          draw(0);
          if(i>=0)cpu.push(performance.now()-t);
        });
      }else draw(0);
      if(i%4===1){await tick();collect()}
    }
    gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
    for(let i=0;i<160&&queue.length;i++){await tick();collect()}
    if(queue.length)throw Error('Unresolved timing queries');
  }finally{
    renderer.renderBufferDirect=orig;
    camera.position.copy(anchor);camera.updateMatrixWorld(true);
    time.elapsed=start;
    for(const {q} of queue)gl.deleteQuery(q);
  }
  let high=0;
  for(let j=0;j<121;j++){
    const start=performance.now();
    land.ground.updateLOD(camera.position,true);
    app.ways.update(camera);
    if(j>5)logic.push(performance.now()-start);
    for(const part of land.ground.parts)high=Math.max(high,part.g.instanceCount);
  }
  const traces={};
  for(const row of frames){
    row.ways=row.local+row.remote;
    row.waysCalls=row.localCalls+row.remoteCalls;
    row.forest=row.stands+row.crowns+row.willows+row.branches;
    row.forestCalls=row.standsCalls+row.crownsCalls+row.willowsCalls+row.branchesCalls;
  }
  for(const key of ['ground','ways','local','remote','stands','crowns','willows','branches','forest','groundCalls','waysCalls','standsCalls','crownsCalls','willowsCalls','branchesCalls','forestCalls'])
    traces[key]=summary(frames.map(f=>f[key]));
  return {bytes,...traces,direct:summary(frames.map(f=>f.ground+f.ways+f.forest)),full:summary(total.map(f=>f.full)),cpu:summary(cpu),logic:summary(logic),peak:high,err:gl.getError()};
}
