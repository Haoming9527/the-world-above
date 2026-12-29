/** Browser half of profile.mjs. This diagnostic scene stays outside the app. */
import * as T from 'three'
import {measureOptics} from './optics.js'
import {createPears} from '/src/pear/index.js'
import {attachLocalSun} from '/src/forest/ground.js'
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
import {createRiver} from '/src/river/index.js'

const now=()=>performance.now()
const waitFrame=()=>new Promise(resolve=>requestAnimationFrame(resolve))
const pct=(arr,p)=>{
  const ranked=arr.slice().sort((a,b)=>a-b)
  return Math.round(ranked[Math.floor((ranked.length-1)*p)]*1000)/1000
}

export async function profile({compact,quick,logDepth,compare}){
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
  const ceiling=firmament(scene,rig,survey)
  shadows.register(ground.group)
  shadows.register(city.group)
  const [river]=await Promise.all([
    createRiver({renderer,rig,survey,clouds,landMap:ground.uniforms.uLand.value,shadowGLSL,shadowUniforms:shadows.uniforms}),
    ground.detail(renderer,true)
  ])
  optics.river=river
  const detach=attachLocalSun(ground.uniforms,lamp,renderer)
  const before=shadows.scene.children.length,start=now()
  const pears=await createPears(assets,rig,{quality,clouds,shadows})
  const loadMs=Math.round(now()-start)
  const opticsTest=measureOptics(renderer,pears,rig,compact)
  scene.add(pears.group)
  const s0=32,z0=-80
  const site=(x,z)=>toXYZ(x+s0,survey.height(x+s0,z+z0),z+z0)
  pears.add(site(0,0))
  for(let j=0;j<5;j++)for(let i=0;i<5;i++){
    const k=i+5*j
    const size=2.63+2.15*(.5+.5*Math.sin(k*234.171))
    const variant=1+k%3
    const x=7.72*(i-2)+.241*Math.cos(k)
    const z=-7.15-6.38*j+.23*Math.sin(k)
    pears.add(site(x,z),k*2.399,size,variant)
  }
  pears.commit()
  const sprigs=pears.group.children[0].material.uniforms.sprigs.value
  if(sprigs.image.width!==(compact?640:1280))throw Error('Sprite resolution mismatch')
  const views={
    dawn:[[2.6,1.63,6.26],[.05,2.713,0],6.53],
    hero:[[-1.75,1.621,6.48],[0,2.764,0],9.92],
    side:[[3.63,1.61,3.97],[0,2.61,0],14.89],
    cut:[[.13,1.647,1.441],[.027,1.45,.65],13.68],
    root:[[-.341,.83,1.14],[0,.411,0],15.46],
    graft:[[.115,1.637,1.194],[.026,1.356,.635],15.14],
    wound:[[1.218,1.674,-.166],[.731,1.592,-.046],12.84],
    cleft:[[1.211,1.92,-.05],[.731,1.593,-.046],15.42],
    flowers:[[.777,1.685,2.74],[.756,1.67,2.486],13.13],
    blooms:[[.34,1.877,2.631],[.438,1.794,2.44],10.42],
    petal:[[.787,1.689,2.609],[.75,1.67,2.49],14.41],
    branch:[[.39,1.69,3.14],[.56,1.798,2.04],16.12],
    limb:[[1.7,1.84,2.03],[1.48,1.96,1.74],12.14],
    east:[[1.51,1.62,-.073],[.734,1.593,-.046],11.07],
    eastWide:[[2.14,1.62,-.386],[.732,1.591,-.046],9.26],
    front:[[.02,1.619,1.674],[.051,1.7,.551],15.41],
    under:[[-.42,1.63,.98],[.023,2.51,.391],14.26],
    back:[[-.499,1.627,-1.763],[.01,1.952,-.21],7.46],
    path:[[1.91,1.614,1.73],[.49,1.71,.301],11.33],
    row:[[-5.8,1.629,-4.64],[2.6,2.02,-19.33],8.22],
    canopy:[[8.1,6.45,1.11],[3.21,1.71,-13.79],10.36],
    district:[[-13,53.33,23.88],[0,2.45,-16],11.22],
    night:[[-2.01,1.66,4.77],[0,2.35,0],21.56],
    floor:[[-.33,2.637,2.4],[.03,.066,0],10.58],
    near:[[-1.48,1.61,3.79],[.26,2.68,.38],9.64]
  }
  function at([s,h,z]){
    return toXYZ(s+s0,h+survey.height(s0,z0),z+z0)
  }
  function position(name,dt){
    const [v,target,hour]=views[name]
    const [s,h,z]=v
    camera.position.copy(at([s+Math.sin(dt-1.27)*.12,h,z+(Math.cos(dt-1.27)-1)*.07]))
    upAt(s+s0,camera.up)
    camera.lookAt(at(target))
    rig.set(hour,dt)
    lamp.update(camera.position)
    scene.background=rig.uniforms.uAir.value
    ceiling.update()
    ground.updateLOD(camera.position)
    city.update(camera)
  }
  function render(name,dt){
    position(name,dt)
    const before=now()
    const stats=pears.update(camera)
    const cpu=now()-before
    shadows.update(camera)
    optics.render(.0166,true,true)
    return {cpu,stats}
  }
  const capture=name=>render(name,1.27)
  const pixel=new Uint8Array(4)
  const finish=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
  position('hero',1.27)
  pears.update(camera)
  scene.updateMatrixWorld(true)
  await renderer.compileAsync(scene,camera)
  capture('hero')
  finish()
  const configure=n=>{
    pears.setQuality(n)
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
  ceiling.update()
  optics.render(.0166,true,true)
  const daylightPixels=difference(tree,collect())
  const passes=[]
  if(compare){
    const casters=pears.group.children.filter(m=>m.castShadow)
    for(const name of ['hero','flowers','graft','row']){
      const timings=[[],[],[]]
      for(let j=0;j<33;j++){
        const time=1.27+.03*j
        for(let i=0;i<3;i++){
          const choice=(i+j)%3
          pears.group.visible=choice!==0
          for(const m of casters)m.castShadow=choice===2
          const start=now()
          render(name,time)
          finish()
          if(j>=5)timings[choice].push(now()-start)
        }
        if(j%4===1)await waitFrame()
      }
      pears.group.visible=true
      for(const m of casters)m.castShadow=true
      passes.push({name,baseMs:timings.map(group=>pct(group,.5)),p95:timings.map(group=>pct(group,.95))})
    }
  }
  if(!quick){
    for(const name of ['hero','flowers','row','district']){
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
      const {draws,triangles,submitted:instances,lod}=pears.stats
      passes.push({name,draws,triangles,instances,lod:lod.slice(),
        sceneDraws:renderer.info.render.calls,sceneTriangles:renderer.info.render.triangles,
        updateMs:[pct(cpu,.5),pct(cpu,.95)],submitMs:[pct(submitted,.5),pct(submitted,.95)],
        completeMs:[pct(elapsed,.5),pct(elapsed,.95)]})
    }
  }
  function dispose(){
    pears.dispose()
    pears.dispose()
    detach()
    return !pears.group.children.length&&shadows.scene.children.length===before
  }
  return {data:{gpu,quality,width:innerWidth,height:innerHeight,trees:pears.stats.total,
    loadMs,opticsTest,localPixels,windPixels,daylightPixels,reversed:!!renderer.capabilities.reversedDepthBuffer,
    passes,glError:gl.getError()},capture,dispose}
}
