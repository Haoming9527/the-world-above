import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// Pool the fixed work by finish after the light table is assigned. All
// camera distances share one vertex store. Each additional near tier only
// extends the draw range. The shadow caster omits small tool fittings.
export function staticHouse(k){
  const list=[]
  const u=new T.Vector3(),v=u.clone(),w=u.clone()
  for(const [material,members] of k.byMaterial){
    const parts=members.filter(p=>p.near.count).sort((p,q)=>p.level-q.level)
    for(const {mesh} of members)k.out.remove(mesh)
    if(!parts.length)continue
    const g=parts.length===1?parts[0].mesh.geometry:mergeGeometries(parts.map(p=>p.mesh.geometry))
    const counts=[0,0,0],lo=[],horizon=[]
    let first=0
    for(const {level,mesh,near,far} of parts){
      for(let j=level;j<3;j++)counts[j]+=near.count
      if(!level){
        const p=mesh.geometry.attributes.position
        const min=material.emissiveIntensity>1?.00022:.005
        for(let j=0;j<far.count;j+=3){
          const a=far.array[j],b=far.array[j+1],c=far.array[j+2]
          u.fromBufferAttribute(p,a)
          v.fromBufferAttribute(p,b).sub(u)
          w.fromBufferAttribute(p,c).sub(u)
          const size=v.cross(w).lengthSq()*.25
          if(size>min*min)lo.push(a+first,b+first,c+first)
          if(size>.069**2)horizon.push(a+first,b+first,c+first)
        }
      }
      first+=mesh.geometry.attributes.position.count
    }
    const n=counts[2],m=n+lo.length,a=m+horizon.length
    const array=new (first>=65535?Uint32Array:Uint16Array)(a)
    array.set(g.index.array)
    array.set(lo,n);array.set(horizon,m)
    g.setIndex(new T.BufferAttribute(array,1))
    g.computeBoundingBox();g.computeBoundingSphere()
    const mesh=new T.Mesh(g,material)
    mesh.name='Exchange • '+material.name
    mesh.matrixAutoUpdate=false
    // Submit opaque joinery before the broad paving and outer walls.
    if(!material.transparent){
      mesh.renderOrder=['Apron','Limestone','Fired brick','Beds'].includes(material.name)?0:-1
    }
    k.out.add(mesh)
    let proxy
    if(!material.transparent&&counts[1]){
      const coarse=new T.BufferGeometry()
      coarse.setAttribute('position',g.attributes.position)
      coarse.setIndex(g.index)
      coarse.boundingSphere=g.boundingSphere
      proxy=new T.Mesh(coarse,material)
      proxy.matrixAutoUpdate=false
      k.app.shadows.add(proxy)
    }
    list.push({mesh,proxy,bounds:g.boundingBox,counts:[...counts,lo.length,horizon.length],starts:[0,0,0,n,m]})
  }
  k.byMaterial.clear()
  k.parts.length=0
  return function update(p,d,scale,stats){
    stats.draws=stats.triangles=0
    for(const part of list){
      const {mesh,proxy,bounds,counts,starts}=part
      const z=bounds.distanceToPoint(p)/scale
      const i=d>209*scale?4:d>91*scale?3:z>65?0:z>24?1:2
      mesh.visible=d<768&&counts[i]>0
      if(mesh.visible){
        mesh.geometry.setDrawRange(starts[i],counts[i])
        stats.triangles+=counts[i]/3
        stats.draws++
      }
      if(proxy){
        proxy.visible=mesh.visible
        const l=i===2?1:i
        proxy.geometry.setDrawRange(starts[l],counts[l])
      }
    }
  }
}
