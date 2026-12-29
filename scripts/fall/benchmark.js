function distribution(samples){
  const list=samples.slice().sort((a,b)=>a-b)
  return {median:+list[Math.floor(.5*list.length)].toFixed(4),
    p95:+list[Math.floor(.95*list.length)].toFixed(4),n:list.length}
}

// Exercise the entire scene normally and timestamp only these draw calls,
// including the real depth pass and instanced contact and scale geometry.
export async function benchmark(app){
  const {renderer,camera,time,fall}=app,gl=renderer.getContext()
  const ext=gl.getExtension('EXT_disjoint_timer_query_webgl2')
  const test=camera.clone(),cpu=[]
  const uniforms=fall.group.children.map(m=>m.material.name)
  for(let j=0;j<33;j++){
    const start=performance.now()
    for(let i=0;i<20;i++){
      const t=i*.459+j*4.221
      test.position.x=camera.position.x+.92*Math.cos(t)
      test.position.z=camera.position.z+.92*Math.sin(t)
      test.updateMatrixWorld(true)
      fall.update(test)
    }
    cpu.push((performance.now()-start)/20)
  }
  time.snap=false
  app.draw(0);app.draw(0)
  const info={cpu:distribution(cpu),triangles:fall.stats.triangles,instances:fall.stats.count}
  if(!ext)return info
  const original=renderer.renderBufferDirect
  const samples=[]
  let current
  const resolve=()=>{
    for(const frame of samples)for(const scope of frame){
      if(scope.q&&gl.getQueryParameter(scope.q,gl.QUERY_RESULT_AVAILABLE)){
        scope.ms=gl.getQueryParameter(scope.q,gl.QUERY_RESULT)/1e6
        gl.deleteQuery(scope.q);scope.q=null
      }
    }
    return samples.every(f=>f.every(s=>!s.q))
  }
  try{
    renderer.renderBufferDirect=function(camera,scene,geometry,material,item,group){
      if(item.parent!==fall.group)return original.apply(this,arguments)
      const q=gl.createQuery()
      const part=uniforms.includes(material.name)?item.name:'depth'
      current.push({part,q})
      gl.beginQuery(ext.TIME_ELAPSED_EXT,q)
      try{return original.apply(this,arguments)}
      finally{gl.endQuery(ext.TIME_ELAPSED_EXT)}
    }
    for(let i=0;i<51;i++){
      current=[]
      samples.push(current)
      time.elapsed+=1/60
      camera.position.x+=.0097;camera.position.z+=.0031
      camera.updateMatrixWorld(true);app.draw(0)
      if(i%4===0){await new Promise(r=>requestAnimationFrame(r));resolve()}
    }
    for(let i=0;i<220&&!resolve();i++)await new Promise(r=>requestAnimationFrame(r))
    if(!resolve()||gl.getParameter(ext.GPU_DISJOINT_EXT))throw Error('Invalid GPU timer')
    const names=[...new Set(samples.flat().map(s=>s.part))]
    info.gpu=distribution(samples.map(f=>f.reduce((sum,s)=>sum+s.ms,0)))
    info.draws=distribution(samples.map(f=>f.length))
    info.cost=Object.fromEntries(names.map(name=>[name,distribution(samples.map(f=>
      f.filter(s=>s.part===name).reduce((sum,s)=>sum+s.ms,0))).median]))
    info.error=gl.getError()
  }finally{
    renderer.renderBufferDirect=original
    for(const frame of samples)for(const s of frame)if(s.q)gl.deleteQuery(s.q)
  }
  return info
}

