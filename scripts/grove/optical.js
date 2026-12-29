import * as T from 'three'
import {GROVE,TRAINED} from '/src/grove/index.js'

const ratio=(n,d)=>Math.round(10000*n/d)/10000

// Keep apparent size fixed while the culling camera chooses each detail
// level. This separates the coverage of each representation from distance,
// exposure and the peripheral scattering of a particular weather frame.
export function opticalChecks(renderer,scene,grove,shadows,rig,ground,sill,compact){
  const size=176
  const target=new T.WebGLRenderTarget(size,size,{type:T.FloatType})
  const renderCamera=new T.PerspectiveCamera(12,1,.03,26000)
  const cullingCamera=new T.PerspectiveCamera(58,1,.03,26000)
  const pixels=()=>{
    const buffer=new Float32Array(4*size*size)
    renderer.setRenderTarget(target)
    renderer.render(scene,renderCamera)
    renderer.readRenderTargetPixels(target,0,0,size,size,buffer)
    renderer.setRenderTarget(null)
    return buffer
  }
  const projected=fov=>{
    renderCamera.fov=fov
    renderCamera.updateProjectionMatrix()
    const image=pixels()
    let count=0,light=0
    for(let p=0;p<image.length;p+=4){
      if(image[p+3]<.5)continue
      count++
      light+=image[p]*.2126+image[p+1]*.7152+image[p+2]*.0722
    }
    if(!Number.isFinite(light)||!count||light<=0)throw Error('Empty or invalid canopy')
    return [count,light/count]
  }
  const direction=new T.Vector3(),focus=new T.Vector3()
  const savedColour=renderer.getClearColor(new T.Color())
  const savedAlpha=renderer.getClearAlpha()
  renderer.setClearColor(0,0)
  sill.visible=false
  scene.background=null
  const aims=[[.12,-.15,1],[.33,.31,.91],[.45,1,.05]]
  const coverage=[0,0,0,0],energy=[0,0,0,0]
  const trained={}
  let minCoverage=1,maxCoverage=1
  ground.visible=false
  const inventory=['plane','pine','willow','pear'].flatMap(name=>[name+'0',name+'1'])
  for(const key of [...inventory,...Object.keys(TRAINED)]){
    const name=key.slice(0,-1),variant=Number(key.slice(-1))
    const street=Object.hasOwn(TRAINED,key)
    const area=street?[0,0,0]:coverage,lightSum=street?[0,0,0]:energy
    const farArea=[0,0,0],farEnergy=[0,0,0]
    const height=GROVE[name].height
    grove.reset()
    grove.add(name,new T.Vector3(),new T.Quaternion(),1,variant)
    grove.commit()
    focus.set(0,height*.5,0)
    for(const axis of aims){
      direction.set(...axis).normalize()
      renderCamera.position.copy(focus).addScaledVector(direction,height*7)
      renderCamera.lookAt(focus)
      let reference=0
      for(let level=0;level<area.length;level++){
        const distance=level<2?height*[1,4][level]*(compact?.54:1)
          :level===2?(compact?183:262):953
        cullingCamera.position.copy(focus).addScaledVector(direction,distance)
        cullingCamera.lookAt(focus)
        const stats=grove.update(cullingCamera)
        if(stats.lod[level]!==1||stats.submitted!==1)throw Error('Unmatched level '+level+' on '+name)
        for(const hour of [6.38,9.3,12,15.5]){
          rig.set(hour,2.2)
          rig.uniforms.uExtinction.value=0
          shadows.update(cullingCamera,true)
          const [count,light]=projected(12)
          if(!level)reference=count
          minCoverage=Math.min(minCoverage,count/reference)
          maxCoverage=Math.max(maxCoverage,count/reference)
          area[level]+=count
          lightSum[level]+=light
          if(street){
            // The narrowest garden pear on a far river bend can be just
            // 23 pixels high. Hold the direction and change the footprint.
            const [tiny,flux]=projected(360/Math.PI*Math.atan(size/(2*7*23)))
            farArea[level]+=tiny
            farEnergy[level]+=flux
          }
        }
      }
    }
    if(street)trained[key]={
      area:area.map(v=>ratio(v,area[0])),luma:lightSum.map(v=>ratio(v,lightSum[0])),
      across:farArea.map(v=>ratio(v,farArea[0])),response:farEnergy.map(v=>ratio(v,farEnergy[0]))
    }
  }

  // Isolate one actual alpha-tested caster over an empty receiver. Removing
  // the plant must clear its entire shadow, including its filtered edge.
  grove.reset()
  grove.add('plane',new T.Vector3())
  grove.commit()
  grove.group.visible=false
  ground.visible=true
  ground.material.uniforms.uCheck.value=1
  renderCamera.position.set(0,27,8)
  renderCamera.lookAt(0,0,1)
  renderCamera.fov=53
  renderCamera.updateProjectionMatrix()
  rig.set(11.7,1.2)
  grove.update(renderCamera)
  shadows.update(renderCamera,true)
  const withTree=pixels()
  // This placement is outside the detailed branch-caster reach even
  // on the highest tier. Keep the light and the actual receiver fixed.
  cullingCamera.position.set(0,193,2)
  cullingCamera.lookAt(0,5,0)
  grove.update(cullingCamera)
  shadows.update(cullingCamera,true)
  const fromAbove=pixels()
  grove.reset()
  shadows.update(cullingCamera,true)
  const fromAboveClear=pixels()
  shadows.update(renderCamera,true)
  const without=pixels()
  let removedShadow=0,penumbra=0,upperShadow=0,upperPenumbra=0
  for(let i=0;i<withTree.length;i+=4){
    const delta=without[i]-withTree[i]
    if(delta>.10)removedShadow++
    if(delta>.20&&delta<.78)penumbra++
    const far=fromAboveClear[i]-fromAbove[i]
    if(far>.10)upperShadow++
    if(far>.20&&far<.78)upperPenumbra++
  }
  target.dispose()
  grove.group.visible=sill.visible=true
  ground.material.uniforms.uCheck.value=0
  renderer.setClearColor(savedColour,savedAlpha)
  return {
    coverageByLevel:coverage.map(v=>ratio(v,coverage[0])),
    linearLumaByLevel:energy.map(v=>ratio(v,energy[0])),
    coverageRange:[ratio(minCoverage,1),ratio(maxCoverage,1)],
    removedShadow,penumbra,upperShadow,upperPenumbra,trained
  }
}
