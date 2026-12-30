/** Test for connected closed branch surfaces in the delivered mesh. */
import {MeshBVH} from 'three-mesh-bvh'
import {readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {BufferGeometry,BufferAttribute,Matrix4,Vector3,Box3} from 'three'
import {decodeGrove} from '../../src/grove/decode.js'
const source=await readFile(new URL('../../public/forest/forks.bin',import.meta.url))
const meshes=await decodeGrove(source)
const identity=new Matrix4(),p=new Vector3()
for(const [name,m] of meshes){
  const ids=new Map(),positions=[],parent=[],triangles=[]
  const {position,twig}=m.attributes
  const root=k=>parent[k]===k?k:(parent[k]=root(parent[k]))
  function point(k){
    p.fromBufferAttribute(position,k)
    const label=p.toArray().join()
    if(ids.has(label))return ids.get(label)
    const j=ids.size;ids.set(label,j)
    positions.push(p.x,p.y,p.z)
    parent.push(j)
    return j
  }
  for(let i=0;i<m.index.count;i+=3){
    if((twig.array[m.index.getX(i)*4+2]&7)>=4)continue
    const [a,b,c]=[0,1,2].map(j=>point(m.index.getX(i+j)))
    parent[root(c)]=parent[root(b)]=root(a)
    triangles.push(a,b,c)
  }
  const pieces=new Map()
  for(let i=0;i<triangles.length;i+=3){
    const r=root(triangles[i])
    if(!pieces.has(r))pieces.set(r,[])
    pieces.get(r).push(...triangles.slice(i,i+3))
  }
  const attr=new BufferAttribute(Float32Array.from(positions),3)
  const parts=[]
  for(const [key,indices] of pieces){
    const g=new BufferGeometry()
    g.setAttribute('position',attr);g.setIndex(indices)
    const shape=new MeshBVH(g)
    g.boundsTree=shape
    g.boundingBox=shape.getBoundingBox(new Box3())
    parts.push({key,g,shape})
  }
  parts.sort((a,b)=>b.g.index.count-a.g.index.count)
  for(let i=0;i<parts.length;i++){
    const a=parts[i]
    for(let j=0;j<i;j++){
      const b=parts[j]
      if(root(a.key)===root(b.key))continue
      if(!a.g.boundingBox.intersectsBox(b.g.boundingBox))continue
      if(b.shape.intersectsGeometry(a.g,identity))parent[root(a.key)]=root(b.key)
    }
  }
  if(/^willow[01]-2$/.test(name))attachments(m,parts)
  const trees=[...new Set(parts.map(t=>root(t.key)))]
  const main=root(parts[0].key)
  const floating=parts.filter(t=>root(t.key)!==main)
  console.log(name,pieces.size,trees.length,'groups and',floating.length,'unjoined')
  assert.equal(floating.length,0,'Disconnected bough in '+name)
}
assert.equal(meshes.size,8)

// Streamers inherit a living branch end in the grove's nursery stock.
// Each two-triangle spray has one constant-v edge per triangle. Their
// midpoints are the hinges even when texture coordinates are mirrored.
function attachments(m,parts){
  const {position,twig,uv}=m.attributes
  const roots=[],elbows=[],skirts=[]
  for(let i=0;i<m.index.count;i+=3){
    const ids=[0,1,2].map(j=>m.index.getX(i+j))
    if((twig.array[ids[0]*4+2]&7)<4)continue
    ids.sort((a,b)=>uv.getY(a)-uv.getY(b))
    const [a,b,c]=ids
    const start=uv.getY(c)===uv.getY(b)
    const long=uv.getY(c)-uv.getY(a)>.20
    if(!start&&long)continue
    const centre=new Vector3().fromBufferAttribute(position,start?c:a)
    centre.lerp(p.fromBufferAttribute(position,b),.5)
    if(long)skirts.push(centre)
    else if(start)roots.push(centre)
    else elbows.push(centre)
  }
  assert(roots.length>0&&skirts.length>=roots.length)
  assert.equal(roots.length,elbows.length)
  const anchorage=Math.max(...roots.map(x=>Math.min(...parts.map(part=>part.shape.closestPointToPoint(x).distance))))
  const joint=Math.max(...skirts.map(x=>Math.min(...elbows.map(y=>y.distanceTo(x)))))
  // The edge midpoints can move by one quantization cell in the
  // compressed asset. Check both ends within a millimetre at rest.
  assert(anchorage<.001&&joint<.001)
  assert(elbows.every(x=>skirts.some(y=>y.distanceTo(x)<.001)))
  console.log('attachments',roots.length,skirts.length,anchorage,joint)
}
