import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

/** Bake a rigid moving assembly in parent-local coordinates. */
export function rigid(group) {
  group.updateWorldMatrix(true, true)
  const into = group.matrixWorld.clone().invert()
  const byMaterial = new Map()
  group.traverse(piece => {
    if(!piece.isMesh) return
    const list=byMaterial.get(piece.material) || []
    const geo=piece.geometry.index?piece.geometry.toNonIndexed():piece.geometry.clone()
    geo.deleteAttribute('chartFace')
    const m=new T.Matrix4().multiplyMatrices(into,piece.matrixWorld)
    geo.applyMatrix4(m)
    list.push(geo)
    byMaterial.set(piece.material,list)
  })
  group.clear()
  group.userData.dynamic=true
  byMaterial.forEach((parts,material)=>{
    const geometry=mergeGeometries(parts)
    const piece=new T.Mesh(geometry,material)
    piece.name=group.name+' / '+material.name
    piece.castShadow=piece.receiveShadow=true
    piece.userData.dynamic=true
    group.add(piece)
  })
}
