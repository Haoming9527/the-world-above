// Query only the shrub draws, including their coverage pass and the
// separate shadow buffers. Force a street map refresh on every frame so
// the extra casters are charged even when the player's position is fixed.
export async function meterShrubs(samples=24){
  const {renderer,draw,shadows,time,camera}=window.app
  const gl=renderer.getContext(),ext=gl.getExtension('EXT_disjoint_timer_query_webgl2')
  if(!ext)throw Error('No WebGL 2 GPU timer')
  const tick=()=>new Promise(requestAnimationFrame)
  const start=time.elapsed,snap=time.snap
  const original=renderer.renderBufferDirect
  const queue=[],frames=[]
  let frame
  function probe(view,scene,geometry,material,object){
    if(!geometry.name.startsWith('shrub'))return original.apply(this,arguments)
    const key=material.name==='Grove • street depth'?'street':
      view!==camera?'other':geometry.name==='shrub-border'?'border':material.colorWrite?'lit':'cover'
    const job=frame[key]
    job.calls++
    job.triangles+=object.count*geometry.index.count/3
    const query=gl.createQuery()
    queue.push({job,query})
    gl.beginQuery(ext.TIME_ELAPSED_EXT,query)
    try{return original.apply(this,arguments)}
    finally{gl.endQuery(ext.TIME_ELAPSED_EXT)}
  }
  function collect(){
    if(gl.getParameter(ext.GPU_DISJOINT_EXT))throw Error('Disjoint GPU timer')
    while(queue.length&&gl.getQueryParameter(queue[0].query,gl.QUERY_RESULT_AVAILABLE)){
      const {job,query}=queue.shift()
      job.ms+=1e-6*gl.getQueryParameter(query,gl.QUERY_RESULT)
      gl.deleteQuery(query)
    }
  }
  const keys=['lit','cover','border','street','other']
  try{
    time.snap=false
    gl.getParameter(ext.GPU_DISJOINT_EXT)
    renderer.renderBufferDirect=probe
    for(let i=-8;i<samples;i++){
      frame=Object.fromEntries(keys.map(k=>[k,{calls:0,triangles:0,ms:0}]))
      if(i>=0)frames.push(frame)
      time.elapsed=start+.016*i
      shadows.dirty()
      draw(0)
      if((i+8)%4===3){await tick();collect()}
    }
    gl.finish()
    for(let i=0;queue.length&&i<150;i++){await tick();collect()}
    if(queue.length||gl.getError())throw Error('GPU queries did not resolve cleanly')
    const summary={}
    for(const key of [...keys,'all']){
      const jobs=frames.map(row=>key==='all'?Object.values(row):[row[key]])
      const p=(field,f=.5)=>jobs.map(list=>list.reduce((s,x)=>s+x[field],0)).sort((a,b)=>a-b)[Math.floor(f*samples)]
      summary[key]={calls:p('calls'),triangles:p('triangles'),ms:p('ms'),p90:p('ms',.9)}
    }
    return {summary,frames}
  }finally{
    renderer.renderBufferDirect=original
    time.elapsed=start;time.snap=snap
    for(const {query} of queue)gl.deleteQuery(query)
  }
}
