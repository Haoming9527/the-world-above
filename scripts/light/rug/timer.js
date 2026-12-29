export function instrument(){
  const {home,renderer,camera,user,time}=app;
  let mesh;
  home.room.traverse(item=>{
    if(item.material?.customProgramCacheKey().endsWith('-pad-silhouette'))mesh=item;
  });
  if(!mesh)throw Error('Missing shaded rug');
  const gl=renderer.getContext(),ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');
  const live=mesh.material,original=live.clone();
  original.customProgramCacheKey=()=>live.customProgramCacheKey()+'-control';
  original.onBeforeCompile=function(s,r){
    live.onBeforeCompile.call(this,s,r);
    s.fragmentShader=s.fragmentShader.replace(/1\.-feetShade\(localPos\.xz,sunInRoom,receivesPad,localPos\.y-[0-9.]+\)/,'1.');
    if(s.fragmentShader.includes('1.-feetShade('))throw Error('Control failed');
    delete s.uniforms.footRings;delete s.uniforms.footShape;
  };
  const select=which=>{mesh.material=which?live:original};
  // Retain exactly the same compiled program for picture comparison,
  // moving the correction off the rug. For GPU timings, compile it out.
  const packet=renderer.properties.get(live).uniforms.footRings.value;
  const rows=packet.slice(),away=packet.slice();
  for(let i=0;i<away.length;i+=4)away[i]+=10;
  app.rugSelect=v=>packet.set(v?rows:away);
  const oldA=mesh.onBeforeRender,oldB=mesh.onAfterRender;
  let query,armed=false;
  mesh.onBeforeRender=function(...args){
    oldA.apply(this,args);
    if(armed&&args[2]===camera&&args[4]===mesh.material){
      if(query)throw Error('Duplicate rug draw');
      query=gl.createQuery();gl.beginQuery(ext.TIME_ELAPSED_EXT,query);
    }
  };
  mesh.onAfterRender=function(...args){
    if(armed&&query&&args[2]===camera&&args[4]===mesh.material)gl.endQuery(ext.TIME_ELAPSED_EXT);
    oldB.apply(this,args);
  };
  function render(v,sample){
    select(v);query=null;armed=sample;
    app.draw(0);
    armed=false;if(sample&&!query)throw Error('Rug was culled');
    return query;
  }
  app.rugTiming=async(shot,count)=>{
    user.pose(...shot.pose);Object.assign(time,shot.time);user.align(0,true);time.meter=false;
    for(const v of [0,1,1,0,0,1])render(v,false);
    gl.finish();gl.getParameter(ext.GPU_DISJOINT_EXT);
    const jobs=[];
    for(let i=0;i<count;i++)for(const v of i%2?[1,0]:[0,1])jobs.push([v,render(v,true)]);
    gl.finish();await new Promise(r=>requestAnimationFrame(r));
    for(let tries=0;tries<120&&jobs.some(([,q])=>!gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE));tries++)await new Promise(r=>requestAnimationFrame(r));
    const result=[[],[]];
    for(const [v,q] of jobs){
      if(!gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE))throw Error('Missing sample');
      result[v].push(gl.getQueryParameter(q,gl.QUERY_RESULT)*1e-6);
      gl.deleteQuery(q);
    }
    if(gl.getParameter(ext.GPU_DISJOINT_EXT)||gl.getError())throw Error('Invalid timer');
    select(1);return result;
  };
  const samplerTypes=[gl.SAMPLER_2D,gl.SAMPLER_CUBE,gl.SAMPLER_3D,gl.SAMPLER_2D_ARRAY,gl.SAMPLER_2D_SHADOW];
  const census=[];
  for(const {program:p} of renderer.info.programs){
    if(!gl.getUniformLocation(p,'footRings[0]'))continue;
    let count=0,samplers=0;
    for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){
      const u=gl.getActiveUniform(p,i);
      if(samplerTypes.includes(u.type))samplers+=u.size;
      count+=u.size*(u.type===gl.FLOAT_MAT4?4:u.type===gl.FLOAT_MAT3?3:1);
    }
    census.push({samplers,vectorUpperBound:count,vertex:Object.keys([...renderer.info.programs].find(r=>r.program===p).getAttributes()).length});
  }
  return {census,timer:!!ext};
}
