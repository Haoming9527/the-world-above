// An isolated lighting stand. Keep its illumination and exposure identical
// across texture tiers, including the lighting of the moving tap and drawer.
import * as T from 'three'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
import {assets} from '../../src/base/assets.js'
import {createKitchen} from '../../src/kitchen/index.js'
import {batchRoom} from '../../src/light/batch.js'
import {box} from '../../src/base/form.js'

export async function study(compact,meter){
  const depot=assets(()=>{},compact)
  const scene=new T.Scene()
  const camera=new T.PerspectiveCamera(55,1,.012,23)
  const renderer=new T.WebGLRenderer({antialias:true})
  const measure=meter?.(renderer)
  document.body.appendChild(renderer.domElement)
  renderer.toneMapping=T.AgXToneMapping
  renderer.toneMappingExposure=1.15
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  const gl=renderer.getContext()
  const kitchen=await createKitchen(depot)
  scene.add(kitchen.group)
  box(scene,depot.surface('floor'),[0,-.05,2.5],[9,.1,7])
  box(scene,depot.surface('plaster'),[0,1.7,-.05],[9,4,.1])
  await depot.ready()
  batchRoom(kitchen.group)
  const env=new T.PMREMGenerator(renderer).fromScene(new RoomEnvironment(),.024)
  scene.environment=env.texture
  scene.environmentIntensity=.58
  const sun=new T.DirectionalLight(0xffe1ba,2.3)
  sun.position.set(-4.5,4.8,3.8)
  sun.target.position.set(0,1,.2)
  sun.castShadow=true
  sun.shadow.mapSize.set(2048,2048)
  Object.assign(sun.shadow.camera,{left:-2,right:2,bottom:-2,top:2,near:2,far:12})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.normalBias=.00094
  sun.shadow.bias=-.000018
  sun.shadow.radius=3
  scene.add(sun,sun.target,new T.HemisphereLight(0xc4ddff,0x95745d,.75))
  await renderer.compileAsync(scene,camera)
  function draw({eye,target,size,fov,water=false,drawer=false}){
    const [w,h]=size
    camera.aspect=w/h
    camera.fov=fov
    camera.position.set(...eye)
    camera.lookAt(...target)
    camera.updateProjectionMatrix()
    renderer.setSize(w,h)
    // Start each pose at rest to compare the same water and drawer states.
    for(let j=0;j<=30;j++)kitchen.update(j/30,water,drawer)
    renderer.render(scene,camera)
    if(Math.abs(kitchen.drawer.z-(drawer?.945:.61))>.0001)throw Error('Wrong drawer state')
    if(gl.getError()!==gl.NO_ERROR)throw Error('WebGL error')
    return {image:renderer.domElement.toDataURL('image/png'),
      calls:renderer.info.render.calls,triangles:renderer.info.render.triangles}
  }
  return {draw,measure:()=>measure([kitchen.group],'kitchen')}
}
