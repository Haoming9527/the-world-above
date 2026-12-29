// Arrange tulip bundles once, before shipping the instances. Keep all
// stem bases fixed in their own pails. Twisting a cut in place is cheaper
// than changing its lean or working length. No run-time collision solver.
import * as T from 'three'
import {assemble} from './fixture.mjs'
import {readFile,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

const {sin,cos,PI,pow}=Math
const Y=new T.Vector3(0,1,0)
const temp=new T.Vector3()
const heads=[]
const {kit}=assemble()
for(const [bucket,b] of kit.buckets.entries())if(b.type==='tulip'){
  for(const [slot,{m}] of b.starts.entries()){
    const foot=new T.Vector3(),quat=new T.Quaternion(),scale=foot.clone()
    m.decompose(foot,quat,scale)
    const heat=sin(foot.x*173.88+foot.y*476.37+foot.z*414.57)
    const turn=sin(foot.z*173.63-foot.x*221.71)
    const shape={
      // Test the broadest diameter. The outer ends of the heads narrow,
      // so a sphere here is more useful than an upright bounding box.
      centre:new T.Vector3(heat*.012,.465,.003+turn*.014),
      radius:scale.x*.027*(1+.17*heat),blades:[]
    }
    // Sample transverse lines spanning the full width of each upper
    // leaf, following its folded cross section and shader displacement.
    for(const [a,h,w,l,bend] of [[.85,.157,.021,.319,.038],[3.528,.19,.019,.301,.069],[5.22,.244,.016,.222,.039]]){
      for(let i=0;i<=9;i++){
        const v=.55+i*.05,A=a+.28*v+.074*sin(v*5.1+a)
        const y=h+l*v*(1-.089*v*v)
        const width=w*(.026+.974*pow(sin(PI*pow(v,.862)),.72))
        const row=[]
        for(const edge of [-1,0,1]){
          const radius=.002+pow(v,1.49)*bend+.286*Math.abs(edge)*w*sin(PI*v)
          const yy=y+.003*edge*sin(v*PI)
          const q=Math.min(1,2.24*yy)**2
          const x=(radius*sin(A)+edge*width*cos(A))*(1+.17*heat*q)+.012*heat*q
          const z=(radius*cos(A)-edge*width*sin(A))*(1+.17*heat*q)+.014*turn*q
          row.push(new T.Vector3(x,yy,z))
        }
        shape.blades.push([row[0],row[1]],[row[1],row[2]])
      }
    }
    const stem={bucket,slot,foot,quat,scale,shape}
    stem.base=stem.test=pose(stem)
    heads.push(stem)
  }
}

function pose(stem,yaw=0,dx=0,dy=0,dz=0){
  const {shape,foot,quat,scale}=stem
  const up=Y.clone().applyQuaternion(quat)
  const axis=up.clone().multiplyScalar(scale.y)
  axis.addScaledVector(new T.Vector3(dx,dy,dz),1/.465)
  const height=axis.length()
  const lean=new T.Quaternion().setFromUnitVectors(up,axis.normalize())
  const twist=new T.Quaternion().setFromAxisAngle(Y,yaw)
  const q=lean.multiply(quat).multiply(twist)
  const size=scale.clone()
  size.y=height
  const m=new T.Matrix4().compose(foot,q,size)
  const blades=shape.blades.map(([a,b])=>{
    const start=a.clone().applyMatrix4(m)
    const direction=b.clone().applyMatrix4(m).sub(start)
    return {start,direction,divisor:1/direction.lengthSq()}
  })
  return {centre:shape.centre.clone().applyMatrix4(m),radius:shape.radius,blades,q,height}
}

for(const h of heads){
  h.near=heads.filter(o=>h!==o&&o.base.centre.distanceToSquared(h.base.centre)<.25**2)
}

function leafClearance(a,b){
  let closest=Infinity
  for(const {start,direction,divisor} of a.blades){
    const offset=temp.subVectors(b.centre,start)
    const t=Math.min(1,Math.max(0,offset.dot(direction)*divisor))
    closest=Math.min(closest,offset.addScaledVector(direction,-t).lengthSq())
  }
  return Math.sqrt(closest)-b.radius
}

function cost(stem,cut){
  let value=0
  for(const other of stem.near){
    const b=other.test
    const d=cut.centre.distanceTo(b.centre)
    const contact=Math.min(0,d-cut.radius-b.radius-.009)
    const left=Math.min(0,leafClearance(cut,b)-.0075)
    const right=Math.min(0,leafClearance(b,cut)-.0075)
    value+=7*contact**2+left**2+right**2
  }
  return value
}

function check(){
  const pairs=[]
  let crown=0,leaf=0,max=0,minimum=1,adjusted=0
  for(const h of heads){
    const a=h.test
    if(a!==h.base){
      adjusted++
      max=Math.max(max,a.centre.distanceTo(h.base.centre))
      assert.ok(Math.abs(a.height-h.scale.y)<.083)
      assert.ok(Math.abs(a.q.length()-1)<1e-6)
    }
    for(const k of h.near){
      const b=k.test
      const gap=a.centre.distanceTo(b.centre)-a.radius-b.radius
      if(gap<0)crown++
      const blade=leafClearance(a,b)
      if(blade<0)leaf++
      if(gap<0||blade<0)pairs.push([h.bucket,h.slot,k.bucket,k.slot])
      minimum=Math.min(minimum,blade,gap)
    }
  }
  const result={heads:heads.length,adjusted,crown:crown/2,leaf,minimum,max}
  console.log(result)
  if(pairs.length&&pairs.length<8)console.log(pairs)
  return result
}

check()
const twists=[0]
for(let i=1;i<=8;i++){
  twists.push(i*PI/8)
  if(i<8)twists.push(-i*PI/8)
}
// Alternate among the worst pairs first. The 7.5 mm leaf margin and 9 mm
// head margin leave room for the small out-of-phase movement in the breeze.
for(let pass=0;pass<5;pass++){
  const work=heads.map(h=>[h,cost(h,h.test)]).sort((a,b)=>b[1]-a[1])
  if(work[0][1]===0)break
  for(const [stem] of work){
    let best=cost(stem,stem.test)
    if(!best)continue
    const consider=(yaw,x=0,y=0,z=0)=>{
      const trial=pose(stem,yaw,x,y,z)
      const score=cost(stem,trial)+1e-11*yaw*yaw+1e-6*(x*x+y*y+z*z)
      if(score<best){
        best=score
        stem.test=trial
      }
    }
    for(const yaw of twists){
      consider(yaw)
      if(best<1e-10)break
    }
    if(pass===0||best<1e-9)continue
    for(const radius of [.007,.014,.023,.034]){
      const n=8+pass*4
      for(let i=0;i<n;i++){
        const elevation=(2*i+1)/n-1
        const length=radius*Math.sqrt(1-elevation**2)
        const angle=i*2.39996323+pass
        for(const yaw of twists.slice(0,pass*2+1)){
          consider(yaw,sin(angle)*length,elevation*radius,cos(angle)*length)
        }
      }
      if(best<2e-9)break
    }
  }
}
// Verify every pair that could meet after adjusting the stems, including
// any which started outside our local search radius.
for(const h of heads)h.near=heads.filter(o=>h!==o&&o.test.centre.distanceToSquared(h.test.centre)<.35**2)
const result=check()
assert.equal(result.crown,0)
assert.equal(result.leaf,0)
assert.ok(result.minimum>.001)
assert.ok(result.max<.068)
const trim=x=>Math.round(x*1e7)/1e7
const lines=heads.filter(h=>h.base!==h.test).map(h=>{
  const cut=h.test
  return '  ['+[h.bucket,h.slot,...cut.q.toArray().map(trim),trim(cut.height)].join(',')+']'
})
const table='// Generated by scripts/flowers/spacing.mjs\n'+
  '// Pail, cut, orientation quaternion and length scale.\n'+
  'export const ties=[\n'+lines.join(',\n')+'\n]\n'
const path=process.env.OUTPUT||'src/flowers/ties.js'
if(process.argv.includes('--check'))assert.equal(await readFile(path,'utf8'),table)
else await writeFile(path,table)
