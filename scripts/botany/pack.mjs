// Pack one shared index/vertex stream for each plant.
// Each plant costs a single forward draw including stoneware, soil and leaves.
import { aperture } from './flax.mjs'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'
import { BufferGeometry, BufferAttribute, DoubleSide, Vector3, Ray } from 'three'
import { MeshBVH } from 'three-mesh-bvh'

const [cache, out] = process.argv.slice(2)
const stride = 14
const compile = process.env.SKIP_BOTANY_AO !== '1'
await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready])

function simplify(plant) {
  let { name, parts } = plant
  const bytes = f => Uint8Array.from(readFileSync(join(cache, name + f))).buffer
  const source = new Float32Array(bytes('.vert'))
  const all = new Uint32Array(bytes('.tri'))
  const reduced = new Uint32Array(all.length)
  let count = 0
  for (const [start,n,base,tris,target,label] of parts) {
    let indices = all.slice(base*3,(base+tris)*3)
    if (target < tris) {
      const select = source.subarray(start*stride,(start+n)*stride)
      const attribute = new Float32Array(n*5)
      for (let k=0;k<n;k++) attribute.set(select.subarray(k*stride+3,k*stride+8),k*5)
      // Include UV seam displacement and normal error with position error.
      // A small drop in triangle count never justifies losing a separate stem.
      const [result] = MeshoptSimplifier.simplifyWithAttributes(
        indices, select, stride, attribute, 5, [.11,.11,.11,.42,.42],
        null, target*3, .014, ['RegularizeLight'])
      indices = result
      if (target*3+24<result.length) console.log('kept',label,result.length/3,'/',tris)
    }
    for (let i=0;i<indices.length;i++) reduced[count++] = start + indices[i]
  }
  const index = reduced.slice(0,count)
  const [order,size] = MeshoptEncoder.reorderMesh(index,true,true)
  const attributes = new Float32Array(size*stride)
  for (let i=0;i<order.length;i++) {
    if (order[i] < size) attributes.set(source.subarray(i*stride,(i+1)*stride),order[i]*stride)
  }
  return {index,attributes,size}
}

function visibility(plant,mesh) {
  const {size,attributes: v,index} = mesh
  const ao = new Float32Array(size).fill(1)
  if (!compile) return ao
  const geom = new BufferGeometry()
  const positions = new Float32Array(size*3), uv = new Float32Array(size*2)
  for (let i=0;i<size;i++) {
    positions.set(v.subarray(i*stride,i*stride+3),i*3)
    uv.set(v.subarray(i*stride+6,i*stride+8),i*2)
  }
  geom.setAttribute('position',new BufferAttribute(positions,3))
  geom.setAttribute('uv',new BufferAttribute(uv,2))
  geom.setIndex(new BufferAttribute(index.slice(),1))
  const bvh = new MeshBVH(geom)
  const mask = readFileSync(join(cache, plant.texture+'.mask'))
  const [w,h] = plant.size
  const ray = new Ray(), normal = new Vector3()
  const rays = 94, far = plant.name==='succulent' ? .063 : .355
  const dirs = Array.from({length:rays},(_,i)=>{
    const y = 1-(i+.5)*2/rays
    const r = Math.sqrt(1-y*y), a = i*2.399963229728653
    return new Vector3(Math.cos(a)*r,y,Math.sin(a)*r)
  })
  // A cutout leaf blocks a path only where it has physical tissue. A short
  // distance ramp localizes canopy occlusion without baking in the sun.
  for (let i=0;i<size;i++) {
    const k = i*stride
    normal.fromArray(v,k+3)
    ray.origin.fromArray(v,k)
    let capacity=0, visible=0
    for (const d of dirs) {
      const dot = normal.dot(d)
      const weight = dot > 0 ? dot : -dot*v[k+11]*.55
      if (weight<=0) continue
      capacity += weight
      ray.direction.copy(d)
      let aa = 1
      if (d.y<0 && ray.origin.y<.19) aa -= .74*Math.exp(42*ray.origin.y/d.y)
      let near=.00055
      for (let t=0; t<14; t++) {
        const hit=bvh.raycastFirst(ray,DoubleSide,near,far)
        if (!hit) break
        const tx = Math.floor(hit.uv.x*w), ty=Math.floor(hit.uv.y*h)
        if (hit.face.a>=mesh.leafStart || mask[ty*w+tx]>110) {
          aa *= 1 - Math.exp(-2.3*hit.distance/far)
          break
        }
        near = hit.distance+.00012
      }
      visible += aa*weight
    }
    ao[i] = capacity ? .12 + .88*visible/capacity : 1
  }
  geom.dispose()
  return ao
}

const frondData = (cache, plant) => {
  const path = kind => Uint8Array.from(readFileSync(join(cache,'fronds.'+kind))).buffer
  const tissue=new Float32Array(path('vert')), faces=new Uint32Array(path('tri'))
  const leaves=tissue.length/stride
  const {attributes,index,size}=plant
  // Keep the ceramic, soil and trunk vertices at their original anchors.
  // The new canopy uses only the old tissue range, contiguous after the
  // last piece of bark. A changed vertex layout needs a new anchor bake.
  const base=size-leaves, split=index.findIndex(i=>i>=base)
  if(base!==5928||split!==10238*3||index.subarray(split).some(i=>i<base))
    throw Error('Unexpected rigid garden layout')
  attributes.set(tissue,base*stride)
  const next=new Uint32Array(split+faces.length)
  next.set(index.subarray(0,split))
  next.set(faces.map(i=>i+base),split)
  plant.index=next
  plant.leafStart=base
  return base
}

function encode(plant) {
  const mesh = simplify(plant)
  const {attributes:v,size} = mesh
  if(size>65535) throw Error('plant exceeds 16-bit indexing')
  const ao = visibility(plant,mesh)
  if(plant.name==='pachira'){
    const base=frondData(cache,mesh)
    const next=visibility(plant,mesh)
    ao.set(next.subarray(base),base)
  }
  const index=mesh.index
  const buf = new Uint8Array(size*20), data = new DataView(buf.buffer)
  const byte = x => Math.round(Math.min(1,Math.max(0,x))*255)
  for (let i=0;i<size;i++) {
    const k=i*stride,p=i*20
    for (let j=0;j<3;j++) {
      const x=v[k+j]
      if (Math.abs(x)>=2) throw Error('plant exceeds quantization range')
      data.setInt16(p+2*j,Math.round(x*16384),true)
      data.setInt8(p+6+j,Math.round(v[k+3+j]*127))
      buf[p+9+j] = byte(v[k+8+j]/2)
      buf[p+16+j] = byte(v[k+11+j])
    }
    data.setUint16(p+12,Math.round(v[k+6]*65535),true)
    data.setUint16(p+14,Math.round(v[k+7]*65535),true)
    buf[p+19] = byte(ao[i])
  }
  const vertices = MeshoptEncoder.encodeVertexBufferLevel(buf,size,20,3)
  const triangles = MeshoptEncoder.encodeIndexBuffer(new Uint8Array(index.buffer),index.length,4)
  console.log(plant.name, size,'vertices,',index.length/3,'triangles,',vertices.length+triangles.length,'bytes')
  const extra=plant.name==='pachira'?MeshoptEncoder.encodeVertexBufferLevel(aperture(mesh,cache),size,8,3):null
  const head={name:plant.name,atlas:plant.texture,vertices:size,indices:index.length,
    vBytes:vertices.length,iBytes:triangles.length}
  return extra?[{...head,skyBytes:extra.length},vertices,triangles,extra]:[head,vertices,triangles]
}

const plants = JSON.parse(readFileSync(join(cache,'data.json'),'utf8')).map(encode)
const json=Buffer.from(JSON.stringify(plants.map(p=>p[0])))
const header = Buffer.alloc(8)
header.write('TWA1')
header.writeUInt32LE(json.length,4)
const packed=Buffer.concat([header,json,...plants.flatMap(([, ...blocks])=>blocks)])
console.log('Compressed botanical geometry',packed.length,'bytes and',plants.reduce((s,p)=>s+p[0].indices/3,0),'triangles.')
writeFileSync(join(out,'botany.bin'),packed)

