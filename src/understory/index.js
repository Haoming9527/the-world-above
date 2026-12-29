import * as T from 'three'
import {C,R,L,wrap,toSHZ,toXYZ,smooth} from '../base/space.js'
import {nursery,columns,stepS,stepZ,stride} from './habitat.js'
import {template,names} from './growth.js'
import {foliage} from './light.js'
import {remoteFactor} from './sowing.js'
import {ears} from './ears.js'
import {culms,drills} from './culms.js'

const canopies=[...names,'wheat','sown drills','upper rows']
const shape=(kind,compact,fine)=>kind===5?ears(compact,0,fine):kind>=6?drills(kind===7):template(kind,compact)

const ranges=[
  [7.72,3.92,8.12,9.45,14.3,2.31,14.3,81.5],
  [8.84,4.51,11.96,13.61,21.5,2.57,21.5,83.5],
  [13.34,5.51,16.04,18.05,31.1,3.14,31.1,86.5],
  [17.37,7.63,21.07,23.84,45.51,3.91,45.51,94.2]
]
function bed(kind,shared,compact){
  const light=kind<5?foliage(shared):culms(shared,kind>=6)
  let fine=compact
  const mesh=new T.Mesh(shape(kind,compact,fine),light.material)
  mesh.name='Understory • '+canopies[kind]
  mesh.customDepthMaterial=light.depth
  mesh.frustumCulled=false
  mesh.visible=false
  mesh.renderOrder=26+kind*.01
  const rows=[]
  let instance=null,count=0
  function collect(row){
    if(!row.length)return
    rows.push(row)
    count+=row.length/stride
  }
  function commit(eye,frustum){
    mesh.visible=count>0
    if(!count)return 0
    if(!instance||instance.count<count){
      if(instance){
        mesh.geometry.dispose()
        mesh.geometry=shape(kind,compact,fine)
      }
      const capacity=Math.pow(2,Math.ceil(Math.log2(Math.max(256,count))))
      instance=new T.InstancedInterleavedBuffer(new Float32Array(capacity*stride),stride)
      instance.setUsage(T.DynamicDrawUsage)
      for(const [name,index] of [['root',0],['habit',4],['site',8]]){
        mesh.geometry.setAttribute(name,new T.InterleavedBufferAttribute(instance,4,index))
      }
    }
    let n=0
    if(kind===1||kind===5){
      // These individual blades use many more vertices than a back
      // row. Reject entire tufts outside the next half-metre of travel.
      const reach=light.reach.value
      const cap=(reach+(kind===5?1.27:.56))**2
      const data=instance.array,planes=frustum.planes
      for(const row of rows){
        tuft:for(let k=0;k<row.length;k+=stride){
          const x=row[k],y=row[k+1],z=row[k+2]
          const dx=x-eye.x,dy=y-eye.y,dz=z-eye.z
          const d2=dx*dx+dy*dy+dz*dz
          if(d2>cap)continue
          if(kind===5){
            // Use the same head position and stochastic overlap as the
            // culm shader. Guard all 514 mm of possible camera travel
            // before the next upload, plus 5 mm of vertex roundoff.
            const h=row[k+4]*.674
            const rise=h/Math.hypot(x,R-y)
            const tx=dx-x*rise,ty=dy+(R-y)*rise
            const cutoff=reach*(.823+.176*row[k+10])+.519
            if(tx*tx+ty*ty+dz*dz>cutoff*cutoff)continue
          }
          const d=Math.sqrt(d2)
          const mix=row[k+5]*8.33+row[k+6]*19.79
          const species=mix-Math.floor(mix)
          if(kind===1&&species>.001&&d>reach*(.867+.133*species)+.56)continue
          // Include the full diameter and the view change possible before
          // the next publication. These fine blades never cast long shadows.
          const slack=.62+row[k+3]*.81+d*.091
          for(let j=0;j<4;j++){
            const {normal:n,constant}=planes[j]
            if(n.x*x+n.y*y+n.z*z+constant< -slack)continue tuft
          }
          for(let j=0;j<stride;j++)data[n++]=row[k+j]
        }
      }
      count=n/stride
      mesh.visible=count>0
    }else for(const row of rows){
      instance.array.set(row,n)
      n+=row.length
    }
    instance.clearUpdateRanges()
    instance.addUpdateRange(0,n)
    instance.needsUpdate=true
    mesh.geometry.instanceCount=count
    rows.length=0
    count=0
    return n/stride
  }
  function setQuality(q,msaa){
    if(kind===5&&fine!==(compact||q===3)){
      fine=compact||q===3
      mesh.geometry.dispose()
      mesh.geometry=shape(kind,compact,fine)
      instance=null
    }
    light.reach.value=ranges[q][kind]
    light.horizon.value=ranges[q][kind===6?5:kind===7?6:0]
    light.multisample(msaa)
    mesh.castShadow=kind===0||(q>0&&(kind===2||kind===3||kind===6))||(kind===5&&q>=2)
  }
  function dispose(){
    mesh.geometry.dispose()
    light.material.dispose()
    light.depth.dispose()
    instance=null
  }
  return {mesh,collect,commit,setQuality,dispose,reach:light.reach}
}

export async function createUnderstory(app,options={}){
  const {land,depot,rig}=app
  const compact=!!depot.compact
  const [data,wheat]=await Promise.all([
    depot.loader.loadAsync('/understory/'+(compact?'compact':'herbarium')+'.webp'),
    depot.loader.loadAsync('/understory/'+(compact?'compact/':'')+'ears.webp')
  ])
  wheat.name='Fertile wheat • three drills'
  wheat.colorSpace=T.SRGBColorSpace
  wheat.flipY=false
  wheat.anisotropy=compact?2:3
  data.name='Waterside • specimen atlas'
  data.colorSpace=T.SRGBColorSpace
  data.flipY=false
  data.anisotropy=compact?2:3
  const group=new T.Group()
  group.name='Waterside • meadow and lawn'
  group.renderOrder=26
  const eye=new T.Vector3()
  const sunAccess={value:1}
  const shared={...land.ground.uniforms,herbarium:{value:data},earsAtlas:{value:wheat},gardener:{value:eye},sunAccess}
  const meadow=nursery(app,options)
  const beds=canopies.map((name,i)=>bed(i,shared,compact))
  for(const b of beds)group.add(b.mesh)
  const stats={cells:0,cached:0,plants:canopies.map(()=>0),triangles:0,draws:0,prepared:0}
  const cells=new Map(),heads=new Map()
  const intrinsic=new T.Vector3(),prior=new T.Vector3(),facing=new T.Quaternion()
  const frustum=new T.Frustum(),clip=new T.Matrix4(),sphere=new T.Sphere()
  let level=2,valid=false,projection=0,tick=0,disposed=false,context=0,terrain=-1
  function reset(){
    cells.clear();heads.clear()
    valid=false
  }
  function setQuality(n){
    if(!Number.isInteger(n)||n<0||n>3)throw RangeError('Invalid foliage quality')
    level=n
    const samples=app.view?.samples?.[n]??(n>=2?app.renderer.capabilities.maxSamples:0)
    for(let i=0;i<beds.length;i++)beds[i].setQuality(n,samples>=(i>=6?2:4))
    reset()
  }
  setQuality(options.quality??app.settings.tier)
  function hide(){
    group.visible=false
    stats.cells=stats.draws=stats.triangles=0
    stats.plants.fill(0)
  }
  // Wet meadow grows in broad openings between willow stems. From a
  // low viewpoint the blade clusters project several pixels even across
  // an entire clearing. Retain their sparse two-plane representation
  // here while leaving the high-density foreground layers unchanged.
  let gap=Infinity
  function wetTree(id,x,z){
    if(id!=='willow')return
    const dx=x-intrinsic.x,dz=z-intrinsic.z
    gap=Math.min(gap,dx*dx+dz*dz)
  }
  function update(camera){
    if(disposed)return stats
    eye.setFromMatrixPosition(camera.matrixWorld)
    sunAccess.value=Number.isFinite(rig.solar)?rig.solar:1
    stats.prepared=0
    const signature=app.barriers.items.length+131*(app.ward?.access?.spaces?.length||0)
    const lens=camera.projectionMatrix.elements[5]+camera.projectionMatrix.elements[0]
    if(signature!==context){reset();context=signature}
    const version=land.ground.parts?.[0]?.tile.version||0
    if(valid&&terrain===version&&prior.distanceToSquared(eye)<.264&&Math.abs(facing.dot(camera.quaternion))>.9991&&lens===projection)return stats
    valid=true
    terrain=version
    prior.copy(eye)
    projection=lens
    facing.copy(camera.quaternion)
    toSHZ(eye,intrinsic)
    const {x:s,y:h,z}=intrinsic
    const limits=ranges[level],height=land.height(s,z)
    const low=1.-smooth(5.,10.,Math.abs(h-Math.max(height,0)))
    gap=Infinity
    if(low>0)app.woods?.forest?.query(s,z,77,wetTree)
    const wet=1.-smooth(39.,77.,Math.sqrt(gap))
    const reach=limits[4]+low*wet*[14.7,20.,32.,32.5][level]
    beds[4].reach.value=reach
    const fields=limits[7]
    if((h-height>reach+2&&Math.abs(s)<146&&Math.abs(z)<94)||(Math.abs(h-height)>reach*1.98&&Math.abs(h-height)>fields*1.26)||Math.abs(z)>L*.5||h<WATER_LIMIT){
      hide()
      if(cells.size)cells.clear()
      if(heads.size)heads.clear()
      stats.cached=0
      return stats
    }
    clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    frustum.setFromProjectionMatrix(clip,camera.coordinateSystem,camera.reversedDepth)
    const i0=Math.floor(s/stepS),j0=Math.floor(z/stepZ)
    const spanZ=Math.ceil((reach+2.75)/stepZ)
    const spanS=Math.ceil(spanZ/Math.max(.69,1.-h/R))
    stats.cells=stats.draws=stats.triangles=0
    tick++
    for(let u=-spanS;u<=spanS;u++)for(let v=-spanZ;v<=spanZ;v++){
      const i=wrap(i0+u,columns),j=j0+v,key=i*16384+j
      let tile=cells.get(key)
      if(tile){
        sphere.center.copy(tile.centre)
        sphere.radius=tile.radius
      }else{
        const x=(i+.5)*stepS,y=(j+.5)*stepZ
        if(Math.abs(y)>L*.5)continue
        toXYZ(x,land.height(x,y)+.18,y,sphere.center)
        sphere.radius=2.95
      }
      const d=eye.distanceTo(sphere.center)
      const range=d-sphere.radius-.56
      if(range>reach)continue
      sphere.radius+=.57+.096*d
      if(range>.89&&!frustum.intersectsSphere(sphere))continue
      const partial=range>=limits[3]
      const detailed=range<limits[5]+.83
      if(!tile||!partial&&tile.partial||detailed&&!tile.detailed){
        tile=meadow.tile(i,j,level,partial,detailed)
        cells.set(key,tile)
        stats.prepared++
      }
      meadow.fit(tile,intrinsic,version)
      tile.tick=tick
      stats.cells++
      for(let k=0;k<7;k++){
        if(k===4?d+tile.radius>limits[0]*.212:range<limits[k]+(k===5?.83:0))beds[k].collect(tile.rows[k])
      }
    }
    // A few drill rows remain distinguishable behind the single
    // clumps. Query only these broad groups in the field distance.
    const end=limits[7]*remoteFactor
    if(Math.abs(h-height)<limits[7]*1.26&&h>WATER_LIMIT&&h<180+end&&
       land.survey.fieldTracks?.fertile?.(s,z,(end+12)/Math.max(.68,1.-h/R))!==false){
      const across=Math.ceil((end+11)/(4*stepS*Math.max(.7,1.-h/R)))
      const along=Math.ceil((end+11)/(4*stepZ))
      const a0=Math.floor(i0/4),b0=Math.floor(j0/4)
      for(let i=a0-across;i<=a0+across;i++)for(let j=b0-along;j<=b0+along;j++){
        const code=i*8192+j
        let tile=heads.get(code)
        if(tile){
          sphere.center.copy(tile.centre)
          sphere.radius=tile.radius
        }else{
          const x=(i+.5)*stepS*4,y=(j+.5)*stepZ*4
          if(Math.abs(x)>C/2||Math.abs(y)>L*.5)continue
          toXYZ(x,land.height(x,y)+.23,y,sphere.center)
          sphere.radius=7.57
        }
        const d=eye.distanceTo(sphere.center)
        if(d>sphere.radius+end+.62||d+sphere.radius<limits[6]*.28)continue
        sphere.radius+=.61+.096*d
        if(!frustum.intersectsSphere(sphere))continue
        const sparse=d>sphere.radius+limits[7]+.62
        if(!tile||tile.sparse&&!sparse){
          tile=meadow.fieldTile(i,j,level,sparse)
          heads.set(code,tile)
          stats.prepared++
        }
        tile.tick=tick
        if(!tile.rows[0].length)continue
        meadow.fit(tile,intrinsic,version)
        beds[7].collect(tile.rows[0])
      }
      for(const [key,tile] of heads)if(tile.tick+18<tick)heads.delete(key)
    }else if(heads.size)heads.clear()
    for(const [key,tile] of cells)if(tile.tick+28<tick)cells.delete(key)
    for(let k=0;k<beds.length;k++){
      const b=beds[k],count=stats.plants[k]=b.commit(eye,frustum)
      if(count){
        stats.draws++
        stats.triangles+=count*b.mesh.geometry.index.count/3
      }
    }
    stats.cached=cells.size
    group.visible=stats.draws>0
    return stats
  }
  function dispose(){
    if(disposed)return
    disposed=true
    reset()
    for(const b of beds)b.dispose()
    data.dispose()
    wheat.dispose()
    group.removeFromParent()
    group.clear()
  }
  return {group,stats,update,setQuality,dispose,allows:meadow.allows,
    exclude(record){meadow.exclude(record);reset()},
    lawn(record){meadow.lawn(record);reset()},
    verge(record){meadow.verge(record);reset()}}
}

const WATER_LIMIT=-5.2

