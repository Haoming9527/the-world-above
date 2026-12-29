import assert from 'node:assert/strict'
import test from 'node:test'
import {Vector3} from 'three'
import {ears} from '../src/understory/ears.js'

const tiers=[
  {compact:true,detailed:false,triangles:108,stem:3,leaves:10,spike:3},
  {compact:true,detailed:true,triangles:165,stem:3,leaves:10,spike:3},
  {compact:false,detailed:false,triangles:480,stem:5,leaves:19,spike:4},
  {compact:false,detailed:true,triangles:1032,stem:9,leaves:42,spike:5}
]

// Each tiller starts with a tube, followed by leaves and a second tube.
// Measure contact at their common collar and at the attachment of each
// grain to the bent axis. Include the discrepancy the wind can introduce
// between the bent mesh and a vertex inside one of its spans.
function survey(g,tier,wind){
  const {compact,detailed,stem,leaves,spike}=tier
  const {position}=g.attributes
  const point=i=>{
    const p=new Vector3().fromBufferAttribute(position,i)
    p.x+=wind*p.y*p.y
    return p
  }
  const centre=i=>point(i).add(point(i+1)).add(point(i+2)).multiplyScalar(1/3)
  const stride=position.count/3
  const collars=[]
  let worst=0
  for(let i=0;i<3;i++){
    const base=i*stride,top=base+3*(stem-1),ear=top+3+leaves
    for(let j=0;j<3;j++){
      const root=point(base+j)
      assert.equal(root.y,0)
      assert.ok(root.length()<.012)
      assert.ok(point(top+j).distanceTo(point(ear+j))<1e-7,'Separated ear')
    }
    const axis=Array.from({length:spike},(_,j)=>centre(ear+3*j))
    const neck=axis[0]
    assert.ok(neck.y>.668&&neck.y<.751)
    collars.push(neck)
    if(!wind){
      const run=axis.reduce((sum,a,j)=>sum+(j?a.distanceTo(axis[j-1]):0),0)
      assert.ok(run>.073&&run<.092,'Ear length')
    }
    // All spikelets start on the centre line. The coarsest tier starts
    // its five awns there instead. Check the actual point-to-line gap.
    const gap=p=>{
      let best=Infinity
      for(let k=1;k<axis.length;k++){
        const a=axis[k-1],span=axis[k].clone().sub(a)
        const u=Math.max(0,Math.min(1,span.dot(p.clone().sub(a))/span.lengthSq()))
        best=Math.min(best,p.distanceTo(a.clone().addScaledVector(span,u)))
      }
      return best
    }
    let j=ear+spike*3+3 // Skip the triangular cap.
    const nodes=compact?(detailed?10:5):15
    for(let k=0;k<nodes;k++){
      worst=Math.max(worst,gap(point(j)))
      if(!compact&&detailed)assert.ok(point(j).equals(point(j+9)),'Split floret pair')
      if(compact)j+=detailed?([3,6,8,9].includes(k)?6:4):3
      else j+=detailed?19:(k?9:7)
    }
    assert.equal(j,base+stride)
  }
  assert.ok(worst<(wind?.00012:1e-7),'Detached grain')
  return {collars,worst}
}

test('Wheat maintains its roots, ear and spikelets across detail levels and a gust',t=>{
  let minHeight=1,maxHeight=0,maxRadius=0,gap=0,faces=0
  for(let seed=0;seed<128;seed++){
    let reference
    for(const tier of tiers){
      const g=ears(tier.compact,seed,tier.detailed)
      const {position:p,normal:n,pigment:c}=g.attributes
      assert.ok(g.isInstancedBufferGeometry)
      assert.equal(g.index.count,3*tier.triangles)
      assert.equal(n.count,p.count)
      assert.equal(c.count,p.count)
      let h=0
      const positions=[],normals=[]
      for(let i=0;i<p.count;i++){
        const pos=new Vector3().fromBufferAttribute(p,i)
        const normal=new Vector3().fromBufferAttribute(n,i)
        assert.ok(Math.abs(normal.length()-1)<1e-6)
        positions.push(pos)
        normals.push(normal)
        maxRadius=Math.max(maxRadius,Math.hypot(pos.x,pos.z))
        h=Math.max(h,pos.y)
      }
      assert.ok(c.array.every(x=>x>0&&x<=.9))
      minHeight=Math.min(minHeight,h)
      maxHeight=Math.max(maxHeight,h)
      for(let i=0;i<g.index.count;i+=3){
        const a=g.index.array[i],b=g.index.array[i+1],d=g.index.array[i+2]
        const ab=positions[b].clone().sub(positions[a])
        const ad=positions[d].clone().sub(positions[a])
        const face=ab.cross(ad)
        const average=normals[a].clone().add(normals[b]).add(normals[d])
        assert.ok(face.length()*.5>1e-7&&face.dot(average)>0,'Degenerate or reversed face')
        faces++
      }
      const {collars}=survey(g,tier,0)
      if(reference)assert.deepEqual(collars,reference)
      reference=collars
      gap=Math.max(gap,survey(g,tier,seed%2?.18:-.18).worst)
      g.dispose()
    }
  }
  assert.ok(minHeight>.78&&maxHeight<.9&&maxRadius<.19)
  t.diagnostic(faces+' faces, clump heights '+minHeight.toFixed(3)+' to '+maxHeight.toFixed(3)+
    ' m, maximum radius '+maxRadius.toFixed(3)+' m, maximum bent root gap '+(gap*1000).toFixed(4)+' mm')
})

