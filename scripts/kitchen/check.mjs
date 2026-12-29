/** Run from the project root with node scripts/kitchen/check.mjs. */
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshBVH } from 'three-mesh-bvh'
import { layout,surfaceSet } from '../../src/light/layout.js'
import { createKitchen } from '../../src/kitchen/index.js'
import { FLIGHT, path } from '../../src/kitchen/water.js'
import { SOURCE_Y, HIT_Y } from '../../src/kitchen/wash.js'
import { createSurfaces } from '../../src/surfaces/index.js'

const assets = new Set()
const asset = p => new URL('../../public'+p, import.meta.url)
const loader = { load(path) { assets.add(path); return new T.Texture() } }

// Parse exactly the shipped vertex and index buffers in Node. Suppress only
// image decoding, which the browser's asset loader exercises separately.
async function loadGLB(path) {
  assets.add(path)
  const bytes=await fs.readFile(asset(path))
  const size=bytes.readUInt32LE(12)
  const meta=JSON.parse(bytes.subarray(20,20+size))
  assert.equal(meta.images.length,3)
  meta.materials=[{name:'Asian pear'}]
  delete meta.images
  delete meta.textures
  const json=Buffer.from(JSON.stringify(meta))
  assert(json.length<=size)
  bytes.fill(32,20,20+size)
  bytes.set(json,20)
  const copy=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)
  return (await new GLTFLoader().parseAsync(copy,'')).scene
}

const compact=process.argv.includes('--compact')
const kit=await createKitchen({ loader, surface:createSurfaces(loader,{compact}), compact, loadGLB })
const chart=layout(surfaceSet(kit.group),40)
assert.equal([...assets].filter(s=>s.startsWith('/kitchen/compact/')).length,compact?20:0)
const { group, tap, drawer, update }=kit
const named=name=>{const obj=group.getObjectByName(name);assert(obj,name);return obj}
const near=(a,b,tol,label='')=>assert(Math.abs(a-b)<=tol,label+' ('+a+' expected '+b+' ± '+tol+')')
const box=obj=>new T.Box3().setFromObject(obj,true)
const meshCount={fixed:0,moving:0}
const materials=new Set()
const fixed=[], moving=[]
let triangles=0,bytes=0
group.updateMatrixWorld(true)
for(const url of assets) {
  const stat=await fs.stat(asset(url))
  assert(stat.size>0,url)
  if(url.startsWith('/kitchen/')) bytes+=stat.size
}
assert(bytes>0 && bytes<3_000_000)
group.traverse(m=>{
  if(!m.isMesh)return
  const mat=m.material
  assert(mat.isMeshStandardMaterial,mat.name)
  assert(mat.roughness>0 && mat.roughness<=1 && mat.metalness>=0 && mat.metalness<=1)
  if(mat.map)assert.equal(mat.map.colorSpace,T.SRGBColorSpace)
  for(const map of [mat.normalMap,mat.roughnessMap])if(map)assert.equal(map.colorSpace,T.NoColorSpace)
  materials.add(mat)
  const attrs=m.geometry.attributes
  for(const key of ['position','normal','uv'])assert(attrs[key],m.name+' '+key)
  if(mat.vertexColors)assert(attrs.color,m.name)
  for(const attr of Object.values(attrs))assert(attr.array.every(Number.isFinite),m.name)
  const n=new T.Vector3()
  for(let i=0;i<attrs.normal.count;i++){
    const length=n.fromBufferAttribute(attrs.normal,i).length()
    assert(length>.90 && length<1.10,'Invalid normal on '+m.name)
  }
  const {index}=m.geometry
  if(index)assert(index.array.every(i=>i<attrs.position.count))
  triangles+=(index||attrs.position).count/3
  meshCount[m.userData.dynamic?'moving':'fixed']++
  if(mat.transparent)return
  m.geometry.computeBoundingBox()
  m.bounds=m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld)
  if (m.userData.dynamic) moving.push(m)
  else fixed.push(m)
})
assert(triangles<95_000)
const closed=box(group)
assert(closed.min.x>=-1.65001 && closed.min.y>=-.00001 && closed.min.z>=0)
assert(closed.max.x<=1.65001 && closed.max.y<=2.9 && closed.max.z<=.65)
near(box(named('Honed aggregate counter with through cutout')).max.y,.91,1e-6)
near(drawer.z,.61,1e-6)
near(tap.z,.323,1e-6)

// Re-use the actual indexed topology for surface intersections and support.
// Cloning first preserves the original ordering for the ray and animation tests.
function geom(m){
  if (!m.checkGeometry) {
    const g=m.geometry.clone()
    g.boundsTree=new MeshBVH(g)
    m.checkGeometry=g
  }
  return m.checkGeometry
}
const relative=(a,b)=>a.matrixWorld.clone().invert().multiply(b.matrixWorld)
const overlap=(a,b)=>geom(a).boundsTree.intersectsGeometry(geom(b),relative(a,b))
const separation=(a,b)=>geom(a).boundsTree.closestPointToGeometry(geom(b),relative(a,b)).distance
const assertSupported=(support,body)=>{
  assert(!overlap(support,body),'Penetration of '+support.name+' by '+body.name)
  const d=separation(support,body)
  assert(d<.00005,body.name+' floats '+d+' m above '+support.name)
}
const bowls=named('Reading and preserves').children.filter(m=>m.name==='Nested rice bowl')
for(let i=1;i<bowls.length;i++)assertSupported(bowls[i-1],bowls[i])
const [serving,...pears]=named('Orchard pears').children
assert.equal(pears.length,3)
for(const pear of pears) {
  assertSupported(serving,pear)
  for(const other of pears)if(other!==pear)assert(!overlap(pear,other))
}
const rack=named('Draining dishes').children
const plates=rack.filter(m=>m.name==='Draining stoneware')
const wires=rack.filter(m=>m.material.name==='Polished steel')
const rails=rack.filter(m=>m.material.name==='steel')
assert.equal(plates.length,4)
for(const plate of plates){
  for(const piece of [...wires,...rails])assert(!overlap(plate,piece))
  assert(Math.min(...wires.map(w=>separation(plate,w)))<.00005)
  assert(Math.min(...rails.map(w=>separation(plate,w)))<.00005)
}

// Starting just below the aerator, a ray must pass through the worktop and
// terminate on the strainer, not a flat image or a box hidden below it.
const impact=path(FLIGHT)
const ray=new T.Raycaster(new T.Vector3(tap.x,SOURCE_Y-.005,tap.z+impact.z),new T.Vector3(0,-1,0))
const [hit]=ray.intersectObjects(fixed,false)
assert.equal(hit.object.parent.name,'Waste basket')
near(hit.point.y,HIT_Y,.0001)
near(impact.y,HIT_Y-SOURCE_Y,1e-9)
assert(impact.z>.004 && impact.z<.0045)

// Independent rotating-frame midpoint integration. The production model
// instead propagates in an inertial frame and rotates the observer.
let x=4.187-tap.z, y=-2560+54+SOURCE_Y, vx=0, vy=-.87
const ox=x, oy=y, omega=Math.sqrt(9.80665/2560)
const steps=2048, dt=FLIGHT/steps
for(let i=0;i<steps;i++) {
  const hx=x+vx*dt/2, hy=y+vy*dt/2
  const hvx=vx+(omega*omega*x+2*omega*vy)*dt/2
  const hvy=vy+(omega*omega*y-2*omega*vx)*dt/2
  x+=hvx*dt
  y+=hvy*dt
  vx+=(omega*omega*hx+2*omega*hvy)*dt
  vy+=(omega*omega*hy-2*omega*hvx)*dt
}
near(x-ox,-impact.z,1e-8)
near(y-oy,impact.y,1e-8)

// Sweep between both stops, and interrupt the drawer halfway on a second pass.
const stream=named('Recovery stream')
const [jet,spray]=stream.children
const joint=named('Mixer control')
const size=new T.Vector3()
let tests=0
function motion(t,on,open){
  update(t,on,open)
  group.updateMatrixWorld(true)
  for(const a of moving) {
    a.bounds.copy(a.geometry.boundingBox).applyMatrix4(a.matrixWorld)
    for(const b of fixed) {
      if(!a.bounds.intersectsBox(b.bounds))continue
      const contact=a.bounds.clone().intersect(b.bounds).getSize(size)
      if(Math.min(...contact.toArray())<1e-6)continue
      tests++
      assert(!overlap(a,b),'At t='+t+' s '+a.name+' penetrates '+b.name)
    }
  }
}
motion(0,false,false)
assert(!stream.visible)
for(let i=1;i<=60;i++) {
  const z=drawer.z
  motion(i/90,true,true)
  assert(drawer.z>=z)
  if(i===3)assert(stream.visible&&jet.visible&&!spray.visible)
}
assert(spray.visible && joint.rotation.x>.73)
assert(jet.geometry.attributes.position.array.every(Number.isFinite))
near(drawer.z,.945,1e-6)
near(box(group).max.z,.95105,1e-5)
for(let i=61;i<=120;i++){
  const z=drawer.z
  motion(i/90,false,false)
  assert(drawer.z<=z)
  if(i===64)assert(stream.visible&&jet.visible)
}
assert(!stream.visible && joint.rotation.x<.001)
near(drawer.z,.61,1e-6)
for(let i=121;i<=141;i++)motion(i/90,false,true)
assert(drawer.z>.7&&drawer.z<.86)
for(let i=142;i<=180;i++)motion(i/90,false,false)
near(drawer.z,.61,1e-6)
assert(tests>0)
console.log({compact,layout:chart.hash,triangles,materials:materials.size,meshCount,bytes,
  narrowPhaseTests:tests,flightSeconds:FLIGHT,deflectionMM:impact.z*1000})
