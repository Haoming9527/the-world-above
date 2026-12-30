import {seedBank} from '../riparian/west.js'
import {loadBinary} from '../base/binary.js';
import * as T from 'three'
import {gunzipSync} from 'three/addons/libs/fflate.module.js'
import {makeNear} from './nursery.js'
import {attachLocalSun} from './ground.js'
import {expand,readPlan} from './plan.js'
import {raster} from '../land/survey.js'
import {makeStands} from './stands.js'
import {crownLayers} from './crowns.js'
import {localBranches} from './local.js'
import {stream,nearby} from './stream.js'

export {forestShadeGLSL,localSunUniforms,localSunGLSL} from './ground.js'

async function occupancy(loader,compact){
  const bytes=await loadBinary(loader.manager,'/forest/plots.bin')
  let plots
  if(typeof DecompressionStream!=='undefined'){
    const pipe=new Response(bytes).body.pipeThrough(new DecompressionStream('gzip'))
    plots=new Uint8Array(await new Response(pipe).arrayBuffer())
  }else plots=gunzipSync(new Uint8Array(bytes))
  plots=readPlan(plots)
  seedBank(plots)
  if(typeof Worker!=='undefined'){
    let worker
    try{
      worker=new Worker(new URL('./survey.worker.js',import.meta.url),{type:'module'})
      return await new Promise((resolve,reject)=>{
        worker.onmessage=e=>resolve(e.data)
        worker.onerror=e=>{e.preventDefault();reject(e.error)}
        worker.onmessageerror=reject
        worker.postMessage({plots,compact})
      })
    }catch{ /* A restricted browser can still expand the plan locally. */ }
    finally{worker?.terminate()}
  }
  return expand(plots,compact)
}

// The spare channel is a planar texture atlas for the litter scan. Pad
// each image by wrapping its edge, including through the mip range.
function layLitter({density,mw},maps){
  if(!maps)return
  const channel=(map,c,startX,startY)=>{
    const {w,h,data}=map
    for(let y=-32;y<h+32;y++){
      let i=((startY+y)*mw+startX-32)*4+3
      const row=(y+h)%h*w
      for(let x=-32;x<w+32;x++,i+=4)density[i]=data[4*(row+(x+w)%w)+c]
    }
  }
  channel(maps[0],0,32,32)
  channel(maps[0],1,928,32)
  channel(maps[0],2,32,1056)
  channel(maps[1],0,928,1056)
  channel(maps[1],1,1344,1056)
}

function rootMap({density,mw,mh}){
  const map=new T.DataTexture(density,mw,mh,T.RGBAFormat)
  map.name='Woodland • stem positions • ©swisstopo'
  map.wrapS=T.RepeatWrapping
  map.minFilter=T.LinearMipmapLinearFilter
  map.magFilter=T.LinearFilter
  map.generateMipmaps=true
  map.needsUpdate=true
  return map
}

export async function createForest({grove,survey,ground,rig,assets={},clouds,shadows,quality,sun,renderer}){
  const compact=!!assets.compact
  const loader=assets.loader||new T.TextureLoader()
  quality??=compact?0:2
  const bands={value:new T.Vector4()},range=[0,1]
  const [plan,stands,irradiance,layer,litter]=await Promise.all([
    occupancy(loader,compact),
    loader.loadAsync('/forest/stands.webp'),
    loader.loadAsync('/forest/irradiance.webp'),
    makeNear({source:grove,assets,rig,clouds,shadows,quality,range}),
    compact?null:Promise.all([raster('/forest/litter.webp'),raster('/forest/litter-n.webp')])
  ])
  stands.name='Woodland • pigment and leaf coverage'
  irradiance.name='Woodland • sun transfer'
  stands.flipY=irradiance.flipY=false
  stands.colorSpace=T.SRGBColorSpace
  layLitter(plan,litter)
  const root=rootMap(plan)
  const detach=attachLocalSun(ground?.uniforms,sun,renderer)
  const slot=ground?.uniforms?.uForestShade
  if(slot)slot.value=root
  const far=makeStands({plan,irradiance,stands,rig,survey,clouds,bands,grove})
  const crowns=crownLayers({grove,rig,clouds,shadows,bands,survey})
  const travel=stream({plan,survey,shadows,layer,crowns,bands,range,quality})
  const group=new T.Group()
  group.name='The orchard valleys • ©swisstopo'
  const local=localBranches({grove,layer,shadows,sun,stats:travel.stats})
  group.add(layer.group,crowns.group,far.group,local.group)
  function update(camera){
    const stats=travel.update(camera)
    local.update(camera)
    return stats
  }
  let disposed=false
  function dispose(){
    if(disposed)return
    disposed=true
    if(slot?.value===root)slot.value=null
    detach()
    local.dispose()
    travel.dispose()
    far.dispose()
    root.dispose()
    stands.dispose()
    irradiance.dispose()
    group.clear()
    group.removeFromParent()
  }
  return {group,stats:travel.stats,update,setQuality:travel.setQuality,
          query:nearby(plan.plots),dispose}
}
