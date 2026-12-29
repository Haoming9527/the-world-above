// Profile the loaded place on the host HDR target. Preserve both lights
// and the directional shadow pass. No new camera, fake material or LOD.
export async function timing(app,shots){
  const {scene,camera,sun,renderer,plummet:k}=app
  const gl=renderer.getContext(),query=gl.getExtension('EXT_disjoint_timer_query_webgl2')
  if(!query)return null
  const target=app.view.target,w=target.width,h=target.height,aspect=camera.aspect
  const old=renderer.getRenderTarget()
  const save=new Map()
  for(const o of scene.children)if(o!==k.group&&o!==sun.key&&o!==sun.ambient&&o!==sun.key.target){
    save.set(o,o.visible)
    o.visible=false
  }
  const background=scene.background
  scene.background=null
  const run={}
  target.setSize(1920,1080)
  camera.aspect=1920/1080;camera.updateProjectionMatrix()
  try{
    for(const id of shots){
      const pose=k.stops[id]
      app.user.pose(...pose)
      app.user.align(0,true)
      sun.update(camera.position)
      k.clock.advance((17-k.clock.time+120)%60)
      k.update(camera,0)
      const tick=performance.now()
      for(let i=0;i<240;i++)k.update(camera,1/120)
      const step=(performance.now()-tick)/240
      const visible=k.group.children.filter(o=>o.visible)
      const modes=['empty','full','fixed']
      const data=run[id]={step},pending=[]
      for(const mode of modes)data[mode]={times:[]}
      for(let j=-6;j<34;j++){
        for(let i=0;i<modes.length;i++){
          const mode=modes[(i+j+6)%modes.length]
          if(mode==='full')k.update(camera,1/60)
          for(const obj of visible)obj.visible=mode==='full'||(mode==='fixed'&&obj.name!=='Minute • Mechanics'&&obj.name!=='Minute • Operator')
          k.group.visible=mode!=='empty'
          renderer.info.reset()
          const timer=gl.createQuery()
          gl.beginQuery(query.TIME_ELAPSED_EXT,timer)
          renderer.setRenderTarget(target)
          renderer.render(scene,camera)
          gl.endQuery(query.TIME_ELAPSED_EXT)
          if(j>=0)pending.push({timer,mode})
          else gl.deleteQuery(timer)
          Object.assign(data[mode],{calls:renderer.info.render.calls,triangles:renderer.info.render.triangles})
        }
      }
      k.group.visible=true
      for(const obj of visible)obj.visible=true
      gl.flush()
      const start=performance.now()
      while(pending.length){
        await new Promise(resolve=>setTimeout(resolve,9))
        if(gl.getParameter(query.GPU_DISJOINT_EXT)||performance.now()-start>9000)throw Error('Lost timer query')
        while(pending.length&&gl.getQueryParameter(pending[0].timer,gl.QUERY_RESULT_AVAILABLE)){
          const {timer,mode}=pending.shift()
          data[mode].times.push(gl.getQueryParameter(timer,gl.QUERY_RESULT)/1e6)
          gl.deleteQuery(timer)
        }
      }
      for(const mode of modes){
        const times=data[mode].times.sort((a,b)=>a-b)
        data[mode].median=(times[16]+times[17])/2
        data[mode].p90=times[30]
      }
      data.increment=data.full.median-data.empty.median
      data.active=data.full.median-data.fixed.median
    }
  }finally{
    target.setSize(w,h)
    camera.aspect=aspect;camera.updateProjectionMatrix()
    scene.background=background
    for(const [o,v] of save)o.visible=v
    renderer.setRenderTarget(old)
  }
  if(gl.getError()!==gl.NO_ERROR)throw Error('WebGL timing error')
  return {samples:target.samples,renderer:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),run}
}
