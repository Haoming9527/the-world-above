/**
 * Estimate sky exposure on the final deformed meshes, then quantize. The
 * TGR2 layout is read by src/grove/decode.js and the proxy builder uses
 * the same visibility results. No authored light or camera goes into AO.
 */
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {gzipSync} from 'node:zlib'
import {MeshoptEncoder} from 'meshoptimizer'
import {BufferGeometry,BufferAttribute,Vector3,Ray,DoubleSide} from 'three'
import {MeshBVH} from 'three-mesh-bvh'

const [cache,out,preview]=process.argv.slice(2)
const bytes=(name)=>Uint8Array.from(readFileSync(join(cache,name))).buffer
const plans=JSON.parse(readFileSync(join(cache,'plants.json'),'utf8'))
const mask=new Uint8Array(bytes('sprigs.mask'))
const side=Math.sqrt(mask.length)
const stride=12
await MeshoptEncoder.ready

function scan(v,index,plant,level){
  const size=v.length/stride
  const values=new Uint8Array(size)
  const g=new BufferGeometry()
  const pos=new Float32Array(3*size),uv=new Float32Array(2*size)
  for(let i=0;i<size;i++){
    pos.set(v.subarray(i*stride,i*stride+3),3*i)
    uv.set(v[i*stride+8]<4?[-1,-1]:v.subarray(i*stride+6,i*stride+8),2*i)
  }
  g.setAttribute('position',new BufferAttribute(pos,3))
  g.setAttribute('uv',new BufferAttribute(uv,2))
  g.setIndex(new BufferAttribute(index.slice(),1))
  const bvh=new MeshBVH(g)
  const samples=preview==='preview'?6:level?28:44
  const directions=Array.from({length:samples},(_,i)=>{
    const y=(i+.5)*2/samples-1
    const a=i*2.39996322972865,r=Math.sqrt(1-y*y)
    return new Vector3(r*Math.cos(a),y,r*Math.sin(a))
  })
  const ray=new Ray(),normal=new Vector3()
  const far=Math.min(9,plant.height*.55)
  const epsilon=Math.min(.004,plant.height*.00061)
  // The last branch level retains real forks, but each spray represents
  // hundreds of leaves. Sample the same five solar directions as proxies.py.
  const drive=plant.trained&&!level?new Uint8Array(size*5):null
  const axes=[[1,.274,0],[-1,.274,0],[0,.274,1],[0,.274,-1],[0,1,0]]
    .map(v=>new Vector3(...v).normalize())
  for(let i=0,k=0;i<size;i++,k+=stride){
    normal.fromArray(v,k+3)
    ray.origin.fromArray(v,k)
    const leaf=v[k+8]>=4
    let total=0,visible=0
    for(const d of directions){
      const nd=normal.dot(d)
      const projected=leaf?.32+Math.abs(nd)*.68:Math.max(0,nd)
      const weight=projected*(.37+.63*Math.max(0,d.y))
      if(weight<=0)continue
      total+=weight
      ray.direction.copy(d)
      let throughput=1,near=epsilon
      if(d.y<0 && plant.id!=='ivy') throughput-=.82*Math.exp(4*Math.max(0,ray.origin.y)/(d.y*Math.max(.25,far*.22)))
      if(plant.id==='ivy' && d.z<0)throughput*=.42
      for(let hop=0;hop<13;hop++){
        const hit=bvh.raycastFirst(ray,DoubleSide,near,far)
        if(!hit)break
        const {x,y}=hit.uv
        const tissue=x>=0
        const opacity=tissue ? mask[Math.floor(y*side)*side+Math.floor(x*side)]/255:1
        if(opacity>=.37){
          throughput*=1.-(tissue?.67:.97)*Math.exp(-1.46*hit.distance/far)
          if(throughput<.10 || !tissue)break
        }
        near=hit.distance+epsilon
      }
      visible+=throughput*weight
    }
    values[i]=Math.round(255*(.115+.885*visible/Math.max(1e-6,total)))
    if(drive&&leaf)for(let j=0;j<5;j++){
      ray.direction.copy(axes[j])
      let visibility=1,near=epsilon
      for(let hop=0;hop<13&&visibility>.02;hop++){
        const hit=bvh.raycastFirst(ray,DoubleSide,near,plant.height*2)
        if(!hit)break
        const {x,y}=hit.uv
        if(x<0){visibility=0;break}
        const fraction=mask[Math.floor(y*side)*side+Math.floor(x*side)]/255
        if(fraction>=.37)visibility*=1-.88*fraction
        near=hit.distance+epsilon
      }
      drive[i*5+j]=Math.round(255*visibility)
    }
  }
  if(drive)writeFileSync(join(cache,plant.files[0]+'.sun'),drive)
  g.dispose()
  return values
}

const octa=(x,y,z)=>{
  const norm=Math.abs(x)+Math.abs(y)+Math.abs(z)
  x/=norm;y/=norm
  if(z<0){
    const old=x
    x=(1-Math.abs(y))*(x>=0?1:-1)
    y=(1-Math.abs(old))*(y>=0?1:-1)
  }
  return [Math.round(x*127),Math.round(y*127)]
}

// Thin sprays become a single pair of triangles on the last branch mesh.
// Such envelopes cannot occlude their own leaves. Transfer exposure from
// the dense terminal shoots, over the projected scale of a single spray.
function transfer(plan,v,ao){
  const source=plan.files[0]
  const pts=new Float32Array(bytes(source+'.v'))
  const exposure=new Uint8Array(bytes(source+'.ao'))
  const drive=new Uint8Array(bytes(source+'.sun'))
  const merged=new Uint8Array(ao.length*5)
  const radius2=(plan.radius*.15)**2
  for(let j=0;j<v.length;j+=stride){
    if(v[j+8]<4)continue
    let sum=0,weight=0,best=Infinity,closest=0
    const flux=[0,0,0,0,0]
    for(let k=0;k<pts.length;k+=stride){
      if(pts[k+8]<4)continue
      const d2=(v[j]-pts[k])**2+(v[j+1]-pts[k+1])**2+(v[j+2]-pts[k+2])**2
      if(d2<best){best=d2;closest=k}
      const w=Math.max(0,1-d2/radius2)**2
      if(!w)continue
      sum+=w*exposure[k/stride]
      for(let a=0;a<5;a++)flux[a]+=w*drive[k/stride*5+a]
      weight+=w
    }
    ao[j/stride]=Math.round(weight?sum/weight:exposure[closest/stride])
    for(let a=0;a<5;a++)merged[j/stride*5+a]=Math.round(weight?flux[a]/weight:drive[closest/stride*5+a])
  }
  writeFileSync(join(cache,plan.files[2]+'.sun'),merged)
}

function encode(plan,level){
  const name=plan.files[level]
  const v=new Float32Array(bytes(name+'.v'))
  const index=new Uint32Array(bytes(name+'.i'))
  const count=v.length/stride
  const ao=preview==='reuse'?new Uint8Array(bytes(name+'.ao')):scan(v,index,plan,level)
  if(plan.trained&&level===2&&preview!=='reuse')transfer(plan,v,ao)
  if(ao.length!==count)throw Error('Visibility incompatible with geometry')
  writeFileSync(join(cache,name+'.ao'),ao)
  const [reorder,n]=MeshoptEncoder.reorderMesh(index,true,true)
  if(n>=65536)throw Error('Grove unit needs more than 16-bit indices')
  const buf=new Uint8Array(n*16),data=new DataView(buf.buffer)
  const drive=plan.trained&&level===2?new Uint8Array(bytes(name+'.sun')):null
  const solar=new Uint8Array(drive?5*n:0)
  let extent=0
  for(let i=0;i<v.length;i+=stride)extent=Math.max(extent,Math.abs(v[i]),Math.abs(v[i+1]),Math.abs(v[i+2]))
  const quant=Math.min(16384,Math.floor(32766/extent))
  const clip=(x)=>Math.min(1,Math.max(0,x))
  for(let i=0;i<count;i++){
    if(reorder[i]>=n)continue
    const dst=16*reorder[i],src=i*stride,kind=v[src+8]
    for(let j=0;j<3;j++){
      const c=Math.round(v[src+j]*quant)
      if(!Number.isFinite(c)||Math.abs(c)>32767)throw Error(name+' exceeds geometry bounds: '+c)
      data.setInt16(dst+j*2,c,true)
    }
    const [nx,ny]=octa(v[src+3],v[src+4],v[src+5])
    data.setInt8(dst+6,nx)
    data.setInt8(dst+7,ny)
    for(let j=0;j<2;j++){
      const uv=v[src+6+j]
      if(kind<4){
        if (Math.abs(uv)>=16)throw Error(name+' exceeds bark coordinate range')
        data.setInt16(dst+8+j*2,Math.round(uv*2048),true)
      }else{
        data.setUint16(dst+8+j*2,Math.round(clip(uv)*65535),true)
      }
    }
    buf[dst+12]=Math.round(clip(v[src+10])*255)
    buf[dst+13]=Math.round(clip(v[src+11])*255)
    if(drive&&kind>=4){
      const j=reorder[i]
      for(let a=0;a<4;a++)solar[4*j+a]=drive[i*5+a]
      solar[4*n+j]=drive[i*5+4]
    }
    buf[dst+14]=Math.round(clip((v[src+9]-.48)/1.12)*31)*8+(drive&&kind>=4?5:kind)
    buf[dst+15]=ao[i]
  }
  const verts=MeshoptEncoder.encodeVertexBufferLevel(buf,n,16,3)
  const inds=MeshoptEncoder.encodeIndexBuffer(new Uint8Array(index.buffer),index.length,4)
  console.log(name,n,'vertices',index.length/3,'triangles',verts.length+inds.length,'bytes')
  return [{id:plan.id,variant:plan.variant,level,n,m:index.length,q:quant,
           v:verts.length,i:inds.length,...(drive?{sun:true}:{})},verts,inds,solar]
}
const chunks=plans.flatMap(plan=>{
  if(plan.coarseOnly){
    // Reuse the installed grove for both closer tiers. The detailed
    // geometry still supplies sky exposure and five solar directions.
    if(preview!=='reuse')encode(plan,0)
    return [encode(plan,2)]
  }
  return plan.files.map((_,level)=>encode(plan,level))
})
const json=Buffer.from(JSON.stringify(chunks.map(c=>c[0])))
const header=Buffer.alloc(8)
header.write('TGR2')
header.writeUInt32LE(json.length,4)
const uncompressed=Buffer.concat([header,json,...chunks.flatMap(([,v,i,s])=>[v,i,s])])
const packed=gzipSync(uncompressed,{level:9})
writeFileSync(join(out,'grove.bin'),packed)
console.log('Binary total',packed.length,'bytes')

