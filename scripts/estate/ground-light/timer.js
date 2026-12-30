// This helper runs in the test tab. Swap only the two receiving materials.
// Each pair alternates order to avoid bias from warm caches or heat.
export async function install(){
  const app=window.app;
  const {renderer,land,ways}=app,gl=renderer.getContext();
  // Compare alternate shading on exactly the same terrain batches.
  window.app.portals.hills.split=false;
  const ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');
  if(!ext)throw Error('No GPU timer extension');
  const slot=await import('/src/land/estate/diffuse.js');
  const jobs=[],pending=[];
  let armed=false;
  const items=[...land.ground.parts.map(p=>p.mesh),ways.roads.mesh];
  for(const mesh of items){
    const live=mesh.material,restore=live.uniforms;live.uniforms={};
    const m=live.clone();live.uniforms=restore;
    m.uniforms=live.uniforms;
    m.vertexShader=live.vertexShader.replace(slot.vertexGLSL,'').replace(slot.sampleGLSL,'');
    m.fragmentShader=live.fragmentShader
      .replace(slot.responseGLSL,'')
      .replace('groundReturn(sky,estateDay,light);','')
      .replace('base*=mix(vec3(1.),vec3(.823,.547,.483),vBed.x);','')
      // The independent district shadow still needs unoccluded daylight.
      // Dead local assignments in the street variant are left to GLSL.
      .replace('groundReturn(ambient,estateDay,light);','')
      .replace('float residual=1.-vBed.y;','')
      .replaceAll('*residual','');
    if(/groundReturn|estateWeight|vEstate|vBed/.test(m.fragmentShader+m.vertexShader))throw Error('Mismatched shader');
    const before=mesh.onBeforeRender,after=mesh.onAfterRender;
    let active;
    const road=mesh===ways.roads.mesh;
    mesh.onBeforeRender=function(...args){
      before?.apply(this,args);
      if(!armed||args[2]!==app.camera||args[4]!==mesh.material)return;
      const query=gl.createQuery();gl.beginQuery(ext.TIME_ELAPSED_EXT,query);
      active=query;
      jobs.push({query,road});
    }
    mesh.onAfterRender=function(...args){
      if(active){gl.endQuery(ext.TIME_ELAPSED_EXT);active=null}
      after?.apply(this,args);
    }
    pending.push({mesh,live,baseline:m});
  }
  function select(v){
    for(const {mesh,live,baseline} of pending)mesh.material=v?live:baseline;

  }
  function frame(v,sample){
    select(v);armed=sample;
    app.draw(0);
    armed=false;return jobs.splice(0,jobs.length);
  }
  async function measure(shot,n){
    const {user,time}=app;user.pose(...shot.pose);Object.assign(time,shot.time);time.meter=false;user.align(0,true);
    for(const v of [1,0,1,0])frame(v,false);
    gl.finish();gl.getParameter(ext.GPU_DISJOINT_EXT);
    const rows=[];
    for(let i=0;i<n;i++)for(const v of i%2?[1,0]:[0,1])rows.push({v,queries:frame(v,true)});
    gl.finish();await new Promise(r=>requestAnimationFrame(r));
    for(let step=0;step<50&&rows.some(row=>row.queries.some(({query})=>!gl.getQueryParameter(query,gl.QUERY_RESULT_AVAILABLE)));step++)
      await new Promise(r=>requestAnimationFrame(r));
    const samples=rows.map(({queries,v})=>{
      const raw=[v,0,0,queries.length];
      for(const {query,road} of queries){
        if(!gl.getQueryParameter(query,gl.QUERY_RESULT_AVAILABLE))throw Error('GPU query unavailable');
        raw[road?2:1]+=gl.getQueryParameter(query,gl.QUERY_RESULT)*1.e-6;gl.deleteQuery(query);
      }
      return raw;
    });
    const disjoint=gl.getParameter(ext.GPU_DISJOINT_EXT),fault=gl.getError();
    if(fault)throw Error(`Ground draw GL 0x${fault.toString(16)}`);
    if(disjoint)throw Error('Disjoint GPU timer');
    if(samples.some(row=>!row[3]))throw Error('Draw was culled');
    return samples;
  }
  app.groundMeter=measure;
}
