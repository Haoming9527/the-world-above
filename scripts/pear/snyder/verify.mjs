/** Physical checks on the decoded shipped streams. All lengths in metres. */
import assert from 'node:assert/strict'
import {readFileSync,statSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import {Box3,Triangle} from 'three'
import {SNYDER} from '../../../src/pear/snyder.js'
import {decodeGrove} from '../../../src/grove/decode.js'
import {buds} from './blossom.mjs'
import {U,W,N,V,code as K} from './shape.mjs'

const folder=resolve(process.argv[2]??fileURLToPath(new URL('../../../public/snyder',import.meta.url)))
const payload=['shoot.bin','silk.webp','lamina.webp'].reduce((sum,name)=>sum+statSync(resolve(folder,name)).size,0)
assert.ok(payload<=1000000,payload+' bytes')
const lib=await decodeGrove(readFileSync(resolve(folder,'shoot.bin')))
assert.equal(lib.size,8)
const flower=V(...SNYDER.flower),tie=V(...SNYDER.tie)
const tag=new Box3(V(-.16,1.308,.028),V(.14,1.486,.194))
const stake=V(-.049,0,-.042),disk=V(),q=V(),radial=V(),triangle=new Triangle()
const results={bytes:payload,meshes:{},levels:[]}
const mm=x=>Math.round(x*1e6)/1e3

for(const [name,mesh] of lib){
  const {position:p,normal:n,uv,twig}=mesh.attributes,index=mesh.index.array
  const count=p.count
  const kind=i=>twig.array[4*i+2]
  const isCane=name.startsWith('cane')
  const isTree=isCane||name.startsWith('spur')
  const level=Number(name.at(-1))
  const anchor=isCane?V(0,.8,0):isTree?flower:V()
  const vertices=Array.from({length:count},(_,i)=>V().fromBufferAttribute(p,i).add(anchor))
  const parts=new Uint32Array(count).map((_,i)=>i)
  function root(j){while(parts[j]!==j)j=parts[j];return j}
  function join(i,j){const a=root(i),b=root(j);if(a!==b)parts[b]=a}
  const slices=new Map()
  const ring=[]
  let radius=0,height=0,ground=Infinity,farthest=0,clear=Infinity,zmin=Infinity,zmax=-Infinity
  for(const [i,P] of vertices.entries()){
    const len=q.fromBufferAttribute(n,i).length()
    assert.ok(Number.isFinite(P.length())&&Math.abs(len-1)<.008)
    assert.ok(uv.getX(i)>=0&&uv.getX(i)<=1&&uv.getY(i)>=0&&uv.getY(i)<=1)
    assert.ok(kind(i)<=K.pollen)
    if(!isTree)continue
    radius=Math.max(radius,Math.hypot(P.x,P.z))
    ground=Math.min(ground,P.y)
    height=Math.max(height,P.y)
    if(isCane&&kind(i)===K.bark&&Math.abs(P.y-tie.y)<.00012){
      ring.push(P.distanceTo(tie))
      assert.equal(twig.getY(i),0)
    }
    radial.subVectors(P,flower)
    if(kind(i)===K.petal)farthest=Math.max(farthest,Math.hypot(radial.dot(U),radial.dot(W)))
    if(kind(i)===K.anther){
      zmin=Math.min(zmin,radial.dot(N))
      zmax=Math.max(zmax,radial.dot(N))
    }
  }
  for(let i=0;i<index.length;i+=3){
    const a=index[i],b=index[i+1],c=index[i+2]
    assert.ok(a<count&&b<count&&c<count)
    assert.ok(kind(a)===kind(b)&&kind(b)===kind(c))
    join(a,b);join(b,c)
    triangle.set(vertices[a],vertices[b],vertices[c])
    assert.ok(triangle.getArea()>1e-17,'Collapsed face '+name+' '+i/3)
    if(!isTree)continue
    assert.equal(tag.intersectsTriangle(triangle),false,'Touching the accession label '+name)
    triangle.a.y=triangle.b.y=triangle.c.y=0
    if(triangle.getArea()>1e-18)triangle.closestPointToPoint(stake,disk)
    else{
      disk.copy(triangle.a)
      for(const [x,y] of [[triangle.a,triangle.b],[triangle.b,triangle.c],[triangle.c,triangle.a]]){
        radial.subVectors(y,x)
        const t=Math.max(0,Math.min(1,q.subVectors(stake,x).dot(radial)/Math.max(1e-22,radial.lengthSq())))
        q.copy(x).addScaledVector(radial,t)
        if(q.distanceTo(stake)<disk.distanceTo(stake))disk.copy(q)
      }
    }
    clear=Math.min(clear,disk.distanceTo(stake))
  }
  for(let i=0;i<count;i++){
    if(!slices.has(kind(i)))slices.set(kind(i),new Set())
    slices.get(kind(i)).add(root(i))
  }
  const components=k=>slices.get(k)?.size||0
  results.meshes[name]=index.length/3
  if(!isTree)continue
  assert.ok(radius<=SNYDER.radius,'Maximum spread '+name+' '+radius)
  assert.ok(height<=SNYDER.height,'Tip height '+name+' '+height)
  assert.ok(clear>.018,'Touching nurse stake '+name+' '+clear)
  if(isCane){
    assert.ok(ground<-.032&&height>1.594)
    assert.ok(ring.length>=6&&ring.every(x=>Math.abs(x-SNYDER.stem)<.00003),ring.toString())
    results.levels[level]={height:mm(height),radius:mm(radius),stakeGap:mm(clear-.018),tieRadius:mm(Math.max(...ring))}
  }else{
    assert.equal(components(K.petal),5)
    assert.equal(components(K.bud),buds.length*(level?1:6))
    assert.equal(components(K.thread),level===2?0:20)
    assert.equal(components(K.style),level===2?0:10)
    assert.equal(components(K.anther),[60,20,0][level])
    assert.ok(farthest>=.0125&&farthest<=.0175)
    results.levels[level].corollaEnvelope=mm(2*farthest)
    if(level!==2){
      const z=radial.subVectors(V(...SNYDER.anthers),flower).dot(N)
      assert.ok(zmin<=z&&zmax>=z)
      results.levels[level].antherPlane=[mm(zmin),mm(z),mm(zmax)]
    }
  }
}
const range=V(...SNYDER.eye).distanceTo(V(...SNYDER.anthers))
assert.ok(range>.25&&range<.26)
results.focus=mm(range)
console.log(JSON.stringify(results,null,2))

