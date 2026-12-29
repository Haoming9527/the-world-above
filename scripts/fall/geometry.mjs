import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {specimens} from '../../src/fall/forms.js'

// Topology, shape bounds and static support tests independent of the
// renderer. Check the volume-weighted bodies separately from membranes.
export function measure({form:g},closed){
  const vertices=g.attributes.position,tri=g.index.array
  const points=Array.from({length:vertices.count},(_,i)=>new Vector3().fromBufferAttribute(vertices,i))
  const edges=new Map(),v=new Vector3(),a0=new Vector3(),b0=new Vector3()
  const centre=new Vector3()
  let mass=0
  for(let k=0;k<tri.length;k+=3){
    const a=points[tri[k]],b=points[tri[k+1]],c=points[tri[k+2]]
    const area=.5*v.crossVectors(a0.subVectors(b,a),b0.subVectors(c,a)).length()
    assert.ok(Number.isFinite(area)&&area>1e-14)
    const weight=closed?a.dot(v.crossVectors(b,c))/6:area
    mass+=weight
    centre.addScaledVector(v.copy(a).add(b).add(c),weight/(closed?4:3))
    if(closed)for(let j=0;j<3;j++){
      const u=tri[k+j],w=tri[k+(j+1)%3]
      const key=Math.max(u,w)*65536+Math.min(u,w)
      const [n,s]=edges.get(key)||[0,0]
      edges.set(key,[n+1,s+(u>w?1:-1)])
    }
  }
  for(const [n,s] of edges.values())assert.ok(n===2&&s===0)
  assert.ok(mass>0)
  centre.divideScalar(mass)
  const feet=points.filter(p=>p.y<.0001)
  const angles=feet.map(p=>Math.atan2(p.z-centre.z,p.x-centre.x)).sort((x,y)=>x-y)
  const gap=Math.max(...angles.map((x,i)=>(angles[i+1]??angles[0]+2*Math.PI)-x))
  const low=Math.min(...points.map(p=>p.y))
  assert.ok(Math.abs(low)<1e-7&&feet.length>=2)
  g.computeBoundingBox()
  const size=g.boundingBox.getSize(new Vector3())
  const mm=q=>Math.round(q*100000)/100
  return {mm:size.toArray().map(mm),gap:+gap.toFixed(4),feet:feet.length,closed}
}

for(const compact of [false,true]){
  const shapes=specimens(compact)
  for(const [i,s] of shapes.entries()){
    const x=measure(s,[4,8,9].includes(i))
    assert.ok(x.gap<Math.PI,'Unbalanced '+s.name)
    console.log(compact?'compact':'full',s.name,x.mm,x.feet,x.gap)
  }
}
