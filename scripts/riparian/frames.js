// Execute in the page. Alternate whole-frame queries with diagnostic
// queries around draw calls to avoid nesting elapsed-time intervals.
// "toe" contains the riverbank and sills, "canes" counts all visible
// shrub, grass and ivy batches, including vegetation outside the beds.
export async function bench(samples){
  const {renderer,land,riverside,woods,camera,time,draw}=window.app;
  const gl=renderer.getContext(),ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');
  if(!ext)throw Error("No GPU timer query extension");
  function summary(vector){
    const a=vector.slice().sort((a,b)=>a-b);
    const p=n=>+(a[Math.floor(n*a.length)]??0).toFixed(4);
    return {n:a.length,min:p(0),p10:p(.1),median:p(.5),p90:p(.9),max:p(.9999)};
  }
  function mode(o){
    if(o.parent===land.ground.group)return 'ground';
    if(o.parent===riverside.group||o.parent===riverside.channel?.k?.group)return 'toe';
    if(o.parent===woods.grove.group&&/Grove (ivy|shrub|grass)/.test(o.name))return 'canes';
    return '';
  }
  const groups=[riverside.group,woods.grove.group];
  if(riverside.channel)groups.push(riverside.channel.k.group);
  let bytes=0;
  const used=new Set();
  function collectBytes(attr){
    const a=attr?.array;
    if(!a||used.has(a))return;
    bytes+=a.byteLength;used.add(a);
  }
  for(const group of groups)group.traverse(o=>{
    const layer=mode(o);
    if(layer==='canes'||layer==='toe'){
      for(const attr of [o.instanceMatrix,o.instanceColor,o.geometry?.index,...Object.values(o.geometry?.attributes??{})])collectBytes(attr);
    }
  });
  const tick=()=>new Promise(requestAnimationFrame), pixel=new Uint8Array(4);
  const elapsed=ext.TIME_ELAPSED_EXT,queue=[],frames=[],total=[],cpu=[];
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
    for(let i=-6;i<samples*2;i++){
      const whole=i%2===0;
      row={full:0,ground:0,toe:0,canes:0,groundCalls:0,toeCalls:0,canesCalls:0};
      renderer.renderBufferDirect=whole?orig:probe;
      camera.position.x=anchor.x+(i%9)*.002;
      camera.updateMatrixWorld(true);
      time.elapsed=start+(i+6)*.015;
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
  const traces={};
  for(const key of ['ground','toe','canes','groundCalls','toeCalls','canesCalls'])
    traces[key]=summary(frames.map(f=>f[key]));
  return {bytes,...traces,
    direct:summary(frames.map(f=>f.ground+f.toe+f.canes)),
    full:summary(total.map(f=>f.full)),submit:summary(cpu),err:gl.getError()};
}
