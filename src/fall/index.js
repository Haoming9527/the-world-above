import * as T from 'three'
import {specimens} from './forms.js'
import {pathMargins} from './margins.js'
import {surfaces} from './support.js'
import {drifts,assemble,stride} from './wind.js'
import {litterLight,contact,tissue,projected} from './finish.js'

const limits=[1320,64,637,294,46,43,55,219,16,16,638,522]
const range=[.648,.798,1,1.156]
function batch(name,geometry,material,capacity){
  const mesh=new T.InstancedMesh(geometry,material,capacity)
  mesh.name='Roadside • '+name
  mesh.visible=false;mesh.count=0;mesh.frustumCulled=false
  mesh.receiveShadow=true
  mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(3*capacity),3)
  mesh.instanceColor.setUsage(T.DynamicDrawUsage);mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  return mesh
}
function publish(mesh){
  mesh.visible=mesh.count>0
  if(!mesh.visible)return
  for(const attribute of [mesh.instanceMatrix,mesh.instanceColor]){
    attribute.clearUpdateRanges()
    attribute.addUpdateRange(0,mesh.count*attribute.itemSize)
    attribute.needsUpdate=true
  }
}
function add(mesh,rows,i){
  const k=mesh.count++*16,mat=mesh.instanceMatrix.array
  for(let j=0;j<16;j++)mat[k+j]=rows[i+j]
  const c=mesh.instanceColor.array,l=3*(mesh.count-1)
  c[l]=rows[i+16];c[l+1]=rows[i+17];c[l+2]=rows[i+18]
}
function shade(mesh,rows,i,template,end){
  const k=mesh.count++*16,a=mesh.instanceMatrix.array
  const {width,depth,contact}=template
  for(let j=0;j<3;j++){
    a[k+j]=rows[i+j]*width
    a[k+4+j]=rows[i+4+j]
    a[k+8+j]=rows[i+8+j]*depth
    a[k+12+j]=rows[i+12+j]-rows[i+4+j]*.000058
  }
  a[k+15]=1
  const c=mesh.instanceColor.array,l=3*(mesh.count-1)
  c[l]=contact;c[l+1]=end;c[l+2]=rows[i+19]
}

export function groundFall(app,quality=app.settings.tier){
  const group=new T.Group(),compact=!!app.depot.compact
  group.name='Windfall • Tamarind'
  const margins=pathMargins(app.district)
  for(const strip of margins)app.herbs.exclude(strip)
  const sites=drifts(app.district)
  const forms=specimens(compact),map=tissue()
  const bearing=surfaces(app,forms)
  const pools=forms.map(({name,form},id)=>{
    const material=litterLight(app.land.ground.uniforms,map,id)
    const item=batch(name,form,material,limits[id])
    group.add(item)
    return item
  })
  const ao=batch('near contact',new T.PlaneGeometry(2,2).rotateX(-Math.PI/2),contact(),2592)
  group.add(ao)
  const shadow=projected(app.land.ground.uniforms)
  const casts=pools.map((item,id)=>{
    if(id===8||id===9)return null
    const m=new T.InstancedMesh(item.geometry,shadow,0)
    m.name='Roadside • projected '+item.name.slice(11)
    m.instanceMatrix=item.instanceMatrix
    m.frustumCulled=false;m.visible=false
    group.add(m)
    return m
  })
  const stats={indexBytes:bearing.bytes,sites:sites.length,margins:margins.length,count:0,triangles:0,clipped:0,bytes:0}
  const previous=new T.Vector3(Infinity,0,0),angle=new T.Quaternion()
  const frustum=new T.Frustum(),matrix=new T.Matrix4(),zone=new T.Sphere()
  let needs=true,lens=0
  function setQuality(n){
    quality=n;needs=true
    for(let i=0;i<pools.length;i++){
      pools[i].material.uniforms.uRange.value=forms[i].reach*range[quality]
      pools[i].castShadow=quality>0&&(i===8||i===9)
    }
  }
  function update(camera){
    const eye=camera.position
    const f=camera.projectionMatrix.elements[5]+camera.projectionMatrix.elements[0]
    if(!needs&&lens===f&&Math.abs(camera.quaternion.dot(angle))>.99974&&eye.distanceToSquared(previous)<.028)return
    needs=false;lens=f
    previous.copy(eye);angle.copy(camera.quaternion)
    for(const item of pools)item.count=0
    for(const m of casts)if(m)m.visible=false
    ao.count=0
    stats.count=stats.bytes=stats.triangles=stats.clipped=0
    const factor=range[quality],far=23.8
    const visible=eye.x>-250&&eye.x<206&&eye.z>-155&&eye.z<180&&eye.y<34&&eye.y>-24
    if(!visible&&!group.visible)return
    if(visible){
      frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),
        camera.coordinateSystem,camera.reversedDepth)
    }
    for(const site of sites){
      const d2=visible?eye.distanceToSquared(site.center):Infinity
      const reach=site.max*factor+site.radius+.47
      if(d2>reach*reach){
        if(d2>far*far)site.rows=null
        else if(site.rows)stats.bytes+=site.rows.byteLength
        continue
      }
      zone.set(site.center,site.radius+.811)
      if(!frustum.intersectsSphere(zone)){
        if(site.rows)stats.bytes+=site.rows.byteLength
        continue
      }
      const rows=site.rows??(site.rows=assemble(site,bearing))
      stats.bytes+=rows.byteLength
      for(let i=0;i<rows.length;i+=stride){
        const id=rows[i+19],form=forms[id],mesh=pools[id]
        const x=rows[i+12]-eye.x,y=rows[i+13]-eye.y,z=rows[i+14]-eye.z
        const r2=x*x+y*y+z*z,limit=form.reach*factor
        if(r2>(limit+.23)**2)continue
        if(mesh.count===mesh.instanceMatrix.count){stats.clipped++;continue}
        add(mesh,rows,i)
        if(quality>0&&casts[id]&&r2<24)casts[id].visible=true
        const end=Math.min(limit,(id>4?8.77:4.73)*factor)
        if(r2<(end+.23)**2&&ao.count<ao.instanceMatrix.count){
          shade(ao,rows,i,form,end)
        }
      }
    }
    for(const item of pools){
      publish(item)
      stats.count+=item.count
      stats.triangles+=item.count*item.geometry.index.count/3
    }
    for(let i=0;i<casts.length;i++){
      const m=casts[i]
      if(!m)continue
      m.count=pools[i].count
      if(m.visible)stats.triangles+=m.count*m.geometry.index.count/3
    }
    publish(ao)
    stats.triangles+=ao.count*2
    group.visible=stats.count>0
  }
  function dispose(){
    for(const m of group.children)m.dispose()
    for(const m of [...pools,ao]){m.material.dispose();m.geometry.dispose()}
    ao.material.uniforms.uNear.value.dispose()
    shadow.dispose()
    map.dispose();group.removeFromParent()
  }
  setQuality(quality)
  return {group,update,setQuality,dispose,stats}
}
