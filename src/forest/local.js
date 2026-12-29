import * as T from 'three'
import {depthLayer} from '../light/rigid.js'

// The grove's street casters are complete in every direction. Its detailed
// meshes alone cast through the local orthographic camera. Reuse a bounded
// subset of the other stems to keep the two silhouettes in correspondence.
export function localBranches({grove,layer,shadows,sun,stats}){
  const group=new T.Group()
  group.name='Woodland • understorey shadows'
  const batches=new Map(),shapes=new Map(),occupied=new Set()
  const material=new T.MeshBasicMaterial({side:T.DoubleSide})
  const eye=new T.Vector3()
  let a,b,sourceCount=-1,sources=[],depth,lists=[]
  function collect(){
    const field=shadows.scene.children
    const trees=grove.group.children
    if(field.length===sourceCount&&a===trees[0]&&b===layer.epoch)return
    sourceCount=field.length
    a=trees[0];b=layer.epoch
    lists=[trees,...layer.group.children.map(g=>g.children)]
    for(const list of lists)for(const m of list){
      if(m.customDepthMaterial)depth=m.customDepthMaterial
      if(m.geometry?.name?.endsWith('-1'))shapes.set(m.geometry.name.slice(0,-2),m.geometry)
    }
    sources=field.filter(m=>m.isInstancedMesh&&m.name.startsWith('Grove depth '))
  }

  function create(id,geometry,n){
    const mesh=new T.InstancedMesh(geometry,material,n)
    mesh.name='Woodland • contact silhouette '+id
    mesh.layers.set(depthLayer)
    mesh.castShadow=true
    mesh.customDepthMaterial=depth
    mesh.userData.depthOnly=true
    mesh.matrixAutoUpdate=mesh.frustumCulled=false
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(n*3).fill(1),3)
    mesh.count=0
    group.add(mesh)
    return mesh
  }

  function index(m,i){
    return m[i+12]+m[i+13]*1517.2713+m[i+14]*224.8007
  }
  function update(camera){
    if(!sun?.key||!shadows?.scene)return
    collect()
    camera.getWorldPosition(eye)
    occupied.clear()
    for(const list of lists){
      for(const mesh of list){
        if(!mesh.castShadow||!mesh.visible)continue
        const source=mesh.instanceMatrix.array
        for(let i=0;i<mesh.count;i++){
          // A thinning first level still needs the neighbouring silhouette.
          if(mesh.instanceColor.array[3*i]>.982)occupied.add(index(source,i*16))
        }
      }
    }
    for(const mesh of batches.values())mesh.count=0
    for(const caster of sources){
      if(!caster.visible)continue
      const id=caster.geometry.name.slice(0,-2)
      const shape=shapes.get(id)
      if(!shape)continue
      const tree=caster.geometry.name.endsWith('-1')
      const radius=tree?24:19
      const from=caster.instanceMatrix.array
      let mesh=batches.get(id)
      for(let i=0;i<caster.count*16;i+=16){
        const x=from[i+12]-eye.x,y=from[i+13]-eye.y,z=from[i+14]-eye.z
        if(x*x+y*y+z*z>radius*radius)continue
        if(occupied.has(index(from,i)))continue
        if(!mesh||mesh.count===mesh.instanceMatrix.count){
          const old=mesh
          mesh=create(id,shape,old?old.count*2:64)
          if(old){
            mesh.instanceMatrix.array.set(old.instanceMatrix.array)
            mesh.count=old.count
            old.removeFromParent()
            old.dispose()
          }
          batches.set(id,mesh)
        }
        const to=mesh.instanceMatrix.array,key=mesh.count++*16
        for(let j=0;j<16;j++)to[key+j]=from[i+j]
      }
    }
    stats.localCasters=stats.localTriangles=0
    for(const mesh of batches.values()){
      mesh.visible=mesh.count>0
      if(!mesh.visible)continue
      mesh.instanceMatrix.clearUpdateRanges()
      mesh.instanceMatrix.addUpdateRange(0,16*mesh.count)
      mesh.instanceMatrix.needsUpdate=true
      stats.localCasters+=mesh.count
      stats.localTriangles+=mesh.geometry.index.count*mesh.count/3
    }
  }
  return {group,update,dispose(){
    for(const mesh of batches.values())mesh.dispose()
    batches.clear()
    material.dispose()
    group.clear()
  }}
}
