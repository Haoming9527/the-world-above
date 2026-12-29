// UV seams are left paired on the close meshes. Distant silhouettes use
// the same scans welded before simplification, with a filtered colour field.
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {MeshoptSimplifier as reducer} from 'meshoptimizer'
const [folder,dest]=process.argv.slice(2)
const load=path=>readFileSync(join(folder,path))
const {stones,pad}=JSON.parse(load('specimens.json'))
const colours=load('mineral.rgb')
const scans=[1,2].map(i=>{
  const id='rock_moss_set_0'+i
  const {accessors,bufferViews,meshes}=JSON.parse(load(id+'.gltf'))
  const bin=load(id+'.bin')
  function read(i){
    const a=accessors[i],b=bufferViews[a.bufferView]
    const format=a.componentType===5126?Float32Array:Uint16Array
    const size=({VEC3:3,VEC2:2,SCALAR:1})[a.type]*a.count
    return new format(bin.buffer,bin.byteOffset+(a.byteOffset??0)+(b.byteOffset??0),size)
  }
  return i=>{
    const {attributes:a,indices}=meshes[i].primitives[0]
    return {
      position:read(a.POSITION).slice(),normal:read(a.NORMAL),uv:read(a.TEXCOORD_0).slice(),
      index:Uint32Array.from(read(indices))
    }
  }
})
function recenter(p){
  const min=[1e3,1e3,1e3],max=[-1e3,-1e3,-1e3]
  for(let i=0;i<p.length;i++){
    min[i%3]=Math.min(min[i%3],p[i]);max[i%3]=Math.max(max[i%3],p[i])
  }
  const extent=Math.max(...max.map((v,k)=>v-min[k]))
  for(let i=0;i<p.length;i++)p[i]=(p[i]-(min[i%3]+max[i%3])*.5)/extent
}
function geometry(source,id,lod) {
  const {position:p,normal:n,uv,index}=source
  let faces,error
  if(lod===0){
    const attrib=new Float32Array(p.length/3*5)
    for(let i=0;i<p.length/3;i++){
      attrib.set([n[3*i],n[3*i+1],n[3*i+2],uv[i*2]*4,uv[i*2+1]*2],i*5)
    }
    ;[faces,error]=reducer.simplifyWithAttributes(index,p,3,attrib,5,[.005,.005,.005,.147,.147],
      null,3*1300,.065,['RegularizeLight'])
  }else{
    const map=reducer.generatePositionRemap(p,3)
    const base=index.map(v=>map[v])
    ;[faces,error]=reducer.simplify(base,p,3,3*(lod===1?168:36),.41,['RegularizeLight','Sparse'])
  }
  const [from,count]=reducer.compactMesh(faces)
  const body=Buffer.alloc(4+count*16+faces.length*2)
  body.writeUInt16LE(count)
  body.writeUInt16LE(faces.length,2)
  const packed=new Int32Array(count)
  const map=new Map()
  const edges=new Map()
  for(let j=0;j<from.length;j++){
    const i=from[j]
    if(i>=count)continue
    const offset=4+i*16
    const u=uv[2*j],v=uv[2*j+1]
    const c=3*(Math.floor(u*192)+192*Math.floor(v*96))
    for(let k=0;k<3;k++){
      body.writeInt16LE(Math.round(p[3*j+k]*65534),offset+2*k)
      body.writeInt8(Math.round(Math.min(1,Math.max(-1,n[3*j+k]))*127),offset+10+k)
      body.writeUInt8(colours[c+k],offset+13+k)
    }
    body.writeUInt16LE(Math.round(u*65535),offset+6)
    body.writeUInt16LE(Math.round(v*65535),offset+8)
    const key=body.subarray(offset,offset+6).toString('hex')
    if(!map.has(key))map.set(key,map.size)
    packed[i]=map.get(key)
  }
  let degenerate=0
  for(let j=0;j<faces.length;j++){
    body.writeUInt16LE(faces[j],4+count*16+j*2)
    const a=packed[faces[j]],b=packed[faces[j%3===2?j-2:j+1]]
    const k=Math.min(a,b)*65536+Math.max(a,b)
    if(a===b)degenerate++
    edges.set(k,(edges.get(k)??0)+Math.sign(a-b))
  }
  const open=[...edges.values()].filter(v=>v!==0).length
  console.log('stone',id,lod,faces.length/3,count,Math.round(10000*error)/10000,open,degenerate)
  assert.equal(open,0);assert.equal(degenerate,0)
  return body
}
await reducer.ready
const head=Buffer.alloc(8)
head.write('TOE2');head.writeUInt32LE(stones.length,4)
const chunks=[head]
for(let i=0;i<stones.length;i++){
  const [set,mesh,x,y]=stones[i]
  const src=scans[set-1](mesh)
  recenter(src.position)
  const uv=src.uv
  for(let j=0;j<uv.length;j+=2){
    const u=Math.max(0,Math.min(1,uv[j]*3-x))
    const v=Math.max(0,Math.min(1,uv[j+1]*3-y))
    uv[j]=(i%4+pad+u*(1-2*pad))/4
    uv[j+1]=(Math.floor(i/4)+pad+v*(1-2*pad))/2
  }
  for(let lod=0;lod<3;lod++)chunks.push(geometry(src,i,lod))
}
writeFileSync(join(dest,'toe.bin'),Buffer.concat(chunks))
