// Compare the terrain's sun trace to independent piecewise integration.
// One isolated root produces a bilinear tent on a tangent plane. Within
// each interval the integrand has degree <= 4, so 3-point Gauss is exact.
import assert from 'node:assert/strict'
import {forestShadeGLSL as source} from '../../src/forest/ground.js'
import {C,L} from '../../src/base/space.js'
import {NX,NZ} from '../../src/forest/plan.js'

for(const token of ['6.35*spacing*exp2(-lod)','12.6*t','1.38-4.56*t*t-.38*width2','1.-.76*width2/weight','max(.076,dot(up,sun))'])
  assert.ok(source.includes(token),'Recheck the estimator after changing '+token)
const tent=x=>Math.max(0,1-Math.abs(x))
function exact(x,z,dx,dz){
  const cuts=[-.5,.5]
  for(const [a,b] of [[x,dx],[z,dz]])for(const edge of [-1,0,1]){
    const t=(edge-a)/b
    if(t>-.5&&t<.5)cuts.push(t)
  }
  cuts.sort((a,b)=>a-b)
  const f=t=>tent(x+dx*t)*tent(z+dz*t)*(.24+4.56*(.5-t)*(.5+t))
  let sum=0
  for(let j=1;j<cuts.length;j++){
    const h=(cuts[j]-cuts[j-1])*.5,mid=cuts[j]-h,step=Math.sqrt(.6)*h
    sum+=h*(8*f(mid)+5*(f(mid-step)+f(mid+step)))/9
  }
  return sum
}

function estimate(x,z,dx,dz,pairs){
  let sum=0
  for(let j=0;j<pairs;j++){
    const count=2*pairs
    const fraction=(j+.5)/count
    const weight=1.38-4.56*fraction*fraction-.38/(count*count)
    const t=fraction*(1-.76/(count*count*weight))
    const a=tent(x+dx*t)*tent(z+dz*t)
    const b=tent(x-dx*t)*tent(z-dz*t)
    sum+=(a+b)*weight
  }
  return sum
}

function check(){
  const errors=[],pairsSeen=new Set()
  let homogeneous=0,mean=0
  for(const compact of [0,1])for(const lod of [0,1,2,3]){
    const dx=C/NX*2**(compact+lod),dz=L/NZ*2**(compact+lod)
    for(const degrees of [3,5,6,8,12,17,21,26,39,45,60,75,89]){
      const angle=degrees*Math.PI/180,elevation=Math.max(.076,Math.sin(angle))
      const shield=q=>.957*(1-Math.exp(-2.1*q/elevation))
      const radius=5/12/4**(compact+lod)
      for(const heading of [0,.39,.91,.5*Math.PI]){
        const toward=Math.cos(angle)/elevation
        const x=toward*Math.cos(heading)/dx,z=toward*Math.sin(heading)/dz
        const n=Math.max(1,Math.min(9,Math.ceil(6.35*Math.hypot(x,z))))
        const weight=2*n
        pairsSeen.add(n)
        homogeneous=Math.max(homogeneous,Math.abs(estimate(0,0,0,0,n)/weight-1))
        for(const i of [-.9,-.5,0,.15,.78])for(const j of [-.9,-.5,0,.15,.78]){
          const expected=shield(radius*exact(i,j,x*12.6,z*12.6))
          const measured=shield(radius*estimate(i,j,x*12.6,z*12.6,n)/weight)
          const error=Math.abs(measured-expected)
          mean+=error
          errors.push(error)
        }
      }
    }
  }
  errors.sort((a,b)=>a-b)
  const n=errors.length
  return {n,counts:[...pairsSeen].sort(),homogeneous,mean:mean/n,
    p95:errors[Math.floor(.95*n)],p99:errors[Math.floor(.99*n)],max:errors.at(-1)}
}

const result=check()
console.log(result)
assert.equal(result.counts.length,9)
assert.ok(result.homogeneous<1e-14)
assert.ok(result.p95<.011)
assert.ok(result.max<.05)
