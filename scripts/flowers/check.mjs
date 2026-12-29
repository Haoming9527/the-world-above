// Physical checks on the generated market and browser-independent motion.
import * as T from 'three'
import assert from 'node:assert/strict'
import {stat} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {assemble} from './fixture.mjs'
import {S,H,Z,point,ramp} from '../../src/flowers/site.js'
import {toSHZ,upAt} from '../../src/base/space.js'
import {applyLight} from '../../src/flowers/paint.js'
import {specimen} from '../../src/flowers/botany.js'
import {fresh} from '../../src/flowers/fresh.js'
import {ties} from '../../src/flowers/ties.js'
import {animateHouse} from '../../src/flowers/motion.js'
import {openPress} from '../../src/flowers/press.js'
import {staticHouse} from '../../src/flowers/packed.js'
import {tile} from '../../src/flowers/tiles.js'

const A=new T.Vector3(),B=A.clone(),C=A.clone(),N=A.clone()
const {kit:k,app}=assemble()
const count=k.parts.reduce((n,v)=>n+v.mesh.geometry.attributes.position.count,0)
const tris=k.parts.reduce((n,v)=>n+v.near.count/3,0)
const visible=k.parts.map(p=>p.mesh)
const near=(actual,expected,tol=.00006)=>assert(Math.abs(actual-expected)<=tol,actual+' differs from '+expected)
let normalErrors=0
function mesh(g,exterior=true){
  const {position:p,normal:n}=g.attributes
  for(const a of Object.values(g.attributes))assert(a.array.every(Number.isFinite))
  for(let i=0;i<p.count;i++){
    const length=N.fromBufferAttribute(n,i).length()
    near(length,1,.003)
    if(exterior){
      toSHZ(A.fromBufferAttribute(p,i),B)
      assert(Math.abs(B.x-S)<24.501&&Math.abs(B.z-Z)<18.501)
      assert(B.y-H<12.21&&B.y-H>-.38)
    }
  }
  const indices=g.index.array
  for(let j=0;j<indices.length;j+=3){
    const a=indices[j],b=indices[j+1],c=indices[j+2]
    assert(a<p.count&&b<p.count&&c<p.count)
    A.fromBufferAttribute(p,a)
    B.fromBufferAttribute(p,b).sub(A)
    C.fromBufferAttribute(p,c).sub(A)
    B.cross(C)
    assert(B.lengthSq()>1e-22)
    if(exterior){
      N.fromBufferAttribute(n,a).add(A.fromBufferAttribute(n,b)).add(C.fromBufferAttribute(n,c))
      if(B.normalize().dot(N.normalize())<-.25)normalErrors++
    }
  }
}
for(const obj of visible)mesh(obj.geometry)
assert.equal(normalErrors,0)
const digest=kit=>{
  const h=createHash('sha256')
  for(const {mesh,level} of kit.parts){
    for(const a of Object.values(mesh.geometry.attributes))h.update(a.array)
    h.update(mesh.geometry.index.array)
  }
  return h.digest('hex')
}
const layout=digest(k)
assert.equal(layout,digest(assemble(true).kit))
let stems=0
for(const {starts} of k.buckets)for(const {m} of starts){
  assert(m.elements.every(Number.isFinite)&&m.determinant()>0)
  stems++
}
for(const type of new Set(k.buckets.map(b=>b.type))){
  for(let i=0;i<3;i++)mesh(specimen(type,i),false)
}
for(const [id,[u,v,w,h]] of Object.entries(tile))assert(u>=0&&v>=0&&u+w<=1536&&v+h<=1536,id)
const plates=await stat('public/flowers/press.webp'),table=await stat('public/flowers/daylight.webp')
assert(plates.size+table.size<=1048576)

const {barriers,ward}=app
let crossings=0,rays=0,gap=0
const cast=new T.Raycaster()
const support=visible.filter(m=>m.material.name==='Limestone'||m.material.name==='Apron')
for(const [x,z,len] of [[1,0,24.5],[0,1,18.5]])for(const w of [-1.5,0,1.5]){
  for(let i=0;i<=len*40;i++){
    const d=i*.05-len,X=d*x+w*z,zz=d*z+w*x
    const y=H+ramp(X,zz)
    const p=A.set(S+X,y,Z+zz)
    near(ward.access.floor(p.x,p.z,y).h,y)
    near(barriers.resolve(B.copy(p)).distanceTo(p),0)
    crossings++
    if(i%10===4){
      const q=point(X,.156,zz)
      const up=upAt(S+X)
      cast.set(q,up.negate())
      const hit=cast.intersectObjects(support,false)[0]
      assert(hit)
      gap=Math.max(gap,Math.abs(toSHZ(hit.point).y-y))
      rays++
    }
  }
}
assert(gap<.0024)
for(const [id,[xyz]] of Object.entries(k.stops)){
  const p=A.fromArray(xyz)
  near(barriers.resolve(B.copy(p)).distanceTo(p),0)
}
for(const v of k.visitors){
  const p=v.frame.intrinsic(...v.pose.slice(0,3))
  near(p.y,H+(v.seated?.45:0))
  if(!v.seated)near(barriers.resolve(B.copy(p)).distanceTo(p),0)
}
applyLight(k,null)
const actions=new Map()
app.time={hour:6.3}
app.actions.add=a=>actions.set(a.id,a)
app.shadows={add:()=>({}),dirty:()=>{}}
// Every adjusted stem keeps its submerged root, even as detail levels
// change. Check both framebuffer heights and repeated turns at each tier.
const roots=ties.map(([b,i])=>{
  assert.equal(k.buckets[b].type,'tulip')
  return k.buckets[b].starts[i].m.clone()
})
const flowers=fresh(k)
for(let j=0;j<ties.length;j++){
  const [b,i,x,y,z,w,h]=ties[j]
  const m=k.buckets[b].starts[i].m
  near(A.setFromMatrixPosition(m).distanceTo(B.setFromMatrixPosition(roots[j])),0,1e-8)
  near(A.setFromMatrixScale(m).y,h,1e-7)
  const q=new T.Quaternion()
  m.decompose(A,q,B)
  near(Math.abs(q.dot(new T.Quaternion(x,y,z,w).normalize())),1,1e-7)
}
const camera=new T.PerspectiveCamera(63,16/9,.038,26000)
const levels=[]
for(const height of [1080,2160,1080]){
  app.renderer={domElement:{height}}
  const byTier=[]
  for(let tier=0;tier<4;tier++){
    let peak=0
    for(let i=0;i<=35;i++){
      const z=2.43-i*.135
      camera.position.copy(point(6.65,1.62,z))
      camera.lookAt(point(6.72,1.19,-3.24))
      const count=flowers(camera,tier)
      assert.equal(count.flowers,stems)
      peak=Math.max(peak,count.triangles)
    }
    byTier.push(peak)
  }
  levels.push(byTier)
}
assert.deepEqual(levels[0],levels[2])
assert.deepEqual(levels[0].slice(0,3),levels[1].slice(0,3))
assert.ok(levels[1][3]>levels[0][3])
const c=animateHouse(k),press=openPress(k)
const lat=actions.get('flower-latch'),wheel=actions.get('flower-roll'),letter=actions.get('flower-letter')
const user={p:new T.Vector3(...k.stops.press[0])}
assert(!letter.enabled(user)&&lat.enabled(user))
let min=Infinity,max=-Infinity,extend=0,minDoor=Infinity,maxDoor=-Infinity
const p=c.shade.geometry.attributes.position,g=press.door.children[0].geometry.attributes.position
for(let j=0;j<2;j++){
  lat.use()
  wheel.use()
  for(let i=0;i<180;i++){
    c.update(5,1/120);press.update(5,1/120)
    for(let t=0;t<p.count;t++){
      min=Math.min(min,p.getY(t));max=Math.max(max,p.getY(t))
      extend=Math.max(extend,p.getZ(t))
    }
    for(let t=0;t<g.count;t++){
      toSHZ(A.fromBufferAttribute(g,t).applyMatrix4(press.door.matrixWorld),B)
      minDoor=Math.min(minDoor,B.y-H);maxDoor=Math.max(maxDoor,B.y-H)
    }
  }
  near(c.state.amount,1-j);near(press.state.amount,1-j)
  assert.equal(!!letter.enabled(user),!j)
}
assert(min>3.08&&max<3.83&&extend>.725)
assert(minDoor>.98&&maxDoor<1.48)
const fixed=staticHouse(k),lod=[]
for(const d of [0,45,76,128,260,880]){
  const stats={}
  fixed(point(d,3.96,0),d,1,stats)
  lod.push(stats.triangles)
}
assert.equal(lod[0],tris)
assert.equal(lod.at(-1),0)
assert(lod.every((v,i)=>!i||v<=lod[i-1]))
console.log({count,tris,stems,buckets:k.buckets.length,layout,visitors:k.visitors.length,
  barriers:barriers.items.length,crossings,rays,maxGap:gap,normalErrors,shade:[min,max,extend],
  lid:[minDoor,maxDoor],adjusted:ties.length,levels,lod,bytes:plates.size+table.size})
