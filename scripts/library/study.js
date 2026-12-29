// This scale study can be run without constructing or modifying the live room.
import * as T from 'three'
import {createLibrary} from '../../src/library/index.js'
import {finishes} from '../../src/home/shell.js'
import {HOME} from '../../src/base/space.js'
import {box,group} from '../../src/base/form.js'
import {assets} from '../../src/base/assets.js'
import {lightRig} from '../../src/base/day.js'
import {illuminate,loadCache} from '../../src/light/interior.js'
import {solar} from '../../src/light/solar.js'
import {studioProbe} from '../../src/light/reflection.js'
import {softenShadows} from '../../src/light/penumbra.js'
import {batchRoom} from '../../src/light/batch.js'

export async function sample(depot){
  const m=finishes(depot.surface)
  const room=group(null,'Scale model',[0,HOME,0])
  const item=await createLibrary(depot,m)
  item.position.set(4.2,0,-.98)
  item.rotation.y=-Math.PI/2
  room.add(item)
  for(const x of [-4.3,4.3])box(room,m.plaster,[x,1.5,.17],[.2,3.01,8.07])
  box(room,m.plaster,[0,1.5,4.28],[8.4,3.01,.16])
  box(room,m.ground,[0,-.027,.17],[8.4,.054,8.06])
  box(room,m.soffit,[0,3.02,.17],[8.4,.04,8.06])
  box(room,m.fumed,[4.186,.0465,.17],[.028,.093,8.06])
  return {room,item,state:{lamps:false,gather:0,drawn:false}}
}

export async function study(bake,compact){
  const canvas=document.createElement('canvas')
  document.body.append(canvas)
  const scene=new T.Scene()
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
  const gl=renderer.getContext()
  const info=gl.getExtension('WEBGL_debug_renderer_info')
  const camera=new T.PerspectiveCamera(50,1,.018,20)
  renderer.toneMapping=T.AgXToneMapping
  const rig=lightRig(),depot=assets(()=>{},compact),home=await sample(depot)
  scene.add(home.room)
  softenShadows(3)
  const sun=solar(scene,renderer,rig,3)
  const studio=studioProbe(renderer,scene,rig,home)
  home.room.updateMatrixWorld(true)
  const diffuse=bake?illuminate(home,rig,await loadCache(depot),studio):null
  if(bake&&diffuse.stale)throw Error('Stale study lighting')
  if(!bake)batchRoom(home.room)
  await depot.ready()
  camera.position.set(1.7,HOME+1.62,-.98)
  camera.lookAt(4.18,HOME+1.27,-.98)
  scene.updateMatrixWorld(true)
  await renderer.compileAsync(scene,camera)
  const world=v=>home.item.localToWorld(new T.Vector3(...v))
  function draw({eye,target,fov=52,size=[1600,1000],hour=6.3,exposure=2.04}){
    const [w,h]=size
    renderer.setSize(w,h)
    renderer.toneMappingExposure=exposure
    camera.position.copy(world(eye))
    camera.lookAt(world(target))
    camera.aspect=w/h
    camera.fov=fov
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld(true)
    rig.set(hour,10)
    scene.background=rig.uniforms.uSkylight.value
    sun.update(camera.position)
    diffuse?.update()
    studio.refresh()
    renderer.render(scene,camera)
    const image=canvas.toDataURL('image/png')
    if(gl.getError()!==gl.NO_ERROR)throw Error('WebGL error')
    return {image,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles}
  }
  async function timing(shellOnly=false){
    const timer=gl.getExtension('EXT_disjoint_timer_query_webgl2')
    if(!timer)return null
    // The camera follows a 0.6 m arc in front of the library. Keep the
    // reflection and morning hour fixed for comparable samples.
    const hidden=[]
    if(shellOnly){
      home.room.traverse(o=>{
        if(o.isMesh&&o.visible&&!['plaster','soffit','ground'].includes(o.material.name)){
          o.visible=false
          hidden.push(o)
        }
      })
    }
    renderer.setSize(1600,1000)
    renderer.toneMappingExposure=2.04
    camera.fov=50
    camera.aspect=1.6
    camera.updateProjectionMatrix()
    const pending=[],samples=[]
    for(let i=-8;i<48;i++){
      const a=(i-24)*.0042
      camera.position.copy(world([3.1*Math.sin(a),1.58,3.1*Math.cos(a)]))
      camera.lookAt(world([0,1.218,.235]))
      camera.updateMatrixWorld(true)
      const q=gl.createQuery()
      gl.beginQuery(timer.TIME_ELAPSED_EXT,q)
      renderer.render(scene,camera)
      gl.endQuery(timer.TIME_ELAPSED_EXT)
      if(i>=0)pending.push(q)
      else gl.deleteQuery(q)
    }
    gl.flush()
    const start=performance.now()
    while(pending.length){
      await new Promise(resolve=>setTimeout(resolve,8))
      if(gl.getParameter(timer.GPU_DISJOINT_EXT)||performance.now()-start>8000)
        throw Error('GPU measurements invalid')
      while(pending.length&&gl.getQueryParameter(pending[0],gl.QUERY_RESULT_AVAILABLE)){
        const q=pending.shift()
        samples.push(gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6)
        gl.deleteQuery(q)
      }
    }
    for(const o of hidden)o.visible=true
    samples.sort((a,b)=>a-b)
    return {samples:samples.length,median:(samples[23]+samples[24])*.5,p90:samples[43]}
  }
  return {draw,timing,driver:info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)}
}
