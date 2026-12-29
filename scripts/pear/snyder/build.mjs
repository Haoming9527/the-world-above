/** Create all three tree levels, the shoot and the red mason bee.
 * The binary uses the same mesh stream as the grove with a local
 * quantization origin for the millimetre-scale tissues.
 */
import {mkdirSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {gzipSync} from 'node:zlib'
import {MeshoptEncoder} from 'meshoptimizer'
import {MeshBVH} from 'three-mesh-bvh'
import {Ray,DoubleSide} from 'three'
import {V,Surface,F,code as K,sin,cos} from './shape.mjs'
import {stem} from './stem.mjs'
import {blossom} from './blossom.mjs'
import {mason} from './bee.mjs'

const folder=resolve(process.argv[2]??fileURLToPath(new URL('../../../public/snyder',import.meta.url)))
const preview=!!process.env.PREVIEW
mkdirSync(folder,{recursive:true})
await MeshoptEncoder.ready

const clamp=x=>Math.min(1,Math.max(0,x))
function oct(x,y,z){
  const k=Math.abs(x)+Math.abs(y)+Math.abs(z)
  x/=k;y/=k
  return z<0?[(1-Math.abs(y))*(x<0?-1:1),(1-Math.abs(x))*(y<0?-1:1)]:[x,y]
}

function exposure(shape,geo,level){
  const independent=shape.id==='mason'||shape.id==='membrane'
  const samples=preview?4:independent?13:level?21:48
  const {position,normal}=geo.attributes
  const bvh=new MeshBVH(geo,{indirect:true})
  const light=new Uint8Array(position.count)
  const vectors=Array.from({length:samples},(_,i)=>{
    const y=1.-(i+.5)*2/samples,r=Math.sqrt(1-y*y),a=i*2.39996322973
    return V(r*cos(a),y,r*sin(a))
  })
  const ray=new Ray(),n=V(),e=shape.id==='cane'?.069:.011
  const limit=shape.id==='cane'?103:independent?12:34
  for(let i=0;i<position.count;i++){
    const type=shape.tags[i*3]
    if(type===K.wing||type===K.hair||type===K.fleece){light[i]=229;continue}
    ray.origin.fromBufferAttribute(position,i)
    n.fromBufferAttribute(normal,i)
    const soft=type>=K.leaf&&type<=K.sepal
    let visible=0,total=0
    for(const d of vectors){
      const dot=d.dot(n)
      const weight=Math.max(soft?.14:0,dot)*(independent?1.:.38+.62*Math.max(0,d.y))
      if(weight<=0)continue
      total+=weight
      ray.direction.copy(d)
      const hit=bvh.raycastFirst(ray,DoubleSide,e,limit)
      let contribution=1
      if(hit)contribution-=.83*Math.exp(-1.81*hit.distance/limit)
      if(shape.id==='cane'&&d.y<0.)contribution*=1.-.55*Math.exp(-Math.max(0,ray.origin.y)*.031)
      visible+=weight*contribution
    }
    light[i]=Math.round(255*(.14+.86*visible/Math.max(.00001,total)))
  }
  return light
}

const catalog=[],parts=[]
function pack(shape,level=0){
  const mesh=shape.geometry()
  const {position:p,normal}=mesh.attributes
  const indices=Uint32Array.from(shape.index)
  const [lookup,n]=MeshoptEncoder.reorderMesh(indices,true,true)
  if(n>=65536)throw Error('Geometry exceeds 16 bit range')
  const ambient=exposure(shape,mesh,level)
  const origin=shape.center.toArray()
  let radius=.1
  for(let i=0;i<p.array.length;i++)radius=Math.max(radius,Math.abs(p.array[i]-origin[i%3]))
  const q=Math.floor(32760140/radius)
  const data=new Uint8Array(n*16)
  const w=new DataView(data.buffer)
  for(let i=0;i<p.count;i++){
    const at=lookup[i]*16
    const [x,y]=oct(normal.getX(i),normal.getY(i),normal.getZ(i))
    if(!Number.isFinite(x+y))throw Error('Bad normal '+i)
    for(let d=0;d<3;d++)w.setInt16(at+2*d,Math.round((p.array[3*i+d]-origin[d])*q*.001),true)
    w.setInt8(at+6,Math.round(127*x));w.setInt8(at+7,Math.round(127*y))
    const type=shape.tags[3*i]
    for(let d=0;d<2;d++){
      const uv=shape.uv[2*i+d]
      if(!(uv>=0&&uv<=1))throw Error('Invalid UV '+uv)
      w.setUint16(at+8+2*d,Math.round(uv*((type&7)<4?2048:65535)),true)
    }
    data[at+12]=Math.round(255*clamp(shape.tags[3*i+1]*.5))
    data[at+13]=Math.round(255*clamp(shape.tags[3*i+2]))
    data[at+14]=type
    data[at+15]=ambient[i]
  }
  const vertices=MeshoptEncoder.encodeVertexBufferLevel(data,n,16,3)
  const faces=MeshoptEncoder.encodeIndexBuffer(new Uint8Array(indices.buffer),indices.length,4)
  catalog.push({id:shape.id,variant:0,level,n,m:indices.length,q,v:vertices.length,i:faces.length})
  parts.push(vertices,faces)
  console.log(shape.id,level,n,indices.length/3,'triangles',vertices.length+faces.length,'bytes',Math.round(1e6/q*100)/100,'micrometres')
  mesh.dispose()
}

for(const level of [0,1,2]){
  const stock=new Surface('cane',V(0,800,0)),spur=new Surface('spur',F)
  stem(stock,level)
  blossom(spur,level)
  pack(stock,level)
  pack(spur,level)
}
const body=new Surface('mason',V()),wings=new Surface('membrane',V())
mason(body,wings)
pack(body)
pack(wings)

const index=Buffer.from(JSON.stringify(catalog))
const header=Buffer.alloc(8)
header.writeUInt32BE(0x54475232)
header.writeUInt32LE(index.length,4)
const output=gzipSync(Buffer.concat([header,index,...parts]),{level:9})
console.log('Complete',output.length,'bytes')
writeFileSync(resolve(folder,'shoot.bin'),output)

