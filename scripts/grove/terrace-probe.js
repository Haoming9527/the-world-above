import * as T from 'three'
import {getRenderer,hdrTarget} from '../../src/view/film.js'
import {lightRig} from '../../src/base/day.js'
import {createGrove} from '../../src/grove/index.js'
import {streetShadow} from '../../src/light/blocks.js'

const bearings=[[.08,.15,1],[.93,.27,.34],[-.4,.38,-1],[.36,1,.04],[-.8,.02,.17],[.3,.66,-.58]]
const hours=[6.31,9.437,12,16.52,21.1]
const phases=[[-.375,-.125],[.125,-.375],[.375,.125],[-.125,.375]]

export async function measureShrubs(){
  const r=getRenderer(document.querySelector('canvas')),gl=r.getContext()
  const rig=lightRig(),scene=new T.Scene(),centre=new T.Vector3(0,.9,0)
  const camera=new T.PerspectiveCamera(58,1,.03,26000)
  const film=new T.PerspectiveCamera(58,1,.03,26000)
  const size=152
  const black=new Uint16Array(size*size*4),white=new Uint16Array(black.length)
  const val=T.DataUtils.fromHalfFloat
  // Move the culling camera and real shadow receiver. Hold the measuring
  // camera at a fixed distance so perspective is identical across levels.
  function point(aim,d){
    camera.position.copy(centre).addScaledVector(aim,d)
    camera.lookAt(centre)
    film.position.copy(centre).addScaledVector(aim,12)
    film.lookAt(centre)
  }
  function measure(target,span,x=0,y=0){
    film.fov=360/Math.PI*Math.atan(.5*size*1.8/(span*12))
    film.setViewOffset(size,size,x,y,size,size)
    r.setRenderTarget(target)
    for(const image of [black,white]){
      r.setClearColor(image===black?0:0xffffff,1)
      r.render(scene,film)
      r.readRenderTargetPixels(target,0,0,size,size,image)
    }
    r.setRenderTarget(null)
    let area=0,red=0,green=0,blue=0,top=0,shade=0
    for(let i=0;i<black.length;i+=4){
      if(white[i]===0x3c00&&black[i]===0)continue
      const a=val(black[i]),b=val(black[i+1]),c=val(black[i+2])
      // The difference between the clears is the uncovered fraction.
      const f=Math.min(1,Math.max(0,1+a-val(white[i])))
      area+=f;red+=a;green+=b;blue+=c
      const e=b*.7152+a*.2126+c*.0722
      if(i>=black.length/2)top+=e;else shade+=e
    }
    return {area,red,green,blue,top,shade}
  }
  const rows=[],passes=[]
  for(const quality of [2,0]){
    const compact=!quality
    const target=hdrTarget(r,size,size,compact?0:4)
    if(target.texture.type!==T.HalfFloatType)throw Error('Need an HDR rendering target')
    const shadows=streetShadow(r,rig,quality)
    const grove=await createGrove({compact},rig,{quality,shadows})
    scene.add(grove.group)
    for(const variant of [0,1])for(const comparison of [false,true]){
      grove.reset()
      // The comparison is the stock 72-triangle sprig with its ordinary
      // numeric reach extended just to keep it available in the same shot.
      const yaw=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),variant ? .742 : 0)
      grove.add('shrub',new T.Vector3(),yaw,1,variant,1,comparison?15:'border',0,null,0)
      grove.commit()
      const setup={quality,variant,samples:target.samples}
      for(const axis of bearings){
        const aim=new T.Vector3(...axis).normalize()
        for(const d of comparison?[268]:[2,9,27,268]){
          point(aim,d)
          grove.setQuality(quality)
          grove.update(camera)
          const level=grove.stats.lod.findIndex(n=>n===1)
          if(grove.stats.submitted!==1)throw Error('Expected one shrub at distance '+d)
          for(const hour of hours){
            rig.set(hour,6.74167);rig.uniforms.uExtinction.value=0
            shadows.update(camera,true)
            for(const span of d===2?[106,60]:d===268?[60,18,5,2.7]:[60]){
              const record={...setup,comparison,axis,d,level,hour,span,casters:grove.stats.street}
              const offsets=span<6?phases:[[0,0]]
              for(const [x,y] of offsets){
                const m=measure(target,span,x,y)
                for(const [k,v] of Object.entries(m))record[k]=(record[k]??0)+v/offsets.length
              }
              rows.push(record)
            }
          }
        }
      }
      if(comparison)continue
      // Let the wind and azimuth advance as the two surfaces exchange
      // samples. The film holds 26 pixels per shrub to remove size change.
      for(const hour of [6.31,12]){
        const frames=[]
        for(let i=0;i<=48;i++){
          const t=i/48,d=compact?24+23*t:44+44*t
          const angle=t*.48-.24
          point(new T.Vector3(Math.sin(angle),.24,Math.cos(angle)).normalize(),d)
          rig.set(hour,6.74167+i/60);rig.uniforms.uExtinction.value=0
          const stats=grove.update(camera)
          shadows.update(camera,true)
          frames.push({d,lod:[...stats.lod],...measure(target,26)})
        }
        passes.push({...setup,hour,frames})
      }
    }
    scene.remove(grove.group);grove.dispose();target.dispose();shadows.target.dispose()
  }
  const ext=gl.getExtension('WEBGL_debug_renderer_info')
  return {gpu:gl.getParameter(ext?.UNMASKED_RENDERER_WEBGL??gl.RENDERER),error:gl.getError(),rows,passes}
}
