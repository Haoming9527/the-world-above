/** Physical checks on the shipping meshes in library-local coordinates. */
import * as T from 'three'
import {MeshBVH} from 'three-mesh-bvh'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {createSurfaces} from '../../src/surfaces/index.js'
import {finishes} from '../../src/home/shell.js'
import {createLibrary} from '../../src/library/index.js'
import {layout,surfaceSet} from '../../src/light/layout.js'
import {batchRoom} from '../../src/light/batch.js'
import {LOWER,UPPER,LEDGE} from '../../src/library/structure.js'
import {books} from '../../src/library/books.js'
import fs from 'node:fs/promises'
import assert from 'node:assert/strict'

const asset=p=>new URL('../../public'+p,import.meta.url)
const box=m=>new T.Box3().setFromObject(m,true)
const close=(a,b,d,label)=>assert(Math.abs(a-b)<=d,label+' is '+a+', expected '+b+' ± '+d)
const urls=new Set()
const loader={load(path){urls.add(path);return new T.Texture()}}
async function build(compact){
  const surface=createSurfaces(loader,{compact})
  const m=finishes(surface),model=await createLibrary({loader,surface,compact},m)
  model.updateMatrixWorld(true)
  return {model,m}
}
const {model,m}=await build(false)
const named=name=>{
  const item=model.getObjectByName(name)
  assert(item,'Missing '+name)
  return item
}
const fixed=surfaceSet(model)
const study=layout(fixed,53)
const low=await build(true)
const pocket=layout(surfaceSet(low.model),53)
assert.equal(study.hash,pocket.hash,'Quality setting must preserve the lightmap correspondence')
assert.equal(study.records.length,pocket.records.length)
const sample=(x,y,z)=>new T.Vector3(x,y,z)
function bounds(a,b){return new T.Box3(sample(...a),sample(...b))}
const outline=box(model)
assert(bounds([-1.32,-.00001,0],[1.32,2.72,.698]).containsBox(outline))
const skirt=bounds([-1.42,0,0],[1.42,.093,.028])
const plant=bounds([-1.112,LOWER+.00003,.016],[-.812,LOWER+.385,.316])
const editions=[]
model.traverse(item=>{
  assert(!item.userData.dynamic)
  if(item.userData.edition!==undefined)editions[item.userData.edition]=item
})
assert.equal(editions.length,63)
assert.equal(books.length,editions.length)
let triangles=0,core=0
const materials=new Set()
const stock=new Set(Object.values(m))
for(const rec of fixed){
  const {m:part,g,mat}=rec
  materials.add(mat)
  const b=box(part)
  assert(!skirt.intersectsBox(b),part.name+' crosses existing moulding')
  assert(!plant.intersectsBox(b),part.name+' crosses reserved plant volume')
  assert(mat.isMeshStandardMaterial)
  assert.equal(mat.transparent,false)
  if(mat.map)assert.equal(mat.map.colorSpace,T.SRGBColorSpace)
  if(mat.normalMap)assert.equal(mat.normalMap.colorSpace,T.NoColorSpace)
  assert(mat.roughness>0&&mat.roughness<=1&&mat.metalness>=0&&mat.metalness<=1)
  const {position,normal,uv,color}=g.attributes
  assert(position&&normal&&uv)
  if(mat.vertexColors)assert(color,part.name)
  const n=new T.Vector3()
  for(let i=0;i<normal.count;i++){
    const length=n.fromBufferAttribute(normal,i).length()
    assert(length>.90&&length<1.10,part.name+' invalid normal at '+i)
  }
  for(const attr of Object.values(g.attributes))assert(attr.array.every(Number.isFinite))
  if(g.index)assert(g.index.array.every(i=>i<position.count))
  triangles+=(g.index||position).count/3
}
assert(triangles<88_000)
for(const mat of materials)if(!stock.has(mat))core++
const libraryFiles=[]
for(const path of urls){
  const {size}=await fs.stat(asset(path))
  assert(size>0,path)
  if(path.startsWith('/library/'))libraryFiles.push({path,size})
}
const bytes=libraryFiles.reduce((n,u)=>n+u.size,0)
assert(bytes<1_000_000)

const shelves=named('Bracket shelves').children.filter(o=>o.material===m.oak)
assert.equal(shelves.length,2)
const ray=new T.Raycaster(sample(-.962,LOWER+.385,.166),sample(0,-1,0))
const [hit]=ray.intersectObjects(shelves,false)
close(hit.point.y,LOWER,1e-6,'Potted plant support')
const base=named('Built-in seat').children
const ledge=base.find(o=>Math.abs(o.position.y-.33075)<1e-6)
const back=base.find(o=>Math.abs(o.position.y-.556)<1e-6)
close(box(ledge).max.y,LEDGE,1e-6,'Bench finish')
const geometry=new Map()
function shape(item){
  if(geometry.has(item))return geometry.get(item)
  const parts=[]
  item.traverse(o=>{
    if(!o.isMesh||o.name==='Block print')return
    const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()
    for(const k of Object.keys(g.attributes))if(k!=='position')g.deleteAttribute(k)
    parts.push(g.applyMatrix4(o.matrixWorld))
  })
  const result=parts.length===1?parts[0]:mergeGeometries(parts)
  result.boundsTree=new MeshBVH(result)
  geometry.set(item,result)
  return result
}
const identity=new T.Matrix4()
const meets=(a,b)=>shape(a).boundsTree.intersectsGeometry(shape(b),identity)
const distance=(a,b)=>shape(a).boundsTree.closestPointToGeometry(shape(b),identity).distance
const support=(a,b,d)=>{
  const gap=distance(a,b)
  assert(gap<d,a.name+' and '+b.name+' separated by '+gap+' m')
  return gap
}
const bookBounds=editions.map(box)
let tested=0
const stacked=new Map([[13,12],[14,13],[15,14],[57,56],[58,57],[59,58],[62,61]])
for(let i=0;i<editions.length;i++){
  const book=editions[i]
  assert.equal(book.name,books[i][0])
  const t=stacked.get(i)
  const under=t!=null?editions[t]:i>=61?ledge:shelves[i>=31?1:0]
  support(book,under,.00015)
  for(let j=i+1;j<editions.length;j++){
    tested++
    const a=bookBounds[i],b=bookBounds[j]
    if(!a.intersectsBox(b))continue
    const extent=a.clone().intersect(b).getSize(new T.Vector3())
    if(Math.min(...extent.toArray())<.00015)continue
    assert(!meets(book,editions[j]),'Volumes '+i+' and '+j+' intersect')
  }
}
assert.equal(tested,1953)
const lean=[[10,11],[16,17],[40,41]].map(([a,b])=>support(editions[a],editions[b],.0007))
const pad=named('Sitting surface')
const pillow=named('Saffron ticking')
const driver=named('Window bolster')
const left=driver.getObjectByName('Facing')
const gaps=[]
for(const name of ['Window bolster','Table bolster','Saffron ticking']){
  const cushion=named(name)
  for(const piece of cushion.children){
    assert(!meets(piece,pad),name+' penetrates the pad')
    gaps.push(support(piece,pad,.00195))
  }
  if(cushion!==pillow){
    const rear=cushion.getObjectByName('Rear panel')
    assert(!meets(rear,back))
    gaps.push(support(rear,back,.0001))
  }
}
assert(!meets(left,pillow))
gaps.push(support(left,pillow,.0001))
assert(!meets(named('Silk marker'),ledge))
const ribbon=support(named('Silk marker'),ledge,.0002)
const pin=named('Counterweight')
close(pin.rotation.z,Math.PI*.75,.00001,'Inactive needle')
const batches=batchRoom(model,fixed)
const colourPass=batches.group.children.filter(o=>!o.userData.depthOnly)
assert.equal(colourPass.length,materials.size)
const after=colourPass.reduce((v,o)=>v+o.geometry.index.count/3,0)
assert.equal(after,triangles)
const microns=d=>Math.round(d*1e6)
console.log({triangles,parts:fixed.length,batches:materials.size,newMaterials:core,
  sheets:study.charts.length,vertices:study.vertexCount,bytes,
  supportedVolumes:editions.length,testedPairs:tested,
  bookLeanMicrons:lean.map(microns),upholsteryMicrons:gaps.map(microns),ribbonMicrons:microns(ribbon)})
