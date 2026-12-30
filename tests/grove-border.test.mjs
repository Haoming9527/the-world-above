import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import * as T from 'three'
import {lightRig} from '../src/base/day.js'
import {toXYZ} from '../src/base/space.js'
import {GROVE,createGrove} from '../src/grove/index.js'
import {borderShell} from '../src/grove/border.js'
import {gardensAtTheBend} from '../src/land/estate/yards/bend.js'
import {servicePlanting} from '../src/land/estate/yards/planting.js'

test('Both garden shrubs have a closed, upright mesh inside the nursery reservation',()=>{
  const mesh=borderShell(),ids=mesh.index.array
  const {position,secondForm,twig}=mesh.attributes
  assert.equal(ids.length/3,42)
  for(const shape of [position,secondForm]){
    const points=Array.from({length:shape.count},(_,i)=>new T.Vector3().fromBufferAttribute(shape,i))
    assert.equal(points.length,23)
    const {height,radius}=GROVE.shrub
    for(const {x,y,z} of points)assert(y<=height&&Math.hypot(x,z)<=radius)
    assert(points[0].y<0&&points.at(-1).y>1.7)
    assert.equal(twig.getX(0)+twig.getY(0),0)
    assert(twig.getX(points.length-1)>.2)
    const edges=new Set()
    const centre=new T.Vector3(0,.85,0)
    for(let j=0;j<ids.length;j+=3){
      const [a,b,c]=ids.subarray(j,j+3)
      const normal=points[b].clone().sub(points[a]).cross(points[c].clone().sub(points[a]))
      assert(normal.dot(points[a].clone().sub(centre))>.01,'A face is degenerate or inverted')
      for(const [from,to] of [[a,b],[b,c],[c,a]]){
        const k=from+','+to
        assert(!edges.has(k))
        edges.add(k)
      }
    }
    for(const edge of edges)assert(edges.has(edge.split(',').reverse().join(',')))
    assert.equal(points.length-edges.size/2+ids.length/3,2)
  }
  mesh.dispose()
})

test('The two planting schedules tag only their existing shrubs',()=>{
  const strand=[]
  gardensAtTheBend({plant:(id,s,z,o)=>strand.push({id,s,z,...o})})
  assert.equal(strand.filter(p=>p.reach==='border').length,556)
  assert.equal(strand.length,617)
  for(const {id,reach} of strand)assert.equal(reach,id==='shrub'?'border':undefined)
  const stems=[],trees=[]
  // An open, level survey retains every candidate. The browser measurement
  // counts only those that survive the real forest, paths and walls.
  const planted=servicePlanting({
    land:{height:()=>0},ways:{roads:{map:{addresses:[]}}},barriers:{grid:new Map()},
    woods:{
      plant:(id,s,z,o)=>trees.push({id,s,z,...o}),
      grove:{add:(id,p,q,size,variant,shade,reach)=>stems.push({id,p:p.clone(),size,reach})},
      forest:{query:()=>false}
    }
  },{shz:(s,z)=>({s,z})})
  assert.equal(planted.short,527)
  assert.equal(planted.tall,36)
  assert.equal(stems.length,planted.short)
  assert(trees.every(p=>p.id==='pear'&&p.reach===undefined))
  const beds=planted.beds.filter(b=>!b.tree)
  for(const [i,{s,h,z,size}] of beds.entries()){
    const stem=stems[i]
    assert.equal(stem.id,'shrub')
    assert.equal(stem.reach,'border')
    assert.equal(stem.size,size)
    assert(stem.p.distanceTo(toXYZ(s,h-.041*size,z))<1e-8)
  }
})

async function fixture(t){
  t.mock.method(globalThis,'fetch',async url=>new Response(await readFile('public'+url)))
  const shadows={scene:new T.Scene(),dirty(){}}
  const assets={loader:{loadAsync:async()=>new T.Texture()}}
  const grove=await createGrove(assets,lightRig(),{shadows})
  t.after(()=>grove.dispose())
  const camera=new T.PerspectiveCamera(58,1,.03,26000)
  function at(distance,y=.9){
    camera.position.set(0,y,distance)
    camera.lookAt(0,y,0)
    return grove.update(camera)
  }
  return {grove,at,shadows}
}

test('An ordinary shrub cannot borrow a neighbouring border fade or caster range',async t=>{
  const {grove,at,shadows}=await fixture(t)
  const identity=new T.Quaternion(),pos=new T.Vector3()
  grove.add('shrub',pos,identity,1,0)
  grove.add('shrub',pos.setX(1),identity,1,0,1,'border')
  grove.add('shrub',pos.setX(2),identity,1,1,1,'border')
  grove.add('shrub',pos.setX(3),identity,1,1,1,4.5)
  grove.add('shrub',pos.setX(4),identity,1,2,1,'border')
  grove.commit()
  const live=grove.group.children
  const shell=live.find(m=>m.geometry.name==='shrub-border')
  assert.equal(shell.instanceMatrix.count,2)
  for(const [i,shape] of [shell.geometry.attributes.position,shell.geometry.attributes.secondForm].entries()){
    const bounds=new T.Box3()
    for(const mesh of live)if(mesh.geometry.name.startsWith('shrub'+i+'-'))bounds.union(mesh.geometry.boundingBox)
    const sphere=bounds.getBoundingSphere(new T.Sphere())
    for(let j=0;j<shape.count;j++){
      const p=new T.Vector3().fromBufferAttribute(shape,j)
      const twig=shell.geometry.attributes.twig
      const wind=.081*1.69*twig.getX(j)+(.036+.021)*twig.getY(j)
      for(const size of [.31,1.1]){
        assert(sphere.distanceToPoint(p)*size+wind<.22,'Wind crosses culling margin')
        assert(Math.hypot(p.x,p.z)*size+wind<1.218*size+.118,'Wind crosses lane reservation')
      }
    }
  }
  const roots=mesh=>Array.from({length:mesh.count},(_,j)=>mesh.instanceMatrix.array[16*j+12])
  for(const [quality,d] of [[0,61],[2,86]]){
    grove.setQuality(quality)
    const stats=at(d)
    assert.equal(stats.street,2)
    assert.deepEqual(shadows.scene.children.flatMap(roots).sort(),[1,2])
    assert.deepEqual(roots(shell).sort(),[1,2])
    assert.equal(shell.count,2)
    for(let j=0;j<shell.count;j++)
      assert.equal(+(shell.instanceColor.getY(j)>1.5),roots(shell)[j]-1)
  }
  grove.setQuality(2)
  assert.equal(at(180).street,0)
  assert.equal(grove.stats.visible,3)
  const far=at(550)
  assert.equal(far.draws,1)
  assert.equal(far.triangles,84)
  assert.equal(far.submitted,2)
  assert.equal(at(1600).submitted,0)
  grove.reset()
  grove.setQuality(0)
  grove.add('shrub',pos.setX(0),identity,.31,0,1,'border',900)
  assert.equal(at(600,.28).lod[3],1)
  assert.equal(at(1100,.28).visible,0)
  let disposed=0
  const map=shell.material.uniforms.uTissue.value
  assert.equal(map.image.data.byteLength,8192)
  map.addEventListener('dispose',()=>disposed++)
  grove.reset()
  grove.add('shrub',pos.setX(0),identity,1,0)
  assert.equal(at(180).submitted,0)
  assert(!live.some(m=>m.geometry.name==='shrub-border'))
  grove.dispose()
  assert.equal(disposed,1)
})

test('Each scheduled root retains one complementary pair or one level through the approach',async t=>{
  const {grove,at}=await fixture(t)
  const root=new T.Vector3(),spin=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),.73)
  for(const variant of [0,1])for(const size of [.31,1.1])for(let quality=0;quality<4;quality++){
    grove.reset()
    grove.add('shrub',root,spin,size,variant,.85,'border')
    grove.setQuality(quality)
    const expected=new Float32Array(new T.Matrix4().compose(root,spin,new T.Vector3().setScalar(size)).elements)
    const seen=new Set()
    let last=1
    for(let d=.6;d<2000;d*=1.014){
      const {submitted}=at(d,.9*size)
      assert(submitted<=2)
      let sum=0,signed=0
      for(const mesh of grove.group.children){
        if(!mesh.visible||!mesh.material.colorWrite)continue
        assert.equal(mesh.count,1)
        assert.deepEqual(mesh.instanceMatrix.array,expected)
        assert(Math.abs(mesh.instanceColor.getZ(0)-.85)<1e-6)
        const weight=mesh.instanceColor.getX(0)
        sum+=Math.abs(weight)
        signed+=Math.sign(weight)
        seen.add(mesh.geometry.name)
      }
      if(submitted===2)assert.equal(signed,0)
      if(d<300)assert(Math.abs(sum-1)<.0002)
      assert(sum<=last+.0002)
      assert(last-sum<.09)
      last=sum
    }
    assert.equal(last,0)
    assert.deepEqual([...seen],[0,1,2].map(i=>'shrub'+variant+'-'+i).concat('shrub-border'))
  }
})
