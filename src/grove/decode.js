import * as T from 'three'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {gunzipSync} from 'three/addons/libs/fflate.module.js'

const path='/grove/'

async function inflate(bytes) {
  if(typeof DecompressionStream==='undefined')return gunzipSync(new Uint8Array(bytes))
  const stream=new Response(bytes).body.pipeThrough(new DecompressionStream('gzip'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

export async function decodeGrove(buffer) {
  const [data]=await Promise.all([inflate(buffer),MeshoptDecoder.ready])
  const dv=new DataView(data.buffer,data.byteOffset,data.byteLength)
  if(dv.getUint32(0)!==0x54475232)throw Error('Unsupported grove file')
  const start=8+dv.getUint32(4,true)
  const entries=JSON.parse(new TextDecoder().decode(data.subarray(8,start)))
  const meshes=new Map()
  let offset=start
  for(const {id,variant,level,n,m,q,v,i,sun} of entries) {
    const bytes=new Uint8Array(n*16),index=new Uint16Array(m)
    MeshoptDecoder.decodeVertexBuffer(bytes,n,16,data.subarray(offset,offset+v))
    offset+=v
    MeshoptDecoder.decodeIndexBuffer(new Uint8Array(index.buffer),m,2,data.subarray(offset,offset+i))
    offset+=i
    const position=new Float32Array(n*3),normal=new Int8Array(n*3)
    const uv=new Float32Array(n*2),detail=new Uint8Array(n*4)
    const source=new DataView(bytes.buffer)
    for(let j=0;j<n;j++) {
      const a=16*j
      for(let c=0;c<3;c++)position[3*j+c]=source.getInt16(a+2*c,true)/q
      let x=source.getInt8(a+6)/127,y=source.getInt8(a+7)/127
      const z=1-Math.abs(x)-Math.abs(y)
      if(z<0){
        const old=x
        x=(1-Math.abs(y))*(x<0?-1:1)
        y=(1-Math.abs(old))*(y<0?-1:1)
      }
      const r=127/Math.sqrt(x*x+y*y+z*z)
      normal[3*j]=Math.round(r*x)
      normal[3*j+1]=Math.round(r*y)
      normal[3*j+2]=Math.round(r*z)
      const bark=(bytes[a+14]&7)<4
      for(let c=0;c<2;c++){
        const at=a+8+2*c
        uv[j*2+c]=bark?source.getInt16(at,true)/2048:source.getUint16(at,true)/65535
      }
      for(let c=0;c<4;c++)detail[4*j+c]=bytes[a+12+c]
    }
    const shape=new T.BufferGeometry()
    shape.setAttribute('position',new T.BufferAttribute(position,3))
    shape.setAttribute('normal',new T.BufferAttribute(normal,3,true))
    shape.setAttribute('uv',new T.BufferAttribute(uv,2))
    shape.setAttribute('twig',new T.BufferAttribute(detail,4,true))
    if(sun){
      shape.setAttribute('sideAccess',new T.BufferAttribute(data.slice(offset,offset+4*n),4,true))
      shape.setAttribute('skyAccess',new T.BufferAttribute(data.slice(offset+4*n,offset+5*n),1,true))
      offset+=5*n
    }
    shape.setIndex(new T.BufferAttribute(index,1))
    shape.computeBoundingSphere()
    shape.boundingSphere.radius+=.32
    shape.name=id+variant+'-'+level
    meshes.set(shape.name,shape)
  }
  if(offset!==data.byteLength)throw Error('Incomplete grove payload')
  return meshes
}

export async function loadGrove({loader=new T.TextureLoader(),compact=false}={}) {
  const raw=new T.FileLoader(loader.manager).setResponseType('arraybuffer')
  const image=async(name,srgb,shrink=true)=>{
    const t=await loader.loadAsync(path+(compact&&shrink?'compact/':'')+name)
    t.flipY=false
    if(srgb)t.colorSpace=T.SRGBColorSpace
    t.anisotropy=compact?1:4
    t.name='Grove • '+name
    return t
  }
  const [meshes,wood,woodFinish,sprigs,sprigFinish,canopy,canopyFinish,canopyDrive]=await Promise.all([
    raw.loadAsync(path+'grove.bin').then(decodeGrove),
    image('wood.webp',true),image('wood-nr.jpg',false),
    image('sprigs.webp',true),image('sprigs-nr.webp',false),
    image('canopy.webp',true,false),image('canopy-nr.webp',false,false),
    image('canopy-drive.webp',false,false)
  ])
  const maps={wood,woodFinish,sprigs,sprigFinish,canopy,canopyFinish,canopyDrive}
  function dispose(){
    for(const g of meshes.values())g.dispose()
    for(const t of Object.values(maps)){
      t.dispose()
      if(compact)t.image.close?.()
    }
  }
  return {meshes,maps,dispose}
}
