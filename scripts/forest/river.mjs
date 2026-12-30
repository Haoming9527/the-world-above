/** Closed branches, five-direction transfer, anchored roots and real walk clearances. */
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {gunzipSync} from 'node:zlib'
import {Matrix4,Quaternion,Vector3} from 'three'
import {readPlan,plot,NX,NZ,species} from '../../src/forest/plan.js'
import {groundQuat,toXYZ,toSHZ,Y,upAt} from '../../src/base/space.js'
import {decodeGrove} from '../../src/grove/decode.js'
import {indexStreets} from '../../src/ways/survey.js'
import {survey} from '../tracks/survey.mjs'
import {border} from '../../src/forest/nursery.js'

const load=name=>readFile(new URL('../../public/'+name,import.meta.url))
const raw=async name=>Uint8Array.from(await load(name)).buffer
const plots=readPlan(gunzipSync(await load('forest/plots.bin')))
const meshes=await decodeGrove(await raw('forest/forks.bin'))
const grove=await decodeGrove(await raw('grove/grove.bin'))
const field=survey()
const walk=indexStreets(await raw('network/streets.bin'),[],await raw('estate/steps.bin'))
const lanes=new Map()
for(const ref of walk.addresses.subarray(512*640)){
  const id=ref&1048575
  const [s,z,a,b]=walk.xy.subarray(id*4,id*4+4)
  if(s>390||s< -290||z< -555||z> -220)continue
  lanes.set(id,{s,z,a,b,inverse:1/(a*a+b*b),width:((ref>>>20)&255)*.05})
}
const result={layouts:[],rooted:0,bytes:0,instances:0,families:{},updated:0,spread:[],lanes:lanes.size}
assert(lanes.size>24)
const arms=new Set()
for(const [key,g] of meshes){
  const [id,level]=key.split('-')
  arms.add(id)
  const {position,normal,uv,twig,sideAccess,skyAccess}=g.attributes
  const n=position.count
  result.bytes+=g.index.array.byteLength
  for(const a of Object.values(g.attributes)){
    assert.equal(a.count,n)
    result.bytes+=a.array.byteLength
  }
  const wood=new Uint32Array(n)
  const vertex=new Map(),edge=new Map()
  const foliage=i=>(twig.array[4*i+2]&7)>3
  let y0=Infinity,y1=0,r=0,top=0,lit=0,total=0,skyLo=1,skyHi=0,aoLo=1,aoHi=0
  for(let j=0;j<n;j++){
    const p=new Vector3().fromBufferAttribute(position,j)
    const no=new Vector3().fromBufferAttribute(normal,j)
    assert(Number.isFinite(p.lengthSq()))
    assert(Math.abs(1-no.length())<.009)
    y0=Math.min(y0,p.y)
    y1=Math.max(y1,p.y)
    r=Math.max(r,Math.hypot(p.x,p.z))
    if(p.y<=0){
      assert.equal(twig.getX(j)+twig.getY(j),0)
      result.rooted++
    }
    if(foliage(j)){
      assert(p.y>0)
      if(twig.getY(j)>0)top++
      assert(uv.getX(j)>0&&uv.getX(j)<1&&uv.getY(j)>0&&uv.getY(j)<1)
      if(level==='2'){
        assert((twig.array[4*j+2]&7)===5)
        const solar=[sideAccess.getX(j),sideAccess.getY(j),sideAccess.getZ(j),sideAccess.getW(j),skyAccess.getX(j)]
        skyLo=Math.min(skyLo,...solar);skyHi=Math.max(skyHi,...solar)
        lit+=solar.reduce((a,b)=>a+b);total+=5
      }
    }else{
      const k=p.toArray().join('/')
      if(!vertex.has(k))vertex.set(k,vertex.size)
      wood[j]=vertex.get(k)
    }
    aoLo=Math.min(aoLo,twig.getW(j))
    aoHi=Math.max(aoHi,twig.getW(j))
  }
  const a=new Vector3(),b=new Vector3(),c=new Vector3()
  for(let j=0;j<g.index.count;j+=3){
    const i=g.index.getX(j),u=g.index.getX(j+1),v=g.index.getX(j+2)
    assert(i<n&&u<n&&v<n)
    assert(foliage(i)===foliage(u)&&foliage(i)===foliage(v))
    a.fromBufferAttribute(position,i)
    b.fromBufferAttribute(position,u).sub(a)
    c.fromBufferAttribute(position,v).sub(a)
    assert(b.cross(c).lengthSq()>1e-22,key+' collapsed triangle '+j)
    if(foliage(i))continue
    const cycle=[wood[i],wood[u],wood[v],wood[i]]
    for(let k=0;k<3;k++){
      const x=cycle[k],y=cycle[k+1],label=Math.min(x,y)*65536+Math.max(x,y)
      const value=edge.get(label)??[0,0]
      value[0]++
      value[1]+=x<y?1:-1
      edge.set(label,value)
    }
  }
  for(const [number,orientation] of edge.values())assert(number===2&&orientation===0,key+' is not closed')
  assert(top>72&&y0<=-.05&&y1>11.6&&y1<14.1)
  assert(aoLo>0&&aoHi<=1&&aoHi-aoLo>.38)
  if(level==='0')assert(Math.abs(y1-13)<.002&&Math.abs(r-7)<.002)
  if(level==='2')assert(skyHi-skyLo>.69&&lit/total>.18&&lit/total<.9)
  result.layouts.push({key,vertices:n,triangles:g.index.count/3,y0,y1,r,sky:total?lit/total:null,aoLo,aoHi})
}
assert.equal(meshes.size,8)
assert.deepEqual(arms,new Set(['willow0','willow1','willow2','willow3']))
const body=2.23
let clearance=Infinity,opening=Infinity,swing=0,under=0,planted=0,growth=0
let separation=Infinity,wedges=0
// Interpolate along each face as it enters the pedestrian clearance.
// The lower bound on height uses the endpoint wind amplitudes. A common
// supporting plane to the swept face and the lane avoids mistaking two
// clear corners for a clear edge.
function clearanceBelow(xyz,index,lanes,id,lod){
  const below=[]
  for(let k=0;k<index.length;k+=3){
    below.length=0
    for(let j=0;j<3;j++){
      const i=index[k+j]*4,f=index[k+(j+1)%3]*4
      const h=xyz[i+2]-body,y=xyz[f+2]-body
      if(h<=0)below.push(xyz[i],xyz[i+1],xyz[i+3])
      if(h*y<0){
        const w=h/(h-y),v=1-w
        below.push(v*xyz[i]+w*xyz[f],v*xyz[i+1]+w*xyz[f+1],v*xyz[i+3]+w*xyz[f+3])
      }
    }
    if(!below.length)continue
    let sx=0,sz=0
    for(let j=0;j<below.length;j+=3){sx+=below[j];sz+=below[j+1]}
    for(const l of lanes){
      const x=sx*3/below.length-l.s,y=sz*3/below.length-l.z
      const t=Math.max(0,Math.min(1,(l.a*x+l.b*y)*l.inverse))
      const a=x-t*l.a,b=y-t*l.b,length=Math.hypot(a,b)
      assert(length>0)
      for(let j=0;j<below.length;j+=3){
        const d=(a*(below[j]-l.s-t*l.a)+b*(below[j+1]-l.z-t*l.b))/length
        const margin=d-l.width-below[j+2]-.018
        if(margin<=.18)throw Error('Low limb at '+[id,lod,k,j,margin])
        separation=Math.min(separation,margin)
        wedges++
      }
    }
  }
}
const pos=new Vector3(),qy=new Quaternion()
// A coarse shrub can project beyond the branch radius of a detailed
// one. Include the widest extent at every level and the sway envelope.
const extents=[0,1].map(v=>{
  let reach=0,amplitude=0
  for(let lod=0;lod<3;lod++){
    const {position,twig}=grove.get('shrub'+v+'-'+lod).attributes
    for(let i=0;i<position.count;i++){
      reach=Math.max(reach,Math.hypot(position.getX(i),position.getZ(i)))
      amplitude=Math.max(amplitude,.21*twig.getX(i)+.119*twig.getY(i))
    }
  }
  return {reach,amplitude}
})
let shrubs=0,verge=Infinity
const brush={add(kind,point,q,size,variant){
  assert.equal(kind,'shrub')
  const {x:s,y:h,z}=toSHZ(point)
  assert(Math.abs(h-field.height(s,z)+.038)<1e-7)
  assert(pos.set(0,1,0).applyQuaternion(q).distanceTo(upAt(s))<1e-9)
  const {reach,amplitude}=extents[variant]
  const spread=Math.max(size.x,size.z)*reach+amplitude
  for(const l of lanes.values()){
    const x=s-l.s,y=z-l.z,t=Math.max(0,Math.min(1,(x*l.a+y*l.b)*l.inverse))
    const margin=Math.hypot(x-t*l.a,y-t*l.b)-l.width-spread-.03
    assert(margin>.18,'Shrub near path at '+[s,z,margin])
    verge=Math.min(verge,margin)
  }
  shrubs++
}}
for(let j=NZ/2-54;j<NZ/2-29;j++){
  for(let i=NX/2-24;i<NX/2+20;i++){
    const id=j*NX+i
    if(!plots[id])continue
    const p=plot(id,plots[id])
    assert(p.width>0&&p.width<=p.w&&p.height<25)
    if(p.width<p.w)growth++
    if(p.z> -361&&p.z< -337&&p.s>=-107&&p.s<=132)result.spread.push([id,p.height,p.fork])
    if(p.zone!==5||p.s< -190||p.s>138||p.z< -518||p.z> -337)continue
    border(p,field,brush,2,true)
    const fork=p.fork!=null
    if(fork)assert(p.kind===2||p.kind===0)
    const model=species[p.kind]+(p.fork??p.variant)
    if(fork)result.families[model]=(result.families[model]??0)+1
    result.updated++
    const level=field.height(p.s,p.z)
    const q=groundQuat(p.s,new Quaternion()).multiply(qy.setFromAxisAngle(Y,p.angle))
    const point=toXYZ(p.s,level-.018,p.z)
    const m=new Matrix4().compose(point,q,new Vector3(p.width,p.h,p.width))
    const up=upAt(p.s)
    assert(new Vector3(0,1,0).applyQuaternion(q).distanceTo(up)<1e-9)
    const lanesHere=[]
    for(const lane of lanes.values()){
      const x=p.s-lane.s,z=p.z-lane.z
      const t=Math.max(0,Math.min(1,(lane.a*x+lane.b*z)*lane.inverse))
      const d=Math.hypot(x-t*lane.a,z-t*lane.b)-lane.width
      if(d<p.radius+2)lanesHere.push(lane)
    }
    // Test both actual branch meshes of every stem inside the cuts.
    // A retained standard also has a third, simplified 3D silhouette.
    for(let lod=0;lod<(fork?3:2);lod++){
      const name=model+'-'+lod
      const g=meshes.get(name)??grove.get(name)
      const {position,twig}=g.attributes
      const xyz=new Float64Array(position.count*4)
      let deep=0,above=0
      for(let k=0;k<position.count;k++){
        pos.fromBufferAttribute(position,k).applyMatrix4(m)
        const {x:s,y:h,z}=toSHZ(pos)
        const height=h-field.height(s,z)
        const envelope=twig.getX(k)*.21+twig.getY(k)*.119
        xyz[4*k]=s;xyz[4*k+1]=z;xyz[4*k+2]=height-.07-envelope;xyz[4*k+3]=envelope
        if(height<0)deep++
        if(height>.4)above++
        if(height<.01)under++
        swing=Math.max(swing,envelope)
        for(const l of lanesHere){
          const x=s-l.s,y=z-l.z,t=Math.max(0,Math.min(1,(l.a*x+l.b*y)*l.inverse))
          const d=Math.hypot(x-t*l.a,y-t*l.b)-l.width-envelope
          if(height<body+envelope)clearance=Math.min(clearance,d)
          if(d<0)opening=Math.min(opening,height-envelope)
        }
      }
      assert(deep>=3&&above>=3,'floating '+id+' L'+lod)
      if(lanesHere.length)clearanceBelow(xyz,g.index.array,lanesHere,id,lod)
      planted++
    }
    if(fork)result.instances++
  }
}
console.log(JSON.stringify({...result,planted,growth,clearance,opening,swing,under,separation,wedges,shrubs,verge},null,2))
assert.equal(result.updated,226)
assert(shrubs>0&&Number.isFinite(verge))
assert.deepEqual(Object.keys(result.families).sort(),['plane2','plane3','willow0','willow1','willow2','willow3'])
assert.equal(planted,2*result.updated+result.instances)
assert(clearance>.26&&opening>body)
assert(result.bytes<1600000)

// The visible matrices are those recorded by silver.mjs, including the
// approved trained forms that happen to be installed in this build.
if(process.argv[2]){
  const list=JSON.parse(await readFile(process.argv[2],'utf8'))
  let min=Infinity,bad=[]
  for(const {s,z,id,matrix} of list){
    const m=new Matrix4().fromArray(matrix)
    const near=[]
    for(const l of lanes.values()){
      const x=s-l.s,y=z-l.z,t=Math.max(0,Math.min(1,(l.a*x+l.b*y)*l.inverse))
      if(Math.hypot(x-l.a*t,y-l.b*t)<l.width+12)near.push(l)
    }
    let clear=Infinity
    for(let level=0;level<3;level++){
      const {position,twig}=grove.get(id+'-'+level).attributes
      for(let i=0;i<position.count;i++){
        pos.fromBufferAttribute(position,i).applyMatrix4(m)
        const {x,y,z:w}=toSHZ(pos)
        const swing=.16*twig.getX(i)+.06*twig.getY(i)
        if(y-swing>field.height(x,w)+body+.04)continue
        for(const l of near){
          const a=x-l.s,b=w-l.z,t=Math.max(0,Math.min(1,(l.a*a+l.b*b)*l.inverse))
          clear=Math.min(clear,Math.hypot(a-t*l.a,b-t*l.b)-l.width-swing)
        }
      }
    }
    min=Math.min(min,clear)
    if(clear<.25)bad.push({s,z,id,clear})
  }
  console.log('Lease sweep',list.length,min,bad)
  assert(list.length>=14)
  assert(min>.0)
}
