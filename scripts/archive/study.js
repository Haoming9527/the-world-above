import * as T from 'three'
import {walk} from './walk.js'
import {attention} from '../../src/controls/attention.js'
import {assets} from '../../src/base/assets.js'
import {createFieldSurfaces} from '../../src/fieldmats/index.js'
import {finishes} from '../../src/home/shell.js'
import {group,box} from '../../src/base/form.js'
import {lightRig} from '../../src/base/day.js'
import {loadCache} from '../../src/light/interior.js'
import {solar} from '../../src/light/solar.js'
import {softenShadows} from '../../src/light/penumbra.js'
import {streetIntegral} from '../../src/light/street-bake.js'
import {civicLight} from '../../src/light/civic.js'
import {streetShadow} from '../../src/light/blocks.js'
import {acquireLot,lots,roomLight} from '../../src/quay/market-light.js'

const anchor=lots.archive.frame
const daylight=roomLight('archive')
export const {layout,masks:context}=daylight
export const suns=()=>daylight.suns
const point=p=>anchor.point(...p)
const up=new T.Vector3(0,1,0).applyQuaternion(anchor.q)
export async function fixture(depot){
  depot.field=createFieldSurfaces(depot.loader,{compact:depot.compact})
  const m=finishes(depot.surface)
  const data=await acquireLot('archive',depot,m)
  const {room,distant}=data
  room.updateMatrixWorld(true)
  distant.updateMatrixWorld(true)
  return data
}
export async function study(transport,compact,meter){
  const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'})
  const measure=meter?.(renderer)
  document.body.appendChild(renderer.domElement)
  const scene=new T.Scene()
  const camera=new T.PerspectiveCamera(52,1,.016,200)
  const depot=assets(()=>{},compact)
  const visitor=await fixture(depot)
  const {room,distant}=visitor
  const shell=anchor.align(group(null,'Bays on either side'))
  const brick=depot.field('brick',{color:0xe7c1b5})
  const flags=depot.field('limestone',{color:0xccc3b0})
  box(shell,brick,[0,9.366,-4.842],[24,10.172,10.371])
  for(const s of [-1,1])box(shell,brick,[s*13.1,2.13,-4.92],[11.2,4.26,10.17])
  box(shell,flags,[0,-.110,13],[80,.22,25.326])
  scene.add(shell,room,distant)
  distant.visible=false
  renderer.toneMapping=T.AgXToneMapping
  const rig=lightRig(),sun=solar(scene,renderer,rig,3)
  softenShadows(3)
  const shadows=streetShadow(renderer,rig,3)
  const civic=civicLight(scene,rig,shadows,renderer,sun,3)
  const gi=streetIntegral([room],layout,transport?await loadCache(depot):null,rig,lots.archive)
  if(gi?.stale)throw Error('Rebuild the archive study bake')
  civic.decorate(shell);civic.decorate(room);civic.decorate(distant)
  shadows.register(room);shadows.register(shell)
  await depot.ready()
  const gl=renderer.getContext(),info=gl.getExtension('WEBGL_debug_renderer_info')
  const driver=gl.getParameter(info?info.UNMASKED_RENDERER_WEBGL:gl.RENDERER)
  function hour(time){
    rig.set(time,0)
    sun.update(camera.position)
    shadows.update(camera,true)
    gi.update()
    civic.update({motor:{h:.119}})
    scene.background=rig.uniforms.uSkylight.value
    civic.next(camera,true)
  }
  function place(eye,target,fov=53,aspect=1.6){
    camera.fov=fov;camera.aspect=aspect
    camera.position.copy(point(eye))
    camera.up.copy(up)
    camera.lookAt(point(target));camera.updateProjectionMatrix();camera.updateMatrixWorld(true)
  }
  function state(mode){
    room.visible=mode==='near'
    distant.visible=mode==='distant'
  }
  place([0,1.62,.82],[0,1.226,-7.65])
  hour(6.3)
  await renderer.compileAsync(scene,camera)
  function draw({eye,target,size=[1600,1000],fov=53,time=6.3,exposure=2.09,noProbe=false,reader,mode='near',page=0,fraction}){
    const [w,h]=size
    renderer.setSize(w,h)
    place(eye,target,fov,w/h)
    if(reader){
      // Use the live inspection camera to reproduce phone framing and zoom.
      const action=attention({velocity:new T.Vector3()},camera,{},{})
      action.inspect({...reader,eye:point(eye),target:point(target),up})
      if(reader.pinch)action.zoom(Math.log(reader.pinch))
      action.look(reader.dx||0,reader.dy||0)
      action.frame(.95,fov)
    }
    renderer.toneMappingExposure=exposure
    visitor.update(4)
    while(visitor.getPage()!==page){visitor.turn();visitor.update(2)}
    if(fraction){visitor.turn();visitor.update(fraction)}
    state(mode)
    hour(time)
    // Only the named diagnostic frame suppresses the local reflection probe.
    // The scene geometry, exposure and environment remain fixed.
    const weight=civic.u.uMewsWeight.value
    if(noProbe)civic.u.uMewsWeight.value=0
    renderer.render(scene,camera)
    civic.u.uMewsWeight.value=weight
    const image=renderer.domElement.toDataURL('image/png')
    if(gl.getError()!==gl.NO_ERROR)throw Error('WebGL error')
    return {image,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles}
  }
  async function timing(mode,distance){
    const ext=gl.getExtension('EXT_disjoint_timer_query_webgl2')
    if(!ext)return null
    state(mode)
    renderer.setSize(1600,1000)
    renderer.toneMappingExposure=1.75
    place([0,1.62,distance],[0,1.73,-6.26])
    hour(6.3)
    const pending=[],samples=[]
    for(let i=-8;i<48;i++){
      const x=(i-24)*.024
      place([x,1.62,distance],[0,1.73,-6.26])
      sun.update(camera.position)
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
      if(gl.getParameter(ext.GPU_DISJOINT_EXT)||performance.now()-start>8000)throw Error('Invalid timing sample')
      while(pending.length&&gl.getQueryParameter(pending[0],gl.QUERY_RESULT_AVAILABLE)){
        const id=pending.shift()
        samples.push(gl.getQueryParameter(id,gl.QUERY_RESULT)/1e6)
        gl.deleteQuery(id)
      }
    }
    samples.sort((a,b)=>a-b)
    if(gl.getError()!==gl.NO_ERROR)throw Error('WebGL timing failure')
    return {median:(samples[23]+samples[24])*.5,p90:samples[43],samples:samples.length}
  }
  const route=()=>walk({visitor,renderer,scene,camera,point,place,hour,sun,state})
  return {draw,driver,timing,route,measure:()=>measure([room,distant],'archive')}
}
