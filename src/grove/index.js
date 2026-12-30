import * as T from 'three'
import {activeOpening} from '../view/apertures.js'
import {loadGrove} from './decode.js'
import {woodlands,sampleLeaves,groveMask} from './material.js'
import {crownMaterial,crownShell} from './canopy.js'
import {streetDepth,crownDepth} from './shade.js'
import {gardenTreatment} from './avenue.js'
import {borderShell,borderMaterial} from './border.js'

const species=(height,radius,trunk,row=-1)=>Object.freeze({height,radius,trunk,variants:2,row})
export const GROVE=Object.freeze({
  plane:species(16,7.5,.34,0),
  pine:species(17,8.16,.339,2),
  willow:species(13,7,.364,4),
  pear:species(7,3.38,.166,6),
  shrub:species(1.8,1.2,.062),
  grass:species(.92,.635,0),
  ivy:species(2.2,.86,0)
})

// The high-clearance avenue forms are assigned by the planter schedule.
// They never enter the woodland lottery or use a skyline photograph.
export const TRAINED=Object.freeze({plane2:0,plane3:1,pear2:0,plane4:0})

const hash=(p)=>{
  let h=Math.imul(Math.floor(p.x*1000),1597334677)^Math.imul(Math.floor(p.y*1000),3812015801)^Math.imul(Math.floor(p.z*1000),2798796415)
  h=Math.imul(h^(h>>>15),0x85ebca6b)
  h=Math.imul(h^(h>>>13),0xc2b2ae35)
  return (h^(h>>>16))>>>0
}

const libraries=new WeakMap()
const groupSize=92
const identity=new T.Quaternion()
const steps=[.54,.76,1,1.23]
const clearRange=[154,176,218,265]
const smooth=t=>t*t*(3-2*t)
const visibleReach=22
// Handover near 28 px of plant height at 1080p, quality 2 and 58°.
// The smallest tier retains the ensemble across the canal at wide FOV.
const borderHandover=380
const borderLensFloor=.628
const borderCasters=[82,98,122,138]

function batch(parent,geometry,material,count,level,shadowDepth){
  const mesh=new T.InstancedMesh(geometry,material,count)
  const shadow=level<0
  mesh.name=shadow?'Grove depth '+geometry.name:'Grove '+geometry.name
  mesh.count=0
  mesh.visible=false
  mesh.frustumCulled=false
  mesh.matrixAutoUpdate=false
  mesh.castShadow=level===0
  mesh.receiveShadow=level===0||level===1
  if(mesh.castShadow)mesh.customDepthMaterial=shadowDepth
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  if(!shadow){
    mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(count*3),3)
    mesh.instanceColor.setUsage(T.DynamicDrawUsage)
  }
  parent.add(mesh)
  return {mesh,level,area:geometry.index.count/3,matrices:mesh.instanceMatrix.array,colours:mesh.instanceColor?.array}
}

// A second view of the exact same buffers. Its only output is the
// depth of the samples covered by bark and leaf cutouts.
function addCoverage(draw,mask){
  const lit=draw.mesh
  const pre=new T.InstancedMesh(lit.geometry,mask,0)
  pre.name='Coverage • '+lit.name
  pre.matrixAutoUpdate=pre.frustumCulled=pre.visible=false
  pre.instanceMatrix=lit.instanceMatrix
  pre.instanceColor=lit.instanceColor
  pre.renderOrder=-1
  lit.parent.add(pre)
  draw.cover=pre
}

function publish(mesh){
  const count=mesh.count
  mesh.visible=count>0
  if(!count)return
  mesh.instanceMatrix.clearUpdateRanges()
  mesh.instanceMatrix.addUpdateRange(0,16*count)
  mesh.instanceMatrix.needsUpdate=true
  if(mesh.instanceColor){
    mesh.instanceColor.clearUpdateRanges()
    mesh.instanceColor.addUpdateRange(0,3*count)
    mesh.instanceColor.needsUpdate=true
  }
}

function place(item,lod,fade,tail){
  // The surveyed sphere encloses the twig meshes. Shared horizon
  // and shrub shells have their own silhouettes, so retain those.
  if(tail&&(lod<2||(!item.horizon&&lod===2)||item.family.trained)){
    tail.push(item,lod,fade)
    return
  }
  const draw=item.family.layers[lod]
  if(!draw)return
  const matrix=lod>=2&&item.horizon&&!item.family.trained?item.horizon:item.matrix
  const n=draw.mesh.count++
  draw.matrices.set(matrix,16*n)
  draw.colours[3*n]=fade
  // Each shared shell material decodes its species and tint from one
  // value. The closer understorey takes a signed tint as before.
  draw.colours[3*n+1]=item.horizon||lod===3?item.row:item.tint-2
  draw.colours[3*n+2]=item.shade
}

// Two draws overlap only in the transition bands. Both remain in the
// ordinary depth test, so opaque objects can still sit between the leaves.
function select(item,d,near,keep,lens,focal,clear,tail){
  const hold=Math.max(item.retain,Math.min(clear,item.height*focal))
  const last=item.border?3:2
  for(let layer=0;layer<=last;layer++){
    let limit=layer===0?near:layer===1?129:item.outer
    if(layer>=2&&item.border)
      limit=layer===2?borderHandover:item.outer*Math.max(1,borderLensFloor/lens)
    if(hold){
      const reach=hold/(item.measure*lens)
      if(layer===1&&item.horizon)limit=Math.max(limit,reach)
      if(layer<2&&!item.horizon&&!item.border)limit=Math.max(limit,(layer===0?3.85:17.3)/(item.measure*lens))
      if(layer===last)limit=Math.max(limit,reach*(item.horizon?1.45:1))
    }
    if(d>limit*1.13)continue
    if(d<limit*.87){
      place(item,layer,keep,tail)
      return true
    }
    const mix=smooth((d/limit-.87)/.26)
    if(mix<.9999)place(item,layer,(1-mix)*keep,tail)
    // Numeric-reach shrubs can share their family with a border. The
    // presence of a fourth batch must not extend their terminal fade.
    const next=layer<last||!!item.horizon
    if(mix>.0001&&next)place(item,layer+1,-mix*keep,tail)
    return next||mix<.9999
  }
  if(!item.horizon)return false
  place(item,3,keep,tail)
  return true
}

export async function createGrove(assets,rig,{
  quality=assets?.compact?0:2,clouds,shadows,source,range=null,detail=1,plantings=null
}={}){
  const shared=source?libraries.get(source):{library:await loadGrove(assets),users:0}
  if(!shared)throw Error('Grove source is unavailable')
  const library=shared.library
  shared.users++
  const {meshes,maps}=library
  const {surface,depth}=woodlands(maps,rig.uniforms,clouds,shadows)
  surface.defines.SURVEY_TREE=1
  surface.defines.PLANTED=1
  sampleLeaves(surface)
  const mask=source||assets?.compact?null:groveMask(surface)
  const crowns=[0,1].map(i=>({
    geometry:crownShell(!!i),
    material:crownMaterial(maps,rig.uniforms,clouds,shadows,!!i)
  }))
  if(!source)for(const {material} of crowns)material.defines.STREET_TREE=1
  const street=shadows?.scene?streetDepth(maps,rig.uniforms):null
  // Keep a silhouette of the street trees in the larger daylight map.
  // Survey woodland already uses the same caster in its streaming pool.
  const remote=street&&!source?crownDepth(maps):null
  if(remote)remote.uniforms.uShadowBand.value.set(0,1e6)
  let extension=null,borderStock=null
  const group=new T.Group()
  group.name='Tamarind • planted canopy'
  const families=new Map(),cells=new Map()
  const batches=[],casters=[],tail=[]
  let active=null,primary=null
  const eye=new T.Vector3(),shadowCentre=new T.Vector3()
  const view=new T.Matrix4(),previous=new T.Matrix4(),frustum=new T.Frustum()
  const stats={total:0,primed:0,depthTriangles:0,cells:0,activeCells:0,visible:0,submitted:0,triangles:0,draws:0,lod:[0,0,0,0],street:0}
  let dirty=false,invalidate=true,shadowsDirty=true
  function add(id,position,quaternion=identity,scale=1,variant=-1,shade=1,reach=1,retain=0,stand=null,flush=null){
    const spec=GROVE[id]
    if(!spec)throw Error('Unknown grove species '+id)
    const h=hash(position)
    if(variant<0)variant=h%spec.variants
    const bronze=id==='shrub'&&variant===2
    if(bronze)variant=1
    const trimmed=!source&&variant>=2?gardenTreatment(id,position):null
    if(trimmed?.[4]&&Object.hasOwn(TRAINED,id+trimmed[4]))variant=trimmed[4]
    const key=id+variant
    const local=plantings?.rows[key]
    const trained=local!=null||Object.hasOwn(TRAINED,key)
    if(!Number.isInteger(variant)||(!trained&&variant>=spec.variants))throw Error('Unknown variant for '+id)
    const tree=spec.row>=0
    let family=families.get(key)
    if(!family){
      // Some surveyed trees add only a distant fork mesh to the
      // nursery. Their close shoots stay shared with the street grove.
      const shape=lod=>{
        const name=key+'-'+lod
        return (local!=null?plantings.meshes.get(name):null)??meshes.get(name)
      }
      const shapes=[shape(0),shape(1)]
      if(!tree||trained)shapes.push(shape(2))
      const box=new T.Box3()
      for(const g of shapes){
        if(!g.boundingBox)g.computeBoundingBox()
        box.union(g.boundingBox)
      }
      family={shapes,tree,trained,count:0,borderCount:0,local:box.getBoundingSphere(new T.Sphere()),layers:[],shadow:null}
      families.set(key,family)
    }
    const frame=typeof scale==='number'?new T.Vector3().setScalar(scale):scale
    const size=trimmed?new T.Vector3(trimmed[1],trimmed[0],trimmed[1]).multiply(frame):frame
    if(trimmed)shade*=trimmed[3]
    const span=Math.max(size.x,size.y,size.z)
    if(!(Math.min(size.x,size.y,size.z)>0))throw Error('Grove scale must be positive')
    const m=new T.Matrix4().compose(position,quaternion,size)
    const bounds=family.local.clone().applyMatrix4(m)
    bounds.radius+=.22
    const matrix=new Float32Array(m.elements)
    let horizon=null
    if(tree){
      m.scale(new T.Vector3().setScalar(spec.height))
      horizon=new Float32Array(m.elements)
    }
    const center=bounds.center
    const folder=Math.floor(center.x/groupSize)+','+Math.floor(center.y/groupSize)+','+Math.floor(center.z/groupSize)
    let cell=cells.get(folder)
    if(!cell){
      cell={rows:[],sphere:new T.Sphere(),trained:false}
      cells.set(folder,cell)
    }
    const tint=flush??(trimmed?trimmed[2]:((h>>>7)/33554432)*2-1-(bronze?3:0))
    // A border reads as a group. Let the smallest shrubs fade a little
    // earlier than the large ones (distance proportional to √size)
    // without cutting regular holes through neighbouring beds.
    const border=id==='shrub'&&reach==='border'&&!bronze
    if(border)family.borderCount++
    const stretch=(id==='shrub'||id==='ivy')&&Number.isFinite(reach)?Math.max(1,reach):1
    const outer=trained?Infinity:517*(border?11.9/Math.sqrt(span):stretch)
    const hold=Number.isFinite(retain)?Math.max(0,retain):0
    const height=!source&&tree?spec.height*size.y:0
    const row=border?tint+3*variant:spec.row+(local??TRAINED[key]??variant)+.5+.46*tint
    cell.rows.push({matrix,horizon,bounds,family,outer,border,retain:hold,shade,tint,height,stand,row,
      measure:Math.pow(spec.height/16,.82)*span})
    cell.sphere.union(bounds)
    if(trained&&(remote||plantings))cell.trained=true
    family.count++
    stats.total++
    dirty=true
  }

  function clear(){
    extension=null
    for(const draws of [batches,casters]){
      for(const {mesh,cover} of draws){
        if(cover){
          cover.removeFromParent()
          cover.dispose()
        }
        mesh.removeFromParent()
        mesh.dispose()
      }
      draws.length=0
    }
    stats.visible=stats.submitted=stats.draws=stats.triangles=stats.street=stats.activeCells=0
    stats.primed=stats.depthTriangles=0
    stats.lod.fill(0)
    invalidate=shadowsDirty=true
  }
  function commit(){
    if(!dirty)return
    clear()
    let count=0,shrubs=0
    for(const family of families.values()){
      if(family.tree&&!family.trained)count+=family.count
      shrubs+=family.borderCount
    }
    if(shrubs)borderStock??={geometry:borderShell(),material:borderMaterial(rig,clouds,shadows)}
    const beds=shrubs?batch(group,borderStock.geometry,borderStock.material,shrubs,3):null
    if(beds)batches.push(beds)
    const common=count?crowns.map(({geometry,material},i)=>batch(group,geometry,material,count,2+i)):[]
    if(remote&&count){
      extension=batch(shadows.scene,crowns[1].geometry,remote,count,-1)
      const m=extension.mesh
      m.name='Grove • street crowns'
      m.instanceColor=new T.InstancedBufferAttribute(new Float32Array(count*3),3)
      m.instanceColor.setUsage(T.DynamicDrawUsage)
      extension.colours=m.instanceColor.array
      casters.push(extension)
    }
    for(const family of families.values()){
      family.layers=family.shapes.map((g,i)=>batch(group,g,surface,family.count,i,depth))
      if(mask)for(const draw of family.layers)addCoverage(draw,mask)
      batches.push(...family.layers)
      if(family.tree&&!family.trained)family.layers.push(...common)
      if(family.borderCount)family.layers.push(beds)
      if(street){
        family.shadow=batch(shadows.scene,family.shapes[family.tree?1:2],street,family.count,-1)
        // Allow the full wind excursion of a displaced twig in metres.
        family.shadow.mesh.userData.castMargin=.25
        casters.push(family.shadow)
      }
    }
    batches.push(...common)
    // Submit the visible prefix to the visitor. Every secondary view
    // still receives the full selected population, including local casters.
    for(const draw of batches){
      const begin=function(r,s,camera){if(camera===primary&&active)this.count=draw.live}
      const end=function(r,s,camera){if(camera===primary&&active)this.count=draw.total}
      draw.mesh.onBeforeRender=begin;draw.mesh.onAfterRender=end
      if(draw.cover){draw.cover.onBeforeRender=begin;draw.cover.onAfterRender=end}
    }
    stats.cells=cells.size
    dirty=false
  }
  function reset(){
    clear()
    cells.clear()
    families.clear()
    stats.total=stats.cells=0
    dirty=false
    if(street)shadows.dirty()
  }

  function updateShadows(){
    if(!street||(!shadowsDirty&&shadowCentre.distanceToSquared(eye)<32*32))return
    shadowsDirty=false
    shadowCentre.copy(eye)
    const reach=[84,108,146,166][quality]
    const borders=borderCasters[quality]
    const range=extension?[312,353,436,519][quality]:reach
    for(const {mesh} of casters)mesh.count=0
    // On the wide solar tile the exposed waterfront stays in view from
    // both banks. The open, hand-trained trees still have real twigs at
    // their last step, so keep their matching silhouette on that tile.
    for(const {sphere,rows,trained} of cells.values()){
      if(!trained&&sphere.distanceToPoint(eye)>range)continue
      for(const row of rows){
        const radius=row.bounds.distanceToPoint(eye)
        const hold=trained&&row.family.trained?plantings?.castRange??Infinity:row.retain?row.retain+24:0
        if(radius>Math.max(row.horizon?reach:row.border?borders:reach*.34,hold)){
          if(extension&&row.horizon&&radius<=range){
            const n=extension.mesh.count++
            extension.matrices.set(row.horizon,n*16)
            extension.colours[n*3+1]=row.row
          }
          continue
        }
        const {mesh,matrices}=row.family.shadow
        matrices.set(row.matrix,16*mesh.count++)
      }
    }
    stats.street=0
    for(const {mesh} of casters){
      publish(mesh)
      stats.street+=mesh.count
    }
    shadows.dirty()
  }

  function update(camera){
    if(dirty)commit()
    camera.updateWorldMatrix(true,false)
    view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    const gate=activeOpening(camera)
    if(!invalidate&&gate===active&&view.equals(previous))return stats
    active=gate;primary=camera
    invalidate=false
    previous.copy(view)
    eye.setFromMatrixPosition(camera.matrixWorld)
    frustum.setFromProjectionMatrix(view,camera.coordinateSystem,camera.reversedDepth)
    updateShadows()
    const lens=T.MathUtils.clamp(camera.projectionMatrix.elements[5]*.554,.71,1.82)*steps[quality]*detail
    const focal=20.5*camera.projectionMatrix.elements[5]
    for(const draw of batches)draw.mesh.count=0
    stats.visible=stats.submitted=stats.draws=stats.triangles=stats.activeCells=0
    stats.lod.fill(0)
    // A second submission pays off only if a nearby plant covers a
    // substantial part of the frame. Distant woodland and compact
    // clients keep one pass. Logarithmic depth disables early testing.
    const eligible=mask&&camera.reversedDepth&&quality>=2
    const focalScale=camera.projectionMatrix.elements[5]
    let prime=false
    for(const {sphere,rows} of cells.values()){
      if(!frustum.intersectsSphere(sphere)&&sphere.distanceToPoint(eye)>visibleReach)continue
      stats.activeCells++
      for(const row of rows){
        const distance=eye.distanceTo(row.bounds.center)
        if(range&&distance>=range[1])continue
        const near=row.horizon&&quality<2?(quality===0?46:38):34
        const scaled=distance/(row.measure*lens)
        const caster=scaled<near*1.13&&distance<visibleReach+row.bounds.radius
        if(!caster&&!frustum.intersectsSphere(row.bounds))continue
        let keep=1
        if(range&&distance>range[0]){
          // In streamable woodland a single far stand replaces several
          // trunks at once. Hand over on the stand's fixed overlap interval.
          let t=(distance-range[0])/(range[1]-range[0])
          if(row.stand!=null)t=Math.max(0,(t-.31-.31*row.stand)/.38)
          if(t>=1)continue
          keep=1-smooth(t)
        }
        let queue=null
        if(active){
          // The measured sphere already includes 22 cm for twig sway.
          const {x,y,z}=row.bounds.center,r=row.bounds.radius+1
          if(!active.sees(x-r,y-r,z-r,x+r,y+r,z+r))queue=tail
        }
        if(select(row,scaled,near,keep,lens,focal,clearRange[quality],queue)){
          stats.visible++
          if(!prime&&eligible&&row.bounds.radius*focalScale>distance*.36){
            // Off-screen plants can still cast a nearby shadow. Keep
            // them out of the estimate of visible leaf coverage.
            prime=!caster||frustum.intersectsSphere(row.bounds)
          }
        }
      }
    }
    if(mask){
      surface.depthFunc=prime?T.EqualDepth:T.LessEqualDepth
      surface.depthWrite=!prime
      // Let the opaque street and shopfronts write depth first.
      group.renderOrder=prime?1:0
    }
    if(active){
      for(const draw of batches)draw.live=draw.mesh.count
      for(let i=0;i<tail.length;i+=3)place(tail[i],tail[i+1],tail[i+2])
      tail.length=0
      for(const draw of batches)draw.total=draw.mesh.count
    }
    stats.primed=stats.depthTriangles=0
    for(const {mesh,level,area,cover} of batches){
      publish(mesh)
      if(cover){
        cover.count=mesh.count
        cover.visible=prime&&mesh.visible
        if(cover.visible){
          stats.primed++
          stats.depthTriangles+=area*mesh.count
        }
      }
      if(!mesh.visible)continue
      stats.draws++
      stats.lod[level]+=mesh.count
      stats.submitted+=mesh.count
      stats.triangles+=mesh.count*area
    }
    stats.draws+=stats.primed
    stats.triangles+=stats.depthTriangles
    return stats
  }
  function setQuality(n){
    quality=T.MathUtils.clamp(Math.round(n),0,3)
    invalidate=shadowsDirty=true
  }
  function dispose(){
    if(!libraries.delete(layer))return
    reset()
    for(const {geometry,material} of crowns){geometry.dispose();material.dispose()}
    borderStock?.geometry.dispose()
    borderStock?.material.dispose()
    mask?.dispose()
    surface.dispose()
    depth.dispose()
    street?.dispose()
    remote?.dispose()
    if(--shared.users===0)library.dispose()
  }
  setQuality(quality)
  const layer={group,add,commit,update,reset,setQuality,dispose,stats,surface,crowns,
    canopy:maps.canopy,canopyFinish:maps.canopyFinish,canopyDrive:maps.canopyDrive}
  libraries.set(layer,shared)
  return layer
}
