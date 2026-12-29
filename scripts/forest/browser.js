/** Browser half of profile.mjs. This diagnostic scene stays outside the app. */
import * as T from 'three'
import {createForest} from '/src/forest/index.js'
import {createGrove} from '/src/grove/index.js'
import {getRenderer,film} from '/src/view/film.js'
import {lightRig} from '/src/base/day.js'
import {toXYZ,upAt} from '/src/base/space.js'
import {solar} from '/src/light/solar.js'
import {softenShadows} from '/src/light/penumbra.js'
import {streetShadow,shadowGLSL} from '/src/light/blocks.js'
import {surveys} from '/src/land/survey.js'
import {countryside} from '/src/land/relief.js'
import {settlements} from '/src/land/town.js'
import {firmament} from '/src/sky/index.js'
import {createClouds} from '/src/clouds/index.js'
import {createFieldSurfaces} from '/src/fieldmats/index.js'
import {createSurfaces} from '/src/surfaces/index.js'
import {createRiver} from '/src/river/index.js'

const now=()=>performance.now()
const waitFrame=()=>new Promise(resolve=>requestAnimationFrame(resolve))
const pct=(arr,p)=>{
  const ranked=arr.slice().sort((a,b)=>a-b)
  return Math.round(ranked[Math.floor((ranked.length-1)*p)]*1000)/1000
}

export async function profile({compact,quick,logDepth}){
  const quality=compact?0:2
  const assets={compact,loader:new T.TextureLoader()}
  assets.field=createFieldSurfaces(assets.loader,{compact})
  const scene=new T.Scene(),rig=lightRig()
  const camera=new T.PerspectiveCamera(compact?77:57,innerWidth/innerHeight,.038,26000)
  const canvas=document.querySelector('canvas')
  const renderer=logDepth?new T.WebGLRenderer({canvas,alpha:false,logarithmicDepthBuffer:true}):getRenderer(canvas)
  if(logDepth){
    renderer.info.autoReset=false
    renderer.toneMapping=T.AgXToneMapping
  }
  const gl=renderer.getContext()
  const ext=gl.getExtension('WEBGL_debug_renderer_info')
  const gpu=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)
  const optics=film(renderer,scene,camera,rig,quality)
  optics.resize(innerWidth,innerHeight)
  softenShadows(quality)
  const lamp=solar(scene,renderer,rig,quality)
  const shadows=streetShadow(renderer,rig,quality)
  const [survey,clouds]=await Promise.all([surveys(assets),createClouds({renderer,uniforms:rig.uniforms})])
  optics.clouds=clouds
  const ground=countryside(scene,assets,rig,survey,clouds,shadows,quality)
  const city=settlements(scene,survey,ground,quality)
  assets.surface=createSurfaces(assets.loader,{compact})
  const ceiling=firmament(scene,rig,survey,{ground,shadows,depot:assets,canvas})
  shadows.register(ground.group)
  shadows.register(city.group)
  const [grove,river]=await Promise.all([
    createGrove(assets,rig,{quality,clouds,shadows}),
    createRiver({renderer,rig,survey,clouds,landMap:ground.uniforms.uLand.value,shadowGLSL,shadowUniforms:shadows.uniforms}),
    ground.detail(renderer,true)
  ])
  optics.river=river
  // The long-lived bank shrubs register their silhouettes during setup.
  // Save the other shadow casters before any woodland resources exist.
  const originalCasters=shadows.scene.children.slice()
  const start=now()
  const forest=await createForest({grove,survey,ground,rig,assets,clouds,shadows,quality,sun:lamp,renderer})
  const loadMs=Math.round(now()-start)
  scene.add(grove.group,forest.group)
  const views={
    bank:[[0,55.62,-6],[15,12,-472],6.3],
    canal:[[0,55.62,-6],[-420,5,-532],10.27],
    near:[[1680,1.63,310],[1690,2.2,284],9.64],
    edge:[[1540,1.63,870],[1504,7,755],8.37],
    day:[[1540,158,875],[1620,4,310],9.35],
    night:[[1540,110,875],[1695,6,190],22.25],
    ridge:[[-3120,76,-2260],[-2820,12,-2510],17.46],
    flight:[[1500,650,930],[1700,44,-380],8.52],
    shaft:[[20,1910,310],[1740,95,520],9.38],
    orchard:[[7381,2.13,6251],[7380,3.35,6235],11.64],
    far:[[1200,1300,-1220],[1858,140,3440],11.64],
    crown:[[-76,9.25,-364],[-86,6.14,-465],9.27],
    across:[[-32,64,-181],[-910,26,-506],7.14],
    floor:[[1680,1.62,310],[1681,.59,307],9.53],
    trail:[[-2940,1.66,-2440],[-2947,2.73,-2452],7.23],
    pine:[[-4084,1.68,9084],[-4074,2.91,9072],8.86]
  }
  function at([s,h,z]){
    return toXYZ(s,h+survey.height(s,z),z)
  }
  function position(name,dt){
    const [v,target,hour]=views[name]
    const [s,h,z]=v
    camera.position.copy(at([s+Math.sin(dt*.81)*.35,h,z-Math.cos(dt)*.3]))
    upAt(s,camera.up)
    camera.lookAt(at(target))
    rig.set(hour,dt)
    lamp.update(camera.position)
    scene.background=rig.uniforms.uAir.value
    ceiling.update(camera)
    ground.updateLOD(camera.position)
    city.update(camera)
    grove.update(camera)
  }
  function render(name,dt){
    position(name,dt)
    const before=now()
    const stats=forest.update(camera)
    const cpu=now()-before
    shadows.update(camera)
    optics.render(.0166,true,true)
    return {cpu,stats}
  }
  const capture=name=>render(name,1.27)
  const pixel=new Uint8Array(4)
  const finish=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
  position('bank',1.27)
  forest.update(camera)
  scene.updateMatrixWorld(true)
  await renderer.compileAsync(scene,camera)
  capture('bank')
  finish()
  const root=ground.uniforms.uForestShade.value
  if(root?.image?.width!==(compact?896:1792))throw Error('Incomplete canopy map')
  const hitCount=forest.query(1680,310,20)
  const doorCount=forest.query(0,0,113)
  const configure=n=>{
    forest.setQuality(n)
    lamp.setQuality(n)
    shadows.setQuality(n)
  }
  configure(3)
  capture('near')
  configure(quality)
  capture('near')
  finish()
  function collect(){
    const w=innerWidth,h=innerHeight
    const image=new Uint8Array(w*h*4)
    gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,image)
    return image
  }
  function difference(a,b){
    let count=0
    for(let i=0;i<a.length;i+=4)if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])>16)count++
    return count
  }
  capture('floor')
  const local=collect()
  const slot=ground.uniforms.sNearby
  if(!slot.value||slot.value!==lamp.key.shadow.map.depthTexture)throw Error('Solar texture lost on quality change')
  slot.source=null
  capture('floor')
  const localPixels=difference(local,collect())
  slot.source=lamp.key
  capture('near')
  const tree=collect()
  rig.set(9.64,4.19)
  optics.render(.0166,true,true)
  const windPixels=difference(tree,collect())
  rig.set(22.14,1.27)
  lamp.update(camera.position)
  ceiling.update(camera)
  optics.render(.0166,true,true)
  const daylightPixels=difference(tree,collect())
  for(const x of [8027,8040,-8034,-8001]){
    views.join=[[x,41,1345],[x+36,9,1430],8.92]
    capture('join')
    finish()
  }
  const passes=[]
  if(!quick){
    for(const name of ['bank','near','day','shaft']){
      const cpu=[],elapsed=[],submitted=[]
      for(let j=0;j<44;j++){
        const start=now()
        const {cpu:update}=render(name,1.27+j*.04)
        const end=now()
        finish()
        if(j>=4){
          cpu.push(update)
          elapsed.push(now()-start)
          submitted.push(end-start)
        }
        if(j%4===0)await waitFrame()
      }
      const {active,resident,batches,near,localCasters,localTriangles}=forest.stats
      passes.push({name,active,resident,batches,localCasters,localTriangles,nearTrees:near.total,nearTriangles:near.triangles,
        sceneDraws:renderer.info.render.calls,sceneTriangles:renderer.info.render.triangles,
        updateMs:[pct(cpu,.5),pct(cpu,.95)],submitMs:[pct(submitted,.5),pct(submitted,.95)],
        completeMs:[pct(elapsed,.5),pct(elapsed,.95)]})
    }
  }
  if(!quick){
    const cpu=[],elapsed=[],submit=[],shadow=[],indices=[]
    const hz=compact?30:60
    for(let j=0;j<2*hz+5;j++){
      const z=487-300*j/hz
      const s=1680+31*Math.sin(.006*z)
      views.crossing=[[s,28,z],[s-14,3,z-114],9.11]
      const t=now()
      position('crossing',j/hz)
      const t0=now()
      forest.update(camera)
      const t1=now()
      shadows.update(camera)
      const t2=now()
      optics.render(1/hz,true)
      const t3=now()
      finish()
      const t4=now()
      if(j>=5){
        cpu.push(t1-t0)
        shadow.push(t2-t1)
        elapsed.push(t4-t)
        submit.push(t3-t)
        if(t1-t0>3)indices.push([j,Math.round((t1-t0)*10)/10])
      }
      if(j%4===0)await waitFrame()
    }
    passes.push({name:'crossing',metresPerSecond:300,frames:hz*2,
      updateMs:[pct(cpu,.5),pct(cpu,.95),pct(cpu,1)],
      shadowSubmitMs:[pct(shadow,.5),pct(shadow,.95),pct(shadow,1)],
      submitMs:[pct(submit,.5),pct(submit,.95),pct(submit,1)],
      completeMs:[pct(elapsed,.5),pct(elapsed,.95),pct(elapsed,1)],indices})
  }
  function dispose(){
    forest.dispose()
    forest.dispose()
    const remaining=shadows.scene.children
    return !forest.group.parent&&remaining.length===originalCasters.length
      &&remaining.every((object,i)=>object===originalCasters[i])
      &&ground.uniforms.uForestShade.value===null
  }
  const {trees,stands}=forest.stats
  return {data:{gpu,quality,width:innerWidth,height:innerHeight,trees,stands,
    loadMs,hitCount,doorCount,localPixels,windPixels,daylightPixels,
    reversed:!!renderer.capabilities.reversedDepthBuffer,passes,glError:gl.getError()},capture,dispose}
}
