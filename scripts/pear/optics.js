import * as T from 'three'
import {PEARS} from '/src/pear/index.js'
import {R,toXYZ,upAt} from '/src/base/space.js'

const rel=(a,b)=>Math.round(1e4*a/b)/1e4

// The culling camera selects a level. A second camera holds the actual
// projection fixed while we compare opaque area and untonemapped radiance.
export function measureOptics(renderer,pears,rig,compact){
  const quality=compact?0:2
  const scene=new T.Scene()
  scene.add(pears.group)
  const camera=new T.PerspectiveCamera(13,1,.03,26000)
  const cull=new T.PerspectiveCamera(58,1,.03,26000)
  const clear=renderer.getClearColor(new T.Color()),alpha=renderer.getClearAlpha()
  renderer.setClearColor(0,0)
  const aim=new T.Vector3(),dir=new T.Vector3()
  const angles=[[.03,-.18,1],[1,.31,.55],[-.45,.98,.14]]
  // Verify seated root transforms on both sides of the circumferential seam.
  let frameError=0
  for(const s of [-Math.PI*R+.05,32.,Math.PI*R-.03]){
    pears.reset()
    const base=toXYZ(s,.37,-79.)
    pears.add(base,Math.PI/3,3.3,1)
    pears.commit()
    aim.copy(base).addScaledVector(upAt(s),1.65)
    cull.position.copy(aim)
    cull.position.z+=.71
    cull.lookAt(aim)
    const stats=pears.update(cull)
    if(stats.lod[0]!==1)throw Error('Orchard frame omitted')
    const m=new T.Matrix4()
    pears.group.children[0].getMatrixAt(0,m)
    const up=new T.Vector3().setFromMatrixColumn(m,1)
    const offset=new T.Vector3().setFromMatrixPosition(m)
    frameError=Math.max(frameError,offset.distanceTo(base),up.distanceTo(upAt(s).multiplyScalar(.75)))
    if(m.determinant()<=0)throw Error('Mirrored crown')
  }
  const output=[]
  let wind=0,base=0,duration=0
  for(const [size,src,dst] of [[448,0,1],[144,1,2]]){
    const target=new T.WebGLRenderTarget(size,size,{type:T.FloatType})
    const pixels=new Float32Array(4*size*size)
    const a=[0,0],b=[0,0],byTree=[]
    for(const [variant,spec] of PEARS.entries()){
      const area=[0,0],energy=[0,0]
      pears.reset()
      pears.add(new T.Vector3(),0,spec.height,variant)
      pears.commit()
      if(!variant){
        const union=new T.Box3()
        for(const m of pears.group.children)union.union(m.geometry.boundingBox)
        union.getCenter(aim)
        const threshold=(src?45:14)*(compact?.56:1)
        cull.position.copy(aim)
        cull.position.z+=threshold
        cull.lookAt(aim)
        const stats=pears.update(cull)
        const fade=pears.group.children.map(m=>m.instanceColor.getX(0))
        if(stats.lod[src]!==1||stats.lod[dst]!==1||Math.abs(fade[src]+fade[dst])>.023)
          throw Error('Broken dither transition')
      }
      aim.set(0,spec.height*.5,0)
      for(const angle of angles){
        dir.set(...angle).normalize()
        camera.position.copy(aim).addScaledVector(dir,spec.height*6.82)
        camera.lookAt(aim)
        for(let i=0;i<2;i++){
          const level=i?dst:src
          const dist=[2.44,20.11,64.][level]*(quality?1:.56)
          cull.position.copy(aim).addScaledVector(dir,dist)
          cull.lookAt(aim)
          if(pears.update(cull).lod[level]!==1)throw Error('Unexpected level '+level)
          for(const hour of [7.11,12.31,16.21]){
            rig.set(hour,1.29)
            renderer.setRenderTarget(target)
            renderer.render(scene,camera)
            renderer.readRenderTargetPixels(target,0,0,size,size,pixels)
            if(size===448&&variant===0&&angle===angles[0]&&level===0&&hour===12.31){
              const moved=pixels.slice()
              const initial=performance.now()
              rig.set(hour,4.53)
              renderer.render(scene,camera)
              renderer.readRenderTargetPixels(target,0,0,size,size,moved)
              duration=performance.now()-initial
              for(let k=3;k<pixels.length;k+=4)if(Math.abs(pixels[k]-moved[k])>.55){
                wind++
                if(k<4*size*size*.24)base++
              }
              rig.set(hour,1.29)
            }
            let visible=0,total=0
            for(let k=0;k<pixels.length;k+=4){
              if(pixels[k+3]<.5)continue
              visible++
              total+=.2126*pixels[k]+.7152*pixels[k+1]+.0722*pixels[k+2]
            }
            if(!visible||!Number.isFinite(total)||total<=0)throw Error('Invalid optical field')
            area[i]+=visible
            energy[i]+=total/visible
          }
        }
      }
      for(let i=0;i<2;i++){
        a[i]+=area[i]
        b[i]+=energy[i]
      }
      byTree.push([rel(area[1],area[0]),rel(energy[1],energy[0])])
    }
    renderer.setRenderTarget(null)
    target.dispose()
    output.push({src,dst,area:rel(a[1],a[0]),luma:rel(b[1],b[0]),byTree})
  }
  cull.position.set(0,5.,700.)
  cull.lookAt(0,2,0)
  if(pears.update(cull).draws)throw Error('Distant orchard not culled')
  // Put the tree on a light-only layer and measure just its shadow on a
  // white physical receiver. The branch colour cannot bias this comparison.
  pears.reset()
  pears.add(new T.Vector3())
  cull.position.set(0,2.,2.7)
  cull.lookAt(0,2.,0)
  pears.update(cull)
  for(const mesh of pears.group.children)mesh.layers.set(30)
  const sun=new T.DirectionalLight(0xffffff,3.2)
  sun.position.set(10,12,2)
  sun.castShadow=true
  sun.shadow.camera.layers.enable(30)
  Object.assign(sun.shadow.camera,{left:-7,right:7,top:7,bottom:-7,near:.1,far:40})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.mapSize.set(1024,1024)
  sun.shadow.radius=1.87
  sun.shadow.normalBias=.004
  const receiver=new T.Mesh(new T.PlaneGeometry(14,14),new T.MeshLambertMaterial())
  receiver.rotateX(-Math.PI*.5)
  receiver.receiveShadow=true
  scene.add(receiver,sun,sun.target)
  const observer=new T.OrthographicCamera(-6,6,6,-6,.05,36)
  observer.position.set(0,11,.021)
  observer.lookAt(0,0,0)
  const size=384
  const tile=new T.WebGLRenderTarget(size,size)
  const shadowFrame=()=>{
    const pixels=new Uint8Array(4*size*size)
    renderer.setRenderTarget(tile)
    renderer.render(scene,observer)
    renderer.readRenderTargetPixels(tile,0,0,size,size,pixels)
    renderer.setRenderTarget(null)
    return pixels
  }
  rig.set(12.3,1.41)
  const withTree=shadowFrame()
  rig.set(12.3,4.67)
  const withBreeze=shadowFrame()
  pears.group.visible=false
  const bare=shadowFrame()
  let shadowPixels=0,penumbra=0,shadowWind=0
  for(let i=0;i<bare.length;i+=4){
    const drop=bare[i]-withTree[i]
    if(drop>23)shadowPixels++
    if(drop>51&&drop<137)penumbra++
    if(Math.abs(withBreeze[i]-withTree[i])>29)shadowWind++
  }
  pears.group.visible=true
  receiver.geometry.dispose()
  receiver.material.dispose()
  sun.shadow.dispose()
  tile.dispose()
  pears.reset()
  pears.group.removeFromParent()
  renderer.setClearColor(clear,alpha)
  return {levels:output,wind,base,duration,frameError,shadowPixels,penumbra,shadowWind}
}
