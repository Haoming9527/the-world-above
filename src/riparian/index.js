import * as T from 'three'
import {smooth,clamp} from '../base/space.js'
import {habitat} from './planting.js'
import {reeds} from './reeds.js'
import {finishes} from './light.js'
import {sills} from './sills.js'

function unpack(buffer){
  const raw=new DataView(buffer),series=[]
  if(raw.getUint32(0)!==0x544f4532||raw.getUint32(4,true)!==8)throw Error('Invalid toe stone library')
  let offset=8
  for(let id=0;id<8;id++){
    const shapes=[]
    for(let level=0;level<3;level++){
      const vertices=raw.getUint16(offset,true),indices=raw.getUint16(offset+2,true)
      offset+=4
      const p=new Float32Array(vertices*3)
      const n=new Int8Array(vertices*3)
      const u=new Uint16Array(vertices*2)
      const dye=new Uint8Array(vertices*3)
      for(let i=0;i<vertices;i++,offset+=16){
        u[i*2]=raw.getUint16(offset+6,true)
        u[i*2+1]=raw.getUint16(offset+8,true)
        for(let k=0;k<3;k++){
          p[i*3+k]=raw.getInt16(offset+k*2,true)/65534
          n[i*3+k]=raw.getInt8(offset+10+k)
          dye[i*3+k]=linear[raw.getUint8(offset+13+k)]
        }
      }
      const geo=new T.BufferGeometry()
      geo.setAttribute('position',new T.BufferAttribute(p,3))
      geo.setAttribute('normal',new T.BufferAttribute(n,3,true))
      geo.setAttribute('uv',new T.BufferAttribute(u,2,true))
      geo.setAttribute('dye',new T.BufferAttribute(dye,3,true))
      geo.setIndex(new T.BufferAttribute(new Uint16Array(buffer,offset,indices),1))
      offset+=indices*2
      geo.computeBoundingSphere()
      geo.name='Toe stone '+(id+1)+' • '+level
      shapes.push(geo)
    }
    series.push(shapes)
  }
  if(offset!==buffer.byteLength)throw Error('Toe stone buffer length')
  for(let i=0;i<4;i++)series.push([0,1,2].map(level=>reeds(i,level)))
  return series
}

const linear=Uint8Array.from({length:256},(_,i)=>{
  const v=i/255
  return Math.round(255*(v<=.04045?v/12.92:((v+.055)/1.055)**2.4))
})
function batch(shapes,count,materials,level,plant){
  const geometry=shapes[level]
  const material=plant?materials.reeds:level===0?materials.close:materials.gravel
  const mesh=new T.InstancedMesh(geometry,material,count)
  mesh.count=0;mesh.visible=false
  mesh.boundingSphere=new T.Sphere()
  mesh.matrixAutoUpdate=false
  mesh.name=geometry.name
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(count*3),3)
  mesh.instanceColor.setUsage(T.DynamicDrawUsage)
  mesh.castShadow=level===0
  if(plant&&level===0)mesh.customDepthMaterial=materials.reedDepth
  return {mesh,box:new T.Box3(),area:geometry.index.count/3,m:mesh.instanceMatrix.array,dye:mesh.instanceColor.array}
}

function insert(batch,p,fade){
  const i=batch.mesh.count++
  batch.box.expandByPoint(p.p)
  batch.m.set(p.matrix,16*i)
  batch.dye[3*i]=fade
  batch.dye[3*i+1]=p.tone
  batch.dye[3*i+2]=p.seed
}

function send(attr,n){
  attr.clearUpdateRanges()
  attr.addUpdateRange(0,n*attr.itemSize)
  attr.needsUpdate=true
}

function referenceShadow(app,shapes,items,plant,materials){
  const members=items.filter(p=>p.size>(plant?.93:.45)&&p.id!==11)
  if(!members.length)return
  const geo=shapes[plant?1:2],material=plant?materials.reeds:materials.gravel
  const depth=new T.InstancedMesh(geo,material,members.length)
  depth.matrixAutoUpdate=false
  for(let i=0;i<members.length;i++)depth.instanceMatrix.array.set(members[i].matrix,16*i)
  depth.computeBoundingSphere()
  const proxy=app.shadows.add(depth,{side:plant?T.DoubleSide:T.FrontSide})
  proxy.name='Riverbank • '+geo.name
  return {proxy,depth}
}

// Keep the screen-space area of one shell almost constant across tiers.
// The two meshes use complementary pixel coverage over the common band.
const terraces=[[22,88,354],[10.85,39,151],[5.7,21,121]]
function emit(item,distance,levels){
  const cone=terraces[item.id===11?2:item.id>=8?1:0]
  const lens=distance/item.size
  for(let i=0;i<3;i++){
    const ratio=item.bed!=null&&item.id>=8&&item.id<11&&i===2?distance/592:lens/cone[i]
    if(ratio>1.135)continue
    const t=smooth(.865,1.135,ratio)
    if(t<.9999)insert(levels[i],item,1-t)
    if(i<2&&t>.0001)insert(levels[i+1],item,-t)
    break
  }
}

function bins(plan){
  const map=new Map()
  for(const item of plan){
    const key=Math.floor(item.s/19)*10000+Math.floor(item.z/19)
    if(!map.has(key))map.set(key,{sphere:new T.Sphere(),items:[]})
    map.get(key).items.push(item)
  }
  for(const bin of map.values()){
    bin.sphere.setFromPoints(bin.items.map(p=>p.p))
    bin.sphere.radius+=2.5
  }
  return [...map.values()]
}

async function read(depot){
  const ext=depot.compact?'.small.webp':'.webp'
  const [buffer,stone,normal]=await Promise.all([
    fetch('/riparian/toe.bin').then(r=>{
      if(!r.ok)throw Error('Missing river stone library')
      return r.arrayBuffer()
    }),
    depot.loader.loadAsync('/riparian/stone'+ext),
    depot.loader.loadAsync('/riparian/mineral'+ext)
  ])
  stone.name='Riverbank • lichen and weathering'
  normal.name='Riverbank • mineral normals and roughness'
  stone.colorSpace=T.SRGBColorSpace
  for(const map of [stone,normal]){
    map.flipY=false
    map.anisotropy=depot.compact?2:3
  }
  return {stone,normal,library:unpack(buffer)}
}

export async function riverside(app){
  const {stone,normal,library}=await read(app.depot)
  const started=performance.now()
  const materials=finishes(app,stone,normal)
  const plan=habitat(app)
  const group=new T.Group()
  group.name='Tamarind • soft banks'
  const channel=sills(app,plan.gardens.beds)
  const members=[...plan.stones,...plan.reeds,...plan.gardens.reeds,...plan.gardens.margin]
  const cells=bins(members)
  const lanes=[],depths=[]
  const families=library.map((shapes,id)=>{
    const items=members.filter(m=>m.id===id)
    const levels=shapes.map((_,i)=>batch(shapes,items.length,materials,i,id>=8))
    for(const lane of levels){
      group.add(lane.mesh)
      lanes.push(lane)
    }
    const caster=referenceShadow(app,shapes,items,id>=8,materials)
    if(caster)depths.push(caster)
    return levels
  })
  const stats={stones:plan.stones.length,reeds:plan.reeds.length,
    trees:plan.trees.filter(p=>p.id!=='shrub').length,shrubs:plan.trees.filter(p=>p.id==='shrub').length,
    buildMs:performance.now()-started,bins:cells.length,draws:0,triangles:0,active:0}
  const prior=new T.Vector3(),direction=new T.Quaternion()
  const projection=new T.Matrix4(),frustum=new T.Frustum(),bounds=new T.Sphere()
  let tier=app.settings.tier,lens=0
  function setQuality(n){tier=n;lens=0;channel.k.setQuality(n)}
  function update(camera){
    const eye=camera.position
    const scale=clamp(.565*camera.projectionMatrix.elements[5],.84,4.81)*[.49,.727,1,1.27][tier]
    if(lens===scale&&prior.distanceToSquared(eye)<.044&&Math.abs(direction.dot(camera.quaternion))>.9997)return
    lens=scale
    channel.k.update(camera)
    channel.k.group.visible=channel.shell.geometry.boundingBox.distanceToPoint(eye)<1190*scale
    prior.copy(eye);direction.copy(camera.quaternion)
    frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    for(const {mesh,box} of lanes){mesh.count=0;box.makeEmpty()}
    for(const cell of cells){
      const d=cell.sphere.distanceToPoint(eye)
      if(d>678*scale||d>17&&!frustum.intersectsSphere(cell.sphere))continue
      for(const item of cell.items){
        const dist=item.p.distanceTo(eye)
        if(dist>(item.bed!=null&&item.id>=8&&item.id<11?678:(item.id>=8?172:402)*item.size)*scale)continue
        bounds.center.copy(item.p)
        bounds.radius=(item.id>=8?1.62:.92)*item.size
        if(dist>17&&!frustum.intersectsSphere(bounds))continue
        emit(item,dist/scale,families[item.id])
      }
    }
    stats.draws=stats.triangles=stats.active=0
    for(const {mesh,area,box} of lanes){
      const n=mesh.count
      mesh.visible=n>0
      if(!n)continue
      box.getBoundingSphere(mesh.boundingSphere)
      mesh.boundingSphere.radius+=2.61
      send(mesh.instanceMatrix,n)
      send(mesh.instanceColor,n)
      stats.draws++
      stats.triangles+=n*area
      stats.active+=n
    }
    group.visible=stats.draws>0
  }
  function dispose(){
    group.removeFromParent()
    channel.k.group.removeFromParent()
    channel.shell.geometry.dispose()
    channel.shell.material.dispose()
    channel.logs.geometry.dispose()
    channel.logs.material.dispose()
    for(const mesh of channel.k.stock){mesh.dispose();mesh.geometry.dispose();mesh.material.dispose()}
    for(const {depth,proxy} of depths){
      depth.visible=false;proxy.removeFromParent();depth.dispose();proxy.dispose()
    }
    for(const {mesh} of lanes)mesh.dispose()
    for(const set of library)for(const geo of set)geo.dispose()
    for(const material of Object.values(materials))material.dispose()
    stone.dispose();normal.dispose()
  }
  app.scene.add(group)
  return {group,exclude:[...plan.exclude,...plan.coping],stats,plan,channel,update,setQuality,dispose}
}
