import * as T from 'three'
import {clamp,mod,smooth} from '../base/space.js'
import {decodeGrove} from '../grove/decode.js'
import {tissueMaterials} from './snyderLight.js'
import {transmissionDepth} from '../optics/transmission.js'

export const SNYDER=Object.freeze({
  flower:[.119,1.244,.186],
  anthers:[.11914,1.2471,.18939],
  eye:[.168,1.376,.403],
  tie:[.006,1.427,.018],
  radius:.312,stem:.0041,height:1.609,
  vertical:16,horizontal:25
})
const F=new T.Vector3(...SNYDER.flower)
const N=new T.Vector3(.034,.674,.738).normalize()
const W=new T.Vector3().crossVectors(N,new T.Vector3(1,0,0)).normalize()
const U=new T.Vector3().crossVectors(W,N).normalize()
const plane=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(U,W,N))
const angle=new T.Euler(),local=new T.Quaternion()

// A very small, directional receiver. At the normal orchard shadow
// spacing a pollen sac would be under a tenth of a texel. A second
// orthographic light resolves the cluster once it can be inspected.
function depthOfCalyx(renderer,shared,units){
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-.049,.049,.049,-.049,.006,.32)
  const receiver=new T.Vector3(),light=new T.Vector3(),colour=new T.Color()
  const casters=[]
  for(const unit of units){
    if(unit.part===3)continue
    const mesh=new T.Mesh(unit.mesh.geometry,unit.paint.imprint)
    mesh.frustumCulled=false
    mesh.matrixAutoUpdate=false
    scene.add(mesh)
    casters.push({mesh,unit})
  }
  const {uPetalView,uPetalDepth,uPetalStep,uPetalAmount}=shared
  let target=null
  function update(group,weight,level){
    uPetalAmount.value=renderer?weight:0
    if(!renderer||weight<.001)return
    const n=[384,512,768,1024][level]
    if(!target){
      target=new T.WebGLRenderTarget(n,n,{generateMipmaps:false,minFilter:T.NearestFilter,magFilter:T.NearestFilter})
      target.texture.name='Snyder · depth and transmission'
      uPetalDepth.value=target.texture
    }
    if(target.width!==n)target.setSize(n,n)
    uPetalStep.value=1.358/n
    for(const {mesh,unit} of casters){
      mesh.visible=unit.mesh.visible
      if(mesh.visible)mesh.matrix.copy(unit.mesh.matrixWorld)
    }
    receiver.copy(F).add(shared.uBreeze.value).applyMatrix4(group.matrixWorld)
    light.subVectors(shared.uAperture.value,receiver).normalize()
    camera.position.copy(receiver).addScaledVector(light,.149)
    camera.up.set(1.,0.,0.)
    camera.lookAt(receiver)
    camera.updateMatrixWorld()
    uPetalView.value.copy(camera.matrixWorldInverse)
    const previous=renderer.getRenderTarget()
    const face=renderer.getActiveCubeFace(),mip=renderer.getActiveMipmapLevel()
    const alpha=renderer.getClearAlpha()
    renderer.getClearColor(colour)
    try{
      renderer.setRenderTarget(target)
      renderer.setClearColor(0,0)
      renderer.clear(true,true,false)
      renderer.render(scene,camera)
    }finally{
      renderer.setRenderTarget(previous,face,mip)
      renderer.setClearColor(colour,alpha)
    }
  }
  // Compile against the real branch geometry. The private receiver
  // remains unallocated until the flower is within inspection range.
  const prepare=()=>renderer?.compile(casters[0].mesh,camera,scene)
  return {update,prepare,dispose(){target?.dispose();uPetalDepth.value=null;scene.clear()}}
}

// A brief forage visit with a long interval out of sight. The bee settles
// its feet into the flower and folds its wings before reaching the anthers.
function visit(bee,t,h,u,visible){
  const moment=mod(t,47.386)
  bee.visible=visible&&h>7.093&&h<17.63&&moment>8.32&&moment<14.23
  const wing=u.uWing,turn=u.uWingAngle
  if(!bee.visible)return
  const first=1.-smooth(8.46,10.71,moment),last=smooth(12.83,14.21,moment)
  const rise=first+last
  const hover=1.-smooth(8.3,10.63,moment)+smooth(12.81,14.17,moment)
  const v=moment
  const x=-6.142-.283*Math.sin(v*8.61)-first*(89.+104.*first)+last*(136.+90.*last)
  const y=-2.05+.63*Math.sin(v*5.87)+hover*(21.82+9.*Math.sin(6.4*v))
  const z=7.024+.129*Math.sin(v*6.83)+rise*(57.+12.*Math.sin(7.1*v))
  bee.position.copy(F).add(u.uBreeze.value)
    .addScaledVector(U,x*.001).addScaledVector(W,y*.001).addScaledVector(N,z*.001)
  const diving=Math.sin(v*8.17)
  angle.set(.116*Math.sin(v*6.9),.169+.086*diving-.581*last,.31+.156*Math.sin(v*5.69))
  bee.quaternion.copy(plane).multiply(local.setFromEuler(angle))
  wing.value=1.-smooth(10.48,10.89,v)+smooth(12.64,12.969,v)
  turn.value=wing.value*(1.048+.442*Math.sin(v*193.1))+.042
}

export async function createSnyder(depot,rig,{pears,renderer,quality=depot.compact?0:2,clouds,shadows}={}){
  const loader=depot.loader||new T.TextureLoader()
  const files=new T.FileLoader(loader.manager).setResponseType('arraybuffer')
  const orchard=pears?.group.children[0]?.material.uniforms
  const textures=[]
  async function map(name,srgb=false){
    const image=await loader.loadAsync(name)
    image.flipY=false
    image.anisotropy=depot.compact?2:4
    if(srgb)image.colorSpace=T.SRGBColorSpace
    textures.push(image)
    return {value:image}
  }
  const [library,wood,woodFinish,sprigs,sprigFinish,uSilk,uLamina]=await Promise.all([
    files.loadAsync('/snyder/shoot.bin').then(decodeGrove),
    orchard?.wood??map('/pear/orchard.webp',true),
    orchard?.woodFinish??map('/pear/orchard-nr.jpg'),
    orchard?.sprigs??map('/pear/spurs.webp',true),
    orchard?.sprigFinish??map('/pear/spurs-nr.webp'),
    map('/snyder/silk.webp'),map('/snyder/lamina.webp')
  ])
  const shared={
    ...rig.uniforms,...clouds?.shadowUniforms,...shadows?.uniforms,
    wood,woodFinish,sprigs,sprigFinish,uSilk,uLamina,
    uPetalView:{value:new T.Matrix4()},uPetalDepth:{value:null},uPetalStep:{value:0},
    uPetalAmount:{value:0},uBreeze:{value:new T.Vector3()},uOpening:{value:1},
    uWing:{value:0},uWingAngle:{value:0},uClock:rig.uniforms.uTime
  }
  const group=new T.Group(),bee=new T.Group()
  group.name='East bank 07 • Snyder 47'
  bee.name='Red mason bee'
  group.add(bee)
  const units=[]
  function unit(name,l,part,parent){
    const shape=library.get(name+'0-'+l)
    const paint=tissueMaterials(shared,part,clouds,shadows)
    const mesh=new T.Mesh(shape,paint.material)
    mesh.name=['Snyder • first-year whip','Snyder • first blossom','Osmia • female','Osmia • wings'][part]
    if(part===0)mesh.position.y=.8
    if(part===1)mesh.position.copy(F)
    mesh.customDepthMaterial=paint.depth
    mesh.castShadow=part<2
    mesh.receiveShadow=true
    mesh.visible=false
    mesh.renderOrder=part===3?3:1
    parent.add(mesh)
    const piece={mesh,paint,part,triangles:shape.index.count/3}
    units.push(piece)
    return piece
  }
  const levels=[0,1,2].map(l=>[unit('cane',l,0,group),unit('spur',l,1,group)])
  const visitor=[unit('mason',0,2,bee),unit('membrane',0,3,bee)]
  const wingDistance=transmissionDepth(visitor[1].mesh)
  const close=depthOfCalyx(renderer,shared,units)
  const stats={draws:0,triangles:0,shadowSize:0,visiting:false,wing:0,range:0}
  const p=new T.Vector3(),eye=new T.Vector3()
  let disposed=false
  const scales=[.62,.81,1.,1.271]
  function setQuality(k){quality=clamp(Math.round(k),0,3)}
  function show(list,alpha){
    for(const item of list){
      const {mesh,paint,triangles}=item
      mesh.visible=Math.abs(alpha)>.0001
      paint.uHold.value=alpha
      if(mesh.visible){stats.draws++;stats.triangles+=triangles}
    }
  }
  function update(camera){
    if(disposed)return stats
    group.updateWorldMatrix(true,false)
    p.copy(F).applyMatrix4(group.matrixWorld)
    eye.setFromMatrixPosition(camera.matrixWorld)
    const actual=stats.range=eye.distanceTo(p)
    const lens=clamp(.55*camera.projectionMatrix.elements[5],.753,2.72)*scales[quality]
    const d=actual/lens
    stats.draws=stats.triangles=stats.shadowSize=0
    stats.visiting=false
    stats.wing=0
    group.visible=d<126.
    if(!group.visible)return stats
    const t=shared.uClock.value,h=shared.uHour.value
    const a=1.126*t+.381
    const push=Math.sin(a)+.47*Math.sin(1.66*a+.84*t)+.22*Math.sin(2.32*a+2.03*t)
    shared.uBreeze.value.set(.000579*push,.000165*Math.sin(2.38*t),-.000436*push)
    shared.uOpening.value=smooth(5.23,8.83,h)
    const near=smooth(2.87,3.74,d),mid=smooth(13.63,17.25,d)
    show(levels[0],1.-near)
    show(levels[1],near<1.?-near:1.-mid)
    show(levels[2],mid<1.?-mid:1.-smooth(102.,126.,d))
    visit(bee,t,h,shared,d<6.31)
    show(visitor,bee.visible?1.:0.)
    stats.visiting=bee.visible
    stats.wing=bee.visible?shared.uWing.value:0
    wingDistance.visible=quality>0&&actual<3.9
    if(bee.visible&&wingDistance.visible){
      stats.draws++
      stats.triangles+=visitor[1].triangles
    }
    group.updateMatrixWorld(true)
    const degree=(1.-smooth(.72,1.42,d))*(1.-shared.uNight.value)
    close.update(group,degree,quality)
    if(shared.uPetalAmount.value>.001)stats.shadowSize=shared.uPetalDepth.value.image.width
    return stats
  }
  function dispose(){
    if(disposed)return
    disposed=true
    close.dispose()
    wingDistance.material.dispose()
    for(const {paint} of units)paint.dispose()
    for(const g of library.values())g.dispose()
    for(const t of textures)t.dispose()
    group.removeFromParent()
    group.clear()
  }
  return {group,bee,prepare:close.prepare,update,setQuality,dispose,stats}
}
