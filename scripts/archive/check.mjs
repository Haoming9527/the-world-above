/** Validate the same indexed meshes, stencil positions and barriers as the browser. */
import * as T from 'three'
import {MeshBVH} from 'three-mesh-bvh'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import assert from 'node:assert/strict'
import {stat} from 'node:fs/promises'
import {fixture,layout} from './study.js'
import {createSurfaces} from '../../src/surfaces/index.js'
import {batchRoom} from '../../src/light/batch.js'
import {Barriers,BODY,HEAD} from '../../src/controls/physics.js'
import {crown,tables} from '../../src/archive/desks.js'
import {folio,notices} from '../../src/archive/folio.js'
import {pocket,size as sheet} from '../../src/archive/pocket.js'
import {V,inkUV} from '../../src/archive/craft.js'

const urls=new Set(),loader={load(name){urls.add(name);return new T.Texture()}}
const problems=[],test=(condition,what)=>{if(!condition)problems.push(what)}
const bounds=o=>new T.Box3().setFromObject(o,true)
const tris=o=>(o.geometry.index||o.geometry.attributes.position).count/3
const um=v=>Math.round(v*1e6)
function near(value,target,tolerance,label){
  test(Math.abs(value-target)<tolerance,label+' expected '+target+' got '+value)
}
function compare(g,far){
  const b=bounds(g),ideal=new T.Box3(V(-7.5,0,-10),V(7.5,4.28,.337))
  near(b.min.distanceTo(ideal.min),0,.000002,'Lower limits')
  near(b.max.distanceTo(ideal.max),0,.000002,'Upper limits')
  let parts=0,vertices=0,triangles=0,dynamic=0,transparent=0
  g.traverse(o=>{
    if(o.userData.dynamic)dynamic++
    if(!o.isMesh||o.userData.depthOnly)return
    const m=o.material,shape=o.geometry
    assert(m.isMeshStandardMaterial,o.name)
    assert(m.metalness>=0&&m.metalness<=1&&m.roughness>0&&m.roughness<=1,o.name)
    if(m.transparent)transparent++
    for(const k of ['normalMap','metalnessMap','roughnessMap'])if(m[k])assert.equal(m[k].colorSpace,T.NoColorSpace)
    if(m.map)assert.equal(m.map.colorSpace,T.SRGBColorSpace)
    const {position:p,normal:n,uv,color}=shape.attributes
    assert(n&&uv&&p,o.name)
    for(const a of Object.values(shape.attributes))assert(a.array.every(Number.isFinite),o.name)
    if(m.vertexColors)assert.equal(color?.count,p.count,o.name)
    if(shape.index)assert(shape.index.array.every(i=>i<p.count),o.name)
    for(let i=0;i<n.count;i++){
      if(Math.abs(n.getX(i)**2+n.getY(i)**2+n.getZ(i)**2-1)>.003){
        problems.push('Normal '+i+' of '+o.parent.name+' / '+o.name)
        break
      }
    }
    const a=V(),b=V(),c=V()
    for(let i=0;i<tris(o)*3;i+=3){
      const get=(p,j)=>p.fromBufferAttribute(shape.attributes.position,shape.index?shape.index.getX(i+j):i+j)
      get(a,0);get(b,1);get(c,2)
      if(b.sub(a).cross(c.sub(a)).lengthSq()<1e-25){
        problems.push('Collapsed triangle '+i/3+' of '+o.parent.name+' / '+o.name)
        break
      }
    }
    parts++;triangles+=tris(o);vertices+=p.count
  })
  assert.equal(dynamic,far?0:2)
  assert.equal(transparent,far?0:1)
  return {parts,vertices,triangles}
}
const assembled=[]
for(const compact of [false,true]){
  urls.clear()
  const data=await fixture({loader,surface:createSurfaces(loader,{compact}),compact})
  const chart=layout([data.room],38)
  for(const root of [data.room,data.distant]){
    root.position.set(0,0,0);root.quaternion.identity()
    root.updateMatrixWorld(true)
  }
  const near=compare(data.room,false),far=compare(data.distant,true)
  let bytes=0
  for(const path of urls){
    const info=await stat(new URL('../../public'+path,import.meta.url))
    assert(info.size>0)
    if(path.startsWith('/archive/'))bytes+=info.size
  }
  const packed=[...urls].filter(x=>x.startsWith('/archive/compact/'))
  assert.equal(packed.length,compact?2:0)
  const stats={near,far,hash:chart.hash,charts:chart.charts.length,vertexSamples:chart.vertexCount}
  assembled.push({data,stats,bytes})
}
assert.deepEqual(assembled[0].stats,assembled[1].stats)
assert(assembled[1].bytes<assembled[0].bytes)
// Check every compact UV against the original crop, including the relit
// handsheet, the four mechanical stations and the reduced street model.
function collectPrints(data){
  const result=[]
  for(const root of [data.room,data.distant]){
    root.traverse(part=>{
      if(part.material?.map?.name==='Quay lithographs')result.push(part.geometry.attributes.uv)
    })
  }
  return result
}
const sourcePrints=collectPrints(assembled[0].data),smallPrints=collectPrints(assembled[1].data)
assert.equal(sourcePrints.length,smallPrints.length)
const ids=new Set()
let remapped=0
for(let i=0;i<sourcePrints.length;i++){
  const a=sourcePrints[i],b=smallPrints[i]
  assert.equal(a.count,b.count)
  for(let j=0;j<a.count;j++){
    const px=a.getX(j)*2048,py=(1-a.getY(j))*2048
    const id=Object.keys(folio).find(key=>{
      const [x,y,w,h]=folio[key]
      return px>=x-.01&&px<=x+w+.01&&py>=y-.01&&py<=y+h+.01
    })
    assert(id,'Print sample outside the atlas')
    const [x,y,w,h]=folio[id],[u,v,r,s]=pocket[id]
    near(b.getX(j)*sheet[0],u+r*(px-x)/w,.002,'Compact U of '+id)
    near((1-b.getY(j))*sheet[1],v+s*(py-y)/h,.002,'Compact V of '+id)
    ids.add(id)
    remapped++
  }
}
assert.equal(ids.size,Object.keys(folio).length)
const {data,stats}=assembled[0]
const {room,roll,hand,turn,update,getPage,blocks,seats,cup,wheel}=data
const named=name=>{
  const item=room.getObjectByName(name)
  assert(item,'Missing '+name)
  return item
}
for(const [id,[x,y,w,h]] of Object.entries(notices)){
  assert(Math.min(x,y,w,h)>0&&x+w<=384&&y+h<=704,id)
}
for(const [id,[x,y,w,h]] of Object.entries(folio)){
  assert(Math.min(x,y,w,h)>0&&x+w<=2048&&y+h<=2048,id)
}

// Group selected parts in a common, rigid frame. The roller and handle stay in
// their home pose in the acceleration structures. Only their queries rotate.
const shapes=new Map(),I=new T.Matrix4()
function shape(o){
  if(shapes.has(o))return shapes.get(o)
  const list=[]
  function append(q){
    if(q.userData.dynamic&&q!==o||q.userData.depthOnly)return
    if(q.name==='Captured axle')return
    if(q.isMesh){
      const g=q.geometry.index?q.geometry.toNonIndexed():q.geometry.clone()
      for(const k of Object.keys(g.attributes))if(k!=='position')g.deleteAttribute(k)
      list.push(g.applyMatrix4(q.matrixWorld))
    }
    q.children.forEach(append)
  }
  if(Array.isArray(o))o.forEach(append)
  else append(o)
  const mesh=list.length>1?mergeGeometries(list):list[0]
  assert(mesh,'No test faces on '+o.name)
  mesh.boundsTree=new MeshBVH(mesh)
  shapes.set(o,mesh)
  return mesh
}
function gap(a,b,m=I,limit=Infinity){
  return shape(a).boundsTree.closestPointToGeometry(shape(b),m,{},null,0,limit)?.distance??limit
}
function intersect(a,b,m=I){
  return shape(a).boundsTree.intersectsGeometry(shape(b),m)
}
let pairChecks=0,contacts=0
function disjoint(items,label){
  const bb=items.map(bounds)
  for(let i=0;i<items.length;i++)for(let j=0;j<i;j++){
    const overlap=bb[i].clone().intersect(bb[j]).getSize(V())
    pairChecks++
    if(Math.min(...overlap.toArray())<.000018)continue
    test(!intersect(items[i],items[j]),label+' / '+items[i].name+' through '+items[j].name)
  }
}
function supported(obj,base,tol=.00017){
  const dist=gap(base,obj)
  contacts++
  test(dist<tol,obj.name+' floats by '+um(dist)+' microns')
  test(!intersect(base,obj,new T.Matrix4().makeTranslation(0,.000035,0)),obj.name+' penetrates its support')
}

const years=new Set()
let rows=0,books=0,boxes=0,volumes=0
const titles=new Set()
room.traverse(g=>{
  if(g.userData.volume!==undefined){volumes++;titles.add(g.userData.volume)}
  if(!g.name.startsWith('Shelf '))return
  rows++
  const label=g.parent.name+' / '+g.name
  const origin=g.getWorldPosition(V())
  const planks=g.parent.children.filter(o=>o.isMesh&&Math.abs(bounds(o).max.y-origin.y)<.00002)
  assert(planks.length)
  disjoint(g.children,label)
  for(const obj of g.children){
    if(obj.userData.volume!==undefined)books++
    if(['Clamshell','Cloth slipcase'].includes(obj.name)){
      boxes++
      const key=obj.children.find(o=>o.name.startsWith('Label')).name
      test(!years.has(key),'Duplicated filing reference '+key)
      years.add(key)
    }
    const bb=bounds(obj),local=bb.getCenter(V()).sub(origin)
    const h=bb.getSize(V())
    test(Math.abs(local.z)+h.z/2<.570,label+' side of '+obj.name)
    test(bb.max.y<origin.y+.317,label+' head of '+obj.name)
    test(Math.abs(local.x)-h.x/2>.0318,label+' back of '+obj.name)
    if(bb.min.y<origin.y+.01)supported(obj,planks)
    else {
      const rest=g.children.find(p=>p!==obj&&Math.abs(p.position.x-obj.position.x)<.001&&p.position.y<.001)
      assert(rest,obj.name)
      supported(obj,rest)
    }
  }
})
assert.equal(rows,32)
assert.equal(titles.size,216)
const personal=named('Reading in progress')
disjoint(personal.children,'Personal belongings')
const board=[]
room.traverse(o=>{if(o.name==='Oak writing surface')board.push(o)})
const rearTops=['Hydraulic plate','Block impressions'].flatMap(n=>named(n).children.filter(x=>x.isMesh&&Math.abs(bounds(x).max.y-.907)<.00001))
for(const o of personal.children){
  supported(o,bounds(o).max.z< -7?rearTops:board,.00039)
  if(o.name==='Returned books'){
    for(let i=1;i<o.children.length;i++)supported(o.children[i],o.children[i-1])
  }
}
const maple=named('Trident maple, 6258')
const ledges=[]
named('Quay Works • 5936').traverse(o=>{
  if(o.isMesh&&Math.abs(bounds(o).max.y-.459)<.00001)ledges.push(o)
})
supported(maple,ledges)
const plant=named('Rock planting')
const branches=name=>plant.children.filter(o=>o.name===name)
const roots=branches('Root'),trunks=branches('Trunk'),twigs=branches('Bough'),buds=branches('Bud')
let junctions=0,stems=0
for(const [items,mount] of [[roots,named('Soil')],[roots,named('Root stone')],[roots,trunks],
  [branches('Moss'),named('Soil')],[twigs,trunks],[buds,twigs]]){
  for(const item of items){
    test(intersect(item,mount),'Unattached '+item.name)
    junctions++
  }
}
const leaf=named('Trident foliage').geometry.attributes.position
assert.equal(leaf.count,buds.length*8*9)
for(const [i,bud] of buds.entries()){
  const axis=bud.matrix.clone().invert()
  for(let j=0;j<8;j++){
    const p=V().fromBufferAttribute(leaf,(i*8+j)*9+1).applyMatrix4(axis)
    test(Math.hypot(p.x,p.z)<.000001&&Math.abs(p.y)<=bud.geometry.parameters.height/2+.000001,
      'Leaf misses its bud by '+p.toArray())
    stems++
  }
}
const seatGroups=seats.map((pose,i)=>named('Reader '+(i+1)))
const carrier=named('Archive carrier')
const borrow=carrier.children.filter(x=>['Cloth binding','Page edges','Spine'].includes(x.name))
supported(carrier,carrier.parent.children.filter(x=>x!==carrier))
supported(borrow,carrier.children.filter(x=>!borrow.includes(x)))
disjoint([...seatGroups,named('Reading table 1'),named('Reading table 2')],'Seats')
for(const [i,[x,y,z,a]] of seats.entries()){
  const seat=seatGroups[i]
  near(bounds(seat).min.y,0,.000002,'Chair feet')
  const [support]=new T.Raycaster(V(x+.017,.74,z),V(0,-1,0)).intersectObject(seat)
  near(support.point.y,y,.0001,'Seated height')
  const id=i<4?0:1
  const forward=V(Math.sin(a),0,Math.cos(a))
  const knee=V(x,.585,z).addScaledVector(forward,.566)
  const ray=new T.Raycaster(knee,V(0,1,0),0,.081)
  test(!ray.intersectObject(named('Reading table '+(id+1))).length,'Knee clearance at seat '+i)
  const [cx,cz,w,d]=tables[id]
  test(Math.abs(knee.x-cx)<w/2&&Math.abs(knee.z-cz)<d/2+.09,'Seat '+i+' alignment')
  const hands=V(x,1.409,z).addScaledVector(forward,.67)
  const [top]=new T.Raycaster(hands,V(0,-1,0)).intersectObjects(board)
  near(top.point.y,crown,.0001,'Desk height')
}

const barriers=new Barriers()
for(const [x,z,w,d,yaw=0] of blocks)barriers.box(x,z,w,d,-.3,3.2,yaw)
// Check the same routes against the detailed meshes, including the bag,
// display cabinet and handwheel. Keep the bottom cap 0.1 mm off the floor.
const course=[shape(room),shape(roll),shape(hand)].map(mesh=>mesh.boundsTree)
const headroom=new T.Box3()
const axis=new T.Line3()
let pathSamples=0
function clear(x,z,radius=BODY){
  const p=V(x,0,z)
  const resolved=barriers.resolve(p.clone())
  near(p.distanceTo(resolved),0,.00001,'Collision at '+x+','+z)
  for(const [cx,cz,w,d,a=0] of blocks){
    const x0=(x-cx)*Math.cos(a)-(z-cz)*Math.sin(a)
    const z0=(x-cx)*Math.sin(a)+(z-cz)*Math.cos(a)
    const dx=Math.max(0,Math.abs(x0)-w/2),dz=Math.max(0,Math.abs(z0)-d/2)
    test(Math.hypot(dx,dz)+.0001>=radius,'Clear radius '+radius+' at '+x+', '+z)
  }
  axis.start.set(x,BODY+.0001,z)
  axis.end.set(x,HEAD-BODY,z)
  headroom.min.set(x-BODY,.0001,z-BODY)
  headroom.max.set(x+BODY,HEAD,z+BODY)
  for(const tree of course){
    test(!tree.shapecast({
      intersectsBounds:(b)=>b.intersectsBox(headroom),
      intersectsTriangle:t=>t.closestPointToSegment(axis)<BODY-.00001
    }),'A mesh crosses the walking route at '+x+', '+z)
  }
  pathSamples++
}
function route([x0,z0],[x1,z1],r){
  const n=Math.ceil(Math.hypot(x1-x0,z1-z0)/.034)
  for(let i=0;i<=n;i++)clear(x0+(x1-x0)*i/n,z0+(z1-z0)*i/n,r)
}
route([0,2.64],[0,-6.442],.750)
route([0,-6.442],[.748,-6.442],.750)
route([-6.123,-1.323],[5.925,-1.323],.397)
route([-6.123,-1.323],[-6.123,-8.316],.405)
route([5.925,-1.323],[5.925,-8.316],.405)
route([-6.123,-6.576],[5.925,-6.576],.417)
route([-6.123,-8.316],[-3.149,-8.316],.393)
route([5.925,-8.316],[3.149,-8.316],.393)
route([-3.21,-1.323],[-3.21,-2.619],.438)
route([3.587,-6.576],[3.587,-4.444],.438)
route([0,-2.378],[-3.35,-2.378])
route([0,-4.566],[3.438,-4.566])

// Look through the aperture from standing and seated eye levels.
const frame=named('Index drum')
const ref=roll.matrixWorld.clone().invert(),arm=hand.matrixWorld.clone().invert()
const parts=[roll,hand]
shape(frame);shape(roll);shape(hand)
let samples=0
const closest=[1,1]
for(let record=0;record<4;record++){
  assert.equal(getPage(),record)
  for(const y of [1.17,1.62]){
    const origin=V(-.086,y,-6.309)
    const dir=V(-.188,1.417,-7.778).sub(origin).normalize()
    const [hit]=new T.Raycaster(origin,dir).intersectObject(frame)
    assert.equal(hit.object.material.name,'Illuminated drum')
    const uv=inkUV('rain'+record,.5,.5)
    near(hit.uv.x,uv[0],.000002,'Displayed card U')
    near(hit.uv.y,uv[1],.000002,'Displayed card V')
  }
  assert.equal(turn(),(record+1)%4)
  for(let i=0;i<126;i++){
    update(1/120);frame.updateMatrixWorld(true)
    for(let j=0;j<2;j++){
      const m=parts[j].matrixWorld.clone().multiply(j?arm:ref)
      const d=gap(frame,parts[j],m,.026)
      closest[j]=Math.min(closest[j],d)
      if(d<.000001)test(!intersect(frame,parts[j],m),parts[j].name+' strikes casing on sample '+samples)
    }
    samples++
  }
}
assert.equal(getPage(),0)
assert.equal(turn(),1);assert.equal(turn(),2);assert.equal(turn(),2)
update(5)
assert.equal(getPage(),2)
turn();turn();update(3)
assert.equal(getPage(),0)
near(cup.y,.8377,.000001,'Tea level')
near(wheel.z,-7.40,.000001,'Wheel control target')
const batch=batchRoom(room)
const colour=batch.group.children.filter(o=>!o.userData.depthOnly)
const total=colour.reduce((n,o)=>n+tris(o),0)
let moving=0,movingDraws=0
for(const part of parts)part.traverse(o=>{
  if(o.isMesh&&!o.userData.depthOnly){moving+=tris(o);movingDraws++}
})
assert.equal(total+moving+tris(data.glazing),stats.near.triangles)
console.log({...stats,remapped,bytes:assembled.map(x=>x.bytes),staticDraws:colour.length,movingDraws,shadows:batch.group.children.filter(o=>o.castShadow).length,
  junctions,stems,rows,books,volumes,titles:titles.size,boxes,pairChecks,contacts,pathSamples,samples,clearanceMicrons:closest.map(um)})
if(problems.length)throw Error('Assembly issues ('+problems.length+'). '+problems.slice(0,24).join(' • '))
