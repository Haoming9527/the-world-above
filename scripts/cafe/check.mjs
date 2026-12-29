/** Assembly checks on the actual Three.js geometry. Coordinates are metres. */
import * as T from 'three'
import {MeshBVH} from 'three-mesh-bvh'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {createSurfaces} from '../../src/surfaces/index.js'
import {createFieldSurfaces} from '../../src/fieldmats/index.js'
import {finishes} from '../../src/home/shell.js'
import {layout,surfaceSet} from '../../src/light/layout.js'
import {batchRoom} from '../../src/light/batch.js'
import {createCafe} from '../../src/cafe/index.js'
import {Barriers,BODY} from '../../src/controls/physics.js'
import {rects} from '../../src/cafe/press.js'
import assert from 'node:assert/strict'
import {stat} from 'node:fs/promises'

const urls=new Set()
const loader={load(path){urls.add(path);return new T.Texture()}}
async function model(compact){
  const surface=createSurfaces(loader,{compact})
  const field=createFieldSurfaces(loader,{compact})
  const assembly=await createCafe({loader,surface,field,compact},finishes(surface))
  assembly.room.updateMatrixWorld(true)
  assembly.distant.updateMatrixWorld(true)
  return assembly
}
const assemblies=[]
const transfer=[]
for(const compact of [false,true]){
  urls.clear()
  assemblies.push(await model(compact))
  let total=0
  for(const path of urls){
    const info=await stat(new URL('../../public'+path,import.meta.url))
    assert(info.size>0)
    if(path.startsWith('/cafe/'))total+=info.size
  }
  transfer.push(total)
}
const {room,glazing,distant,blocks,staff,seats,guest}=assemblies[0]
const V=(x,y,z)=>new T.Vector3(x,y,z)
const envelope=new T.Box3(V(-5.8,-.000001,-5.1),V(5.8,3.84,4.8))
const bounds=o=>new T.Box3().setFromObject(o,true)
const named=n=>{
  const o=room.getObjectByName(n)
  assert(o,n+' is missing')
  return o
}
const fail=[]
const check=(condition,description)=>{if(!condition)fail.push(description)}
const count=o=>(o.geometry.index||o.geometry.attributes.position).count/3
const microns=d=>Math.round(d*1e6)
function near(actual,expected,epsilon,label){
  check(Math.abs(expected-actual)<=epsilon,label+' expected '+expected+', measured '+actual)
}
function validate(tree){
  const bbox=bounds(tree)
  assert(envelope.containsBox(bbox))
  let triangles=0,meshes=0,vertices=0,transparent=0
  tree.traverse(o=>{
    assert(!o.userData.dynamic)
    if(!o.isMesh)return
    const g=o.geometry,mat=o.material
    assert(mat.isMeshStandardMaterial)
    if(mat.transparent)transparent++
    assert(mat.metalness>=0&&mat.metalness<=1&&mat.roughness>0&&mat.roughness<=1)
    for(const t of ['normalMap','roughnessMap','metalnessMap'])if(mat[t])assert.equal(mat[t].colorSpace,T.NoColorSpace)
    if(mat.map)assert.equal(mat.map.colorSpace,T.SRGBColorSpace)
    const {position,normal,uv,color}=g.attributes
    if(mat.vertexColors)assert(color,o.name)
    assert(normal&&uv&&position)
    for(const a of Object.values(g.attributes))assert(a.array.every(Number.isFinite),o.name)
    if(g.index)assert(g.index.array.every(n=>n<position.count))
    const n=V()
    for(let i=0;i<normal.count;i++){
      n.fromBufferAttribute(normal,i)
      if(Math.abs(n.lengthSq()-1)>.002){
        fail.push(o.parent.name+' / '+o.name+' invalid normal at '+i+' of '+normal.count)
        break
      }
    }
    triangles+=count(o)
    vertices+=position.count
    meshes++
  })
  return {triangles,meshes,vertices,transparent}
}
const local=validate(room),far=validate(distant)
assert.equal(local.transparent,1)
assert.equal(far.transparent,0)
assert.equal(glazing.userData.skipBake,true)
assert(local.triangles<=120000)
assert(far.triangles<3000&&far.meshes<=5)
assert(transfer.every(b=>b<1_300_000))
const records=surfaceSet(room)
const full=layout(records,41)
const compact=layout(surfaceSet(assemblies[1].room),41)
assert.equal(full.hash,compact.hash)
assert.deepEqual(local,validate(assemblies[1].room))
assert.deepEqual(far,validate(assemblies[1].distant))
for(const [id,[x,y,w,h]] of Object.entries(rects)){
  assert(Math.min(x,y,w,h)>0&&x+w<2048&&y+h<2048,id)
}
const meshes=new Map()
function shape(o){
  if(meshes.has(o))return meshes.get(o)
  const all=[]
  o.traverse(q=>{
    if(q.isMesh){
      const g=q.geometry.index?q.geometry.toNonIndexed():q.geometry.clone()
      for(const k of Object.keys(g.attributes))if(k!=='position')g.deleteAttribute(k)
      all.push(g.applyMatrix4(q.matrixWorld))
    }
  })
  const g=all.length>1?mergeGeometries(all):all[0]
  g.boundsTree=new MeshBVH(g)
  meshes.set(o,g)
  return g
}
const I=new T.Matrix4()
const distance=(a,b)=>shape(a).boundsTree.closestPointToGeometry(shape(b),I).distance
const overlaps=(a,b,offset=I)=>shape(a).boundsTree.intersectsGeometry(shape(b),offset)
let pairChecks=0,contacts=0
function disjoint(group,children,body=o=>o,tolerance=.000015){
  const boxes=children.map(o=>bounds(body(o)))
  for(let i=0;i<children.length;i++)for(let j=0;j<i;j++){
    pairChecks++
    const overlap=boxes[i].clone().intersect(boxes[j]).getSize(new T.Vector3())
    if(Math.min(...overlap.toArray())<=tolerance)continue
    const a=children[i],b=children[j]
    check(!overlaps(body(a),body(b)),group.name+' collision: '+a.name+' #'+i+' / '+b.name+' #'+j)
  }
}
function supports(upper,lower,gap=.00018){
  const d=distance(upper,lower)
  contacts++
  check(d<=gap,upper.name+' / '+lower.name+' gap '+microns(d)+' µm')
  return d
}
const stable=[]
for(const [name,value] of [['Pear crate','Storage pear'],['Citrus crate','Mandarin'],['Warm case','Rye roll']]){
  const b=named(name)
  const items=b.children.filter(o=>o.name===value)
  const rest=b.children.filter(o=>o.isMesh)
  const liners=b.children.filter(o=>o.name==='Liner')
  disjoint(b,items,o=>o.children[0])
  items.forEach((fruit,i)=>{
    const obj=fruit.children[0]
    if(name==='Warm case')supports(obj,liners[fruit.position.x>0?1:0])
    else if(i<20)supports(obj,rest[0])
    else{
      const gaps=fruit.userData.neighbors.map(k=>distance(obj,items[k].children[0])).sort((a,b)=>a-b)
      check(gaps[2]<.0001,'Citrus '+i+' has fewer than three supports')
      stable.push(gaps.slice(0,3).map(microns))
      contacts+=3
    }
    if(name!=='Warm case')for(const r of rest.slice(1)){
      if(bounds(r).intersectsBox(bounds(obj)))check(!overlaps(r,obj),name+' #'+i+' and '+r.name+' intersect')
    }
  })
}
for(const name of ['Family board','Late breakfast']){
  const group=named(name)
  disjoint(group,group.children)
  for(const piece of group.children){
    const surface=group.parent.getObjectByName('Polished crown')
    supports(piece,surface,piece.name==='Boat ticket'?.00055:.0002)
    check(!overlaps(surface,piece,new T.Matrix4().makeTranslation(0,.00005,0)),name+' / '+piece.name+' goes through table')
  }
}
const tray=named('House tray')
disjoint(tray,tray.children.filter(o=>o.isGroup))
for(const meal of tray.children.filter(o=>o.isGroup))supports(meal,tray.children[0])
const counter=named('Counter')
for(const name of ['House tray','Recovered heat urn','Counter tab','Warm case','Flowering pear','Pear crate','Citrus crate','Striped towel']){
  const o=named(name)
  supports(o,counter,.00032)
  check(!overlaps(counter,o,new T.Matrix4().makeTranslation(0,.000035,.000035)),name+' goes through counter')
}
const blade=named('Enamel disc')
check(bounds(blade).min.y>2.20,'Headroom under sign')
for(const [x,y,z] of staff){
  const person=new T.Box3(V(x-.298,.004,z-.269),V(x+.298,1.82,z+.269))
  room.traverse(o=>{
    if(!o.isMesh||o.material.transparent)return
    check(!person.intersectsBox(bounds(o)),o.parent.name+' obstructing staff clearance')
  })
}
for(const [i,[x,y,z,a]] of seats.entries()){
  const seat=named('Seat '+(i+1))
  near(bounds(seat).min.y,0,.00001,'Feet')
  const ray=new T.Raycaster(V(x+.002,.82,z+.001),V(0,-1,0))
  const [surface]=ray.intersectObject(seat)
  near(surface.point.y,y,.00018,'Seat height')
  const table=seat.parent.children.filter(o=>o.name==='Breakfast table')[i<3?0:1]
  const forward=V(Math.sin(a),0,Math.cos(a))
  const toTable=table.position.clone().sub(V(x,0,z))
  check(toTable.dot(forward)>.62&&toTable.normalize().dot(forward)>.97,'Seat direction')
  const knee=V(x,.588,z).addScaledVector(forward,.483)
  const high=new T.Raycaster(knee,V(0,1,0),0,.061)
  check(!high.intersectObject(table).length,'Knee clearance')
}
const gauge=named('92 °C')
near((-gauge.rotation.z-Math.PI/2)*180/Math.PI,145+92/120*249,.0001,'Thermometer reading')
const barriers=new Barriers()
for(const [x,z,w,d,a=0] of blocks)barriers.box(x,z,w,d,-.6,2.4,a)
let steps=0
function route(x0,z0,x1,z1){
  const begin=V(x0,0,z0),end=V(x1,0,z1)
  const n=Math.ceil(begin.distanceTo(end)/.045)
  for(let i=0;i<=n;i++){
    const p=begin.clone().lerp(end,i/n)
    const safe=barriers.resolve(p.clone())
    near(p.distanceTo(safe),0,.00005,'Route at '+p.toArray().join(', '))
    steps++
  }
}
route(guest[0],4.765,guest[0],guest[2])
route(-5.18,4.285,5.21,4.285)
route(-5.18,1.053,5.21,1.053)
const visitor=V(guest[0],0,.01)
barriers.resolve(visitor)
near(visitor.z,.6+BODY,.00001,'Visitor stops before the serving edge')
const batch=batchRoom(room,records)
const colourPass=batch.group.children.filter(o=>!o.userData.depthOnly)
const merged=colourPass.reduce((s,o)=>s+count(o),0)
assert.equal(merged+count(glazing),local.triangles)
const casting=batch.group.children.filter(o=>o.castShadow).reduce((sum,o)=>sum+count(o),0)
assert.equal(casting,merged)
console.log({local,far,transfer,hash:full.hash,charts:full.charts.length,vertexSamples:full.vertexCount,
  batches:colourPass.length+1,shadowDraws:batch.group.children.filter(o=>o.castShadow).length,pairChecks,contacts,citrusSupportsMicrons:stable,routeSamples:steps})
if(fail.length)throw Error('Assembly checks failed ('+fail.length+'). '+fail.slice(0,14).join(' • '))
