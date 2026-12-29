import * as T from 'three'
import assert from 'node:assert/strict'
import {assemble} from './fixture.mjs'
import {Player} from '../../src/controls/physics.js'
import {attention} from '../../src/controls/attention.js'
import {toSHZ,upAt} from '../../src/base/space.js'
import {deck,Forge,H,S,Z,machine} from '../../src/plummet/forge.js'
import {BALL} from '../../src/plummet/measure.js'
import {flight,mechanism} from '../../src/plummet/dynamics.js'
import {carriage,slide,cradle,gear,wheel,drive} from '../../src/plummet/hoist.js'
import {plummet} from '../../src/plummet/index.js'

const {kit,app}=assemble()
const summary={meshes:kit.parts.length}
const near=(a,b,t=1.e-6)=>assert.ok(Math.abs(a-b)<t,`${a} differs from ${b}`)
const p=new T.Vector3(),q=p.clone(),s=p.clone(),u=p.clone(),n=p.clone()
const tr=new T.Triangle()
const bounds=new T.Box3(),inverse=machine.mat.clone().invert()
const sphereRegion=new T.Box3(new T.Vector3(-1.259,.984,-.239),new T.Vector3(.238,16.026,.239))
let wrong=0,faces=0,vertices=0,flaws=[]
function triangles(parts,transform,region){
  const list=[]
  for(const {mesh} of parts){
    const {index,attributes:{position,normal,uv}}=mesh.geometry
    vertices+=position.count
    for(let i=0;i<position.count;i++){
      p.fromBufferAttribute(position,i);n.fromBufferAttribute(normal,i)
      near(n.length(),1,1.2e-6)
      assert.ok(Number.isFinite(uv.getX(i)+uv.getY(i)+p.lengthSq()))
      if(transform)bounds.expandByPoint(toSHZ(p,s))
    }
    for(let j=0;j<index.count;j+=3){
      const a=index.getX(j),b=index.getX(j+1),c=index.getX(j+2)
      tr.setFromAttributeAndIndices(position,a,b,c)
      const area=tr.getArea()
      assert.ok(area>0)
      faces++
      if(area>1e-8){
        tr.getNormal(n)
        const alignment=Math.max(...[a,b,c].map(i=>n.dot(q.fromBufferAttribute(normal,i))))
        if(alignment<-.12){
          wrong++
          if(flaws.length<6)flaws.push([mesh.name,j,alignment,tr.a.toArray()])
        }
      }
      if(transform)for(const v of [tr.a,tr.b,tr.c])v.applyMatrix4(transform)
      if(!region||region.intersectsTriangle(tr))list.push(tr.clone())
    }
  }
  return list
}
const staticNear=triangles(kit.parts,inverse,sphereRegion)
const moving=[carriage,slide,cradle].map(fn=>{
  const d=new Forge(app,kit.p,'moving');fn(d)
  return triangles(d.emit().parts)
})
summary.geometry={faces,vertices,wrong,flaws,bounds:bounds.toArray?.()||[bounds.min.toArray(),bounds.max.toArray()]}
assert.ok(bounds.min.x>=S-10.00005&&bounds.max.x<=S+10.00005&&bounds.min.z>=Z-10.0001&&bounds.max.z<=Z+10.0001)
function gap(tris,p,start=1){
  let min=start*start
  for(const tri of tris)min=Math.min(min,tri.closestPointToPoint(p,q).distanceToSquared(p))
  return Math.sqrt(min)
}
const min=[1,1,1,1],when=[0,0,0,0]
const tangent=flight.hit.tilt
const times=Array.from({length:680},(_,i)=>i*.05)
for(let i=0;i<290;i++)times.push(flight.stop-.063+i*.00051)
times.push(0,flight.stop)
for(const t of times){
  const state=mechanism(t)
  const {x,y,saddleX,saddleY,magnetX,magnetY,rail}=state
  const values=[
    gap(staticNear,p.set(x,y,0),min[0]),
    gap(moving[0],p.set(x,y-rail,0),min[1]),
    gap(moving[1],p.set(x-magnetX,y-magnetY,0),min[2]),
    gap(moving[2],p.set(x-saddleX,y-saddleY,0).applyAxisAngle(u.set(0,0,1),-tangent),min[3])
  ]
  values.forEach((a,i)=>{if(a<min[i]){min[i]=a;when[i]=t}})
}
summary.stroke={samples:times.length,minimumClearanceMillimetres:min.map(a=>(a-BALL.radius)*1000),when}

// Sample one whole repeat between the displayed rack and pinion. Use the
// actual tooth spans of each generator in the four separating axes.
const forging=fn=>{
  const spans=[]
  const k=new Forge(app,kit.p,'moving')
  k.box=(m,x,y,z,w,h,d)=>spans.push({x,y,z,w,h,d})
  fn(k)
  return spans
}
const rack=forging(drive).filter(b=>b.z===gear.z&&b.h<.02)
const pinion=forging(wheel)
assert.equal(pinion.length,gear.n)
const {w:a,h:b}=rack[0],{w:c,h:d}=pinion[0]
const {r,pitch}=gear
near(rack[1].y-rack[0].y,pitch)
near(gear.n*pitch,2*Math.PI*r)
let slack=Infinity
for(let i=0;i<=500;i++){
  const travel=i*pitch/500
  for(let j=-2;j<=2;j++){
    const t=Math.PI+(travel+j*pitch)/r,U=Math.cos(t),V=Math.sin(t)
    for(let index=-2;index<=3;index++){
      const x=r*U+gear.x-rack[0].x,y=r*V+travel-(index+.5)*pitch
      const sep=Math.max(
        Math.abs(x)-.5*(a+c*Math.abs(U)+d*Math.abs(V)),
        Math.abs(y)-.5*(b+c*Math.abs(V)+d*Math.abs(U)),
        Math.abs(x*U+y*V)-.5*(c+a*Math.abs(U)+b*Math.abs(V)),
        Math.abs(y*U-x*V)-.5*(d+b*Math.abs(U)+a*Math.abs(V)))
      slack=Math.min(slack,sep)
    }
  }
}
assert.ok(slack>0&&slack<.0005)
summary.stroke.rackClearanceMillimetres=1000*slack

let maximumCollision=0,maximumHeightError=0,seams=0
const ray=new T.Raycaster(),floorMeshes=kit.parts.map(v=>v.mesh)
function checkPath(x,z){
  p.set(S+x,H,Z+z)
  maximumCollision=Math.max(maximumCollision,app.barriers.resolve(q.copy(p)).distanceTo(p))
  const floor=app.ward.access.describe(p)
  assert.ok(floor,'Floor lost at '+p.toArray())
  maximumHeightError=Math.max(maximumHeightError,Math.abs(floor.h-H))
}
for(let i=0;i<=166;i++){
  const width=(i-83)*.02
  for(let j=0;j<=200;j++){
    checkPath(-10+.1*j,width)
    if(j<=100)checkPath(width,-10+.1*j)
  }
}
let seamGap=0
for(const [x,z] of [[-1,0],[1,0],[0,-1]]){
  for(let i=-64;i<=64;i++){
    const w=1.659*i/64,a=x*9.9997+z*w,b=z*9.9997+x*w
    ray.set(deck(a,.079,b),upAt(S+a).negate())
    const results=ray.intersectObjects(floorMeshes,false)
    assert.ok(results.length>0,'Open trail joint')
    seamGap=Math.max(seamGap,Math.abs(toSHZ(results[0].point).y-H))
    seams++
  }
}
summary.route={maximumCollision,maximumHeightError,seamGap,seams}
const camera=app.camera=new T.PerspectiveCamera(54,16/9,.01,1200)
const rig=app.user=new Player(camera,app.barriers)
const sounds=[]
app.sound={play(sound,position){sounds.push([sound,toSHZ(position).toArray()])}}
app.actions=attention(rig,camera,app.world,app.sound)
app.shadows={add(){},dirty(){}}
app.settings={tier:2}
app.scene=new T.Scene()
app.quay={light:{decorate(){}}}
const k=await plummet(app,{preview:true})
const sights={}
for(const id of ['switch','call','lever','story','entry']){
  rig.pose(...k.stops[id]);rig.align(0,true);camera.updateMatrixWorld(true)
  const gaze=app.actions.gaze()
  sights[id]=gaze?.id||null
  if(id==='entry'||id==='switch'){
    const range=new T.Box3()
    for(let i=0;i<=120;i++){
      const state=mechanism(i*.28)
      for(const h of [-BALL.radius,BALL.radius])range.expandByPoint(machine.point(state.x,state.y+h,0).project(camera))
    }
    sights[id+'Range']=[range.min.toArray(),range.max.toArray()]
    assert.ok(range.min.y>-.99&&range.max.y<.99)
  }
}
summary.sights=sights
// Multiple sight rays through the fixed structure. A fine wire may cover
// a sliver of the sphere, so measure visible diameter on both sides too.
const opaque=floorMeshes.filter(m=>!m.material.transparent)
const visible={}
const longer=[[-118.25,H,113.2],1.872830153120177,.3489287245754775,1.62]
for(const id of ['entry','east','walk','switch','longer']){
  const steps=id==='longer'?50:25
  rig.pose(...(k.stops[id]??longer))
  rig.align(0,true)
  camera.updateMatrixWorld(true)
  let minimum=1,hits=0,open=0,duration=0
  for(let j=0;j<=steps;j++){
    const st=mechanism((flight.stop+.0768)*j/steps)
    let count=0,seen=0
    for(let i=-2;i<=2;i++)for(let m=-2;m<=2;m++){
      if(i*i+m*m>6)continue
      p.set(i*.06,m*.06,0).applyQuaternion(camera.quaternion)
      q.copy(machine.point(st.x,st.y,0)).add(p).sub(camera.position)
      ray.far=q.length()-.132
      ray.set(camera.position,q.normalize())
      const obstruction=ray.intersectObjects(opaque,false)[0]
      if(!obstruction)count++
      seen++;hits++
    }
    open+=count
    if(count>=seen*.5)duration++
    minimum=Math.min(minimum,count/seen)
  }
  visible[id]={minimum,hits,fraction:open/hits,halfVisible:duration/(steps+1)}
  // A corner post masks part of the weight during a side view. No
  // sample should obscure the entire sphere. Keep the primary viewing
  // stations free of anything wider than a fine witness line or gasket.
  assert.ok(minimum>0&&duration/(steps+1)>.75)
  if(id==='longer')assert.ok(open/hits>.97)
  if(id==='entry'||id==='switch')assert.ok(minimum>.75&&open/hits>.95)
}
summary.sightRays=visible
rig.pose(...k.stops.switch)
rig.align(0,true)
k.update(camera,0)
assert.ok(app.actions.use(app.actions.gaze()))
assert.equal(k.clock.available,false)
assert.equal(app.actions.use('plummet-lever'),false)
for(let i=0;i<420;i++)k.update(camera,1/12)
assert.ok(k.clock.available)
assert.deepEqual(sounds.map(a=>a[0]),['switch','plummet-release','plummet-strike'])
summary.sounds=sounds
const compact=assemble(true)
assert.deepEqual(compact.kit.parts.map(v=>v.near.count),kit.parts.map(v=>v.near.count))
assert.deepEqual(compact.kit.parts.map(v=>v.mesh.geometry.attributes.position.count),kit.parts.map(v=>v.mesh.geometry.attributes.position.count))
console.log(JSON.stringify(summary,null,2))
assert.equal(maximumCollision,0)
assert.ok(maximumHeightError<.00001&&seamGap<.0002)
assert.ok(min.every(v=>v>=BALL.radius-.000005))
assert.equal(wrong,0)
for(const name of ['switch','call','lever'])assert.equal(sights[name],'plummet-lever')
assert.equal(sights.story,'plummet-history')
