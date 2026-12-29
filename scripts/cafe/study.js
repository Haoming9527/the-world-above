// This fixture uses the production meshes in an otherwise empty street bay.
import * as T from 'three'
import {assets} from '../../src/base/assets.js'
import {createFieldSurfaces} from '../../src/fieldmats/index.js'
import {finishes} from '../../src/home/shell.js'
import {HOME} from '../../src/base/space.js'
import {group,box} from '../../src/base/form.js'
import {lightRig} from '../../src/base/day.js'
import {illuminate,loadCache} from '../../src/light/interior.js'
import {batchRoom} from '../../src/light/batch.js'
import {solar} from '../../src/light/solar.js'
import {softenShadows} from '../../src/light/penumbra.js'
import {createCafe} from '../../src/cafe/index.js'

export async function fixture(depot){
  depot.field=createFieldSurfaces(depot.loader,{compact:depot.compact})
  const m=finishes(depot.surface)
  const {room,glazing,distant}=await createCafe(depot,m)
  room.position.y=HOME
  const shell=group(room,'Enclosure')
  const tile=depot.field('limestone',{color:0xcfc6b8})
  tile.name='Forecourt'
  const wall=depot.field('stucco')
  wall.name='Exterior'
  box(shell,tile,[0,-.073,1],[15,.146,13])
  box(shell,wall,[0,3.973,-2.385],[12.03,.246,5.876])
  box(shell,wall,[0,1.925,-5.2],[12.03,3.85,.2])
  for(const s of [-1,1])box(shell,wall,[5.9*s,1.925,-2.39],[.2,3.85,5.42])
  room.updateMatrixWorld(true)
  return {room,glazing,distant,shell,state:{lamps:true,gather:0}}
}

export async function study(transport,compact){
  const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'})
  document.body.appendChild(renderer.domElement)
  const scene=new T.Scene()
  const camera=new T.PerspectiveCamera(52,1,.016,100)
  const depot=assets(()=>{},compact)
  const home=await fixture(depot)
  const {room,glazing,distant}=home
  const enclosure=home.shell.clone()
  batchRoom(enclosure)
  distant.position.y=enclosure.position.y=HOME
  distant.visible=enclosure.visible=false
  scene.add(room,distant,enclosure)
  renderer.toneMapping=T.AgXToneMapping
  const rig=lightRig(),sun=solar(scene,renderer,rig,3)
  softenShadows(3)
  const center=new T.Vector3(0,HOME+1.40,1.087)
  const pmrem=new T.PMREMGenerator(renderer)
  let probe=null
  const uniforms={uStudio:{value:null},uStudioWeight:{value:0},uStudioCenter:{value:center}}
  const gi=transport?illuminate(home,rig,await loadCache(depot),{uniforms}):null
  if(gi?.stale)throw Error('Rebuild the café study bake')
  if(!transport)batchRoom(room)
  // Use the local shop dimensions for box projection. The home curtain does
  // not occur in this isolated assembly.
  if(gi)for(const mat of gi.fixed.copies.values()){
    const hook=mat.onBeforeCompile
    mat.onBeforeCompile=function(s,r){
      hook.call(this,s,r)
      s.fragmentShader=s.fragmentShader.replace('vec3(-4.19,54.,-3.835),vec3(4.19,57.,4.19)','vec3(-5.8,54.,-5.1),vec3(5.8,57.85,8.0)')
        .replace('if(sunInRoom.z<-.03 && point.z> -3.516)','if(false)')
    }
  }
  await depot.ready()
  const gl=renderer.getContext(),info=gl.getExtension('WEBGL_debug_renderer_info')
  const driver=gl.getParameter(info?info.UNMASKED_RENDERER_WEBGL:gl.RENDERER)
  let previous=-1
  const up=new T.Vector3(0,1,0)
  function hour(value){
    if(value===previous)return
    previous=value
    rig.set(value,0)
    rig.uniforms.uSun.value.applyAxisAngle(up,-Math.PI/2)
    rig.uniforms.uAperture.value.applyAxisAngle(up,-Math.PI/2)
    sun.update(new T.Vector3(0,HOME+1.5,1.12))
    const shadow=sun.key.shadow.camera
    Object.assign(shadow,{left:-9,right:9,bottom:-7,top:7})
    shadow.updateProjectionMatrix()
    gi?.update()
    scene.background=rig.uniforms.uSkylight.value
    scene.environment=null
    uniforms.uStudioWeight.value=0
    uniforms.uStudio.value=null
    glazing.visible=false
    probe?.dispose()
    probe=pmrem.fromScene(scene,0,.06,36,{position:center,size:256})
    glazing.visible=true
    scene.environment=probe.texture
    uniforms.uStudio.value=probe.texture
    uniforms.uStudioWeight.value=1
  }
  hour(6.3)
  await renderer.compileAsync(scene,camera)
  const pos=a=>new T.Vector3(a[0],HOME+a[1],a[2])
  function state(mode){
    room.visible=mode==='near'
    enclosure.visible=!room.visible
    distant.visible=mode==='distant'
  }
  function draw({eye,target,size=[1600,1000],fov=51,time=6.3,exposure=1.45,mode='near'}){
    const [w,h]=size
    renderer.setSize(w,h)
    camera.aspect=w/h
    camera.fov=fov
    camera.position.copy(pos(eye))
    camera.lookAt(pos(target))
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld(true)
    renderer.toneMappingExposure=exposure
    state('near')
    hour(time)
    state(mode)
    renderer.render(scene,camera)
    const image=renderer.domElement.toDataURL('image/png')
    if(gl.getError()!==gl.NO_ERROR)throw Error('WebGL failure')
    return {image,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles}
  }
  async function timing(mode='near',distance=8.15){
    const ext=gl.getExtension('EXT_disjoint_timer_query_webgl2')
    if(!ext)return null
    state('near')
    hour(6.3)
    state(mode)
    renderer.setSize(1600,1000)
    renderer.toneMappingExposure=1.45
    camera.fov=51
    camera.aspect=1.6
    camera.updateProjectionMatrix()
    const pending=[],samples=[]
    // Move 1.2 metres over the measured frame sequence. Recompute the
    // 3072² directional shadow map. Keep the environmental probe fixed.
    for(let i=-8;i<48;i++){
      camera.position.set((i-24)*.025,HOME+1.62,distance)
      camera.lookAt(0,HOME+1.76,.4)
      camera.updateMatrixWorld(true)
      const id=gl.createQuery()
      gl.beginQuery(ext.TIME_ELAPSED_EXT,id)
      renderer.render(scene,camera)
      gl.endQuery(ext.TIME_ELAPSED_EXT)
      if(i>=0)pending.push(id)
      else gl.deleteQuery(id)
    }
    gl.flush()
    const start=performance.now()
    while(pending.length){
      await new Promise(r=>setTimeout(r,8))
      if(gl.getParameter(ext.GPU_DISJOINT_EXT)||performance.now()-start>8000)throw Error('Invalid timer query')
      while(pending.length&&gl.getQueryParameter(pending[0],gl.QUERY_RESULT_AVAILABLE)){
        const id=pending.shift()
        samples.push(gl.getQueryParameter(id,gl.QUERY_RESULT)/1e6)
        gl.deleteQuery(id)
      }
    }
    samples.sort((a,b)=>a-b)
    if(gl.getError()!==gl.NO_ERROR)throw Error('GPU timing encountered a WebGL error')
    return {median:(samples[23]+samples[24])*.5,p90:samples[43],samples:samples.length}
  }
  return {draw,driver,timing}
}
