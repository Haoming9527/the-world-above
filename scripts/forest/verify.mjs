/** Runtime-side physical and data checks. No browser or network is needed. */
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {readFile,readdir,stat} from 'node:fs/promises'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {readPlan,expand,plot,species,NX,NZ,DX,DZ,ARC,LENGTH} from '../../src/forest/plan.js'
import {nearby} from '../../src/forest/stream.js'
import {GROVE} from '../../src/grove/index.js'
import {toXYZ,toSHZ,upAt} from '../../src/base/space.js'

const root=process.argv[2]?resolve(process.argv[2]):fileURLToPath(new URL('../../public/forest/',import.meta.url))
const read=name=>readFile(resolve(root,name))
const files=await readdir(root)
const max=1500000
let bytes=0
for(const name of files)bytes+=(await stat(resolve(root,name))).size
const forks=files.includes('forks.bin')?(await stat(resolve(root,'forks.bin'))).size:0
assert(bytes-forks<=max,'Forest distribution budget')
assert(forks<=500000,'North bank mesh budget')

function dimensions(buf){
  assert.equal(buf.toString('ascii',0,4),'RIFF')
  assert.equal(buf.toString('ascii',8,12),'WEBP')
  const codec=buf.toString('ascii',12,16)
  if(codec==='VP8X')return [1+buf.readUIntLE(24,3),1+buf.readUIntLE(27,3)]
  if(codec==='VP8 ')return [buf.readUInt16LE(26)&16383,buf.readUInt16LE(28)&16383]
  throw Error('Unknown WebP header')
}
for(const [key,w,h] of [['stands',512,1536],['irradiance',512,1536],['litter',768,768],['litter-n',352,352]]){
  assert.deepEqual(dimensions(await read(key+'.webp')),[w,h])
}

const payload=gunzipSync(await read('plots.bin'))
assert.throws(()=>readPlan(payload.subarray(0,-1)))
const plots=readPlan(payload)
assert.equal(plots.length,NX*NZ)
const full=expand(plots,false),compact=expand(plots,true)
assert.equal(full.stands,compact.stands)
assert.equal(full.trees,compact.trees)
assert.equal(full.tiles.length,56)
const query=nearby(plots)
assert.equal(query(0,0,126),0)
assert.equal(query(0,0,-1),0)
const counts=Object.fromEntries(species.map(s=>[s,0]))
const codes=Array(8).fill(0)
let largest=0,maxRadius=0,deep=0,checks=0,seamChecks=0
let minClearance=Infinity,precision=0,rangeError=0
const p={}
for(let i=0;i<plots.length;i++){
  const code=plots[i]
  if(!code)continue
  plot(i,code,p)
  const id=species[p.kind],body=GROVE[id].trunk*p.w
  counts[id]++
  codes[p.zone]++
  if(p.deep)deep++
  assert(p.zone>=1&&p.zone<=7&&p.variant>=0&&p.variant<=1)
  assert(Math.abs(p.s)<ARC/2&&Math.abs(p.z)<LENGTH/2)
  assert(Math.abs(p.flush)<=1&&p.width>0&&p.width<=p.w)
  if(p.deep&&p.zone!==5)assert(Math.abs(p.radius-p.width*GROVE[id].radius)<1e-6)
  assert(p.radius>0&&p.radius<12&&p.height>0&&p.height<32)
  assert(body>0&&body<.57&&p.shade>.55&&p.shade<1.2)
  largest=Math.max(largest,p.height)
  maxRadius=Math.max(maxRadius,p.radius)
  const district=Math.max(-224-p.s,p.s-174,-132-p.z,p.z-152)
  minClearance=Math.min(minClearance,district-p.radius)
  const j=4*i
  assert.equal(p.deep,full.density[j+1]>=128)
  const error=Math.hypot((p.fx-(full.density[j+1]&127)/127)*DX,(p.fz-full.density[j+2]/255)*DZ)
  precision=Math.max(error,precision)
  assert(Math.abs(p.radius-12*full.density[j]/255)<.024)
  if(i%61===0||Math.abs(p.s)>ARC/2-DX){
    checks++
    const seam=Math.abs(p.s)>ARC/2-DX
    if(seam)seamChecks++
    let hit
    const s=seam?p.s-Math.sign(p.s)*ARC:p.s
    assert.equal(query(s,p.z,0,(name,x,z,r,height)=>{hit={name,x,z,r,height}}),1)
    assert.equal(hit.name,id)
    assert(Math.abs(hit.x-s)<1.e-8&&hit.z===p.z&&hit.r===body&&hit.height===p.height)
    const base=toXYZ(p.s,321,p.z)
    const tip=toXYZ(p.s,321+p.height,p.z)
    const axis=upAt(p.s).multiplyScalar(p.height)
    const loc=toSHZ(base)
    rangeError=Math.max(rangeError,tip.sub(base).distanceTo(axis),Math.abs(loc.x-p.s),Math.abs(loc.z-p.z))
  }
}
assert(minClearance>.5)
assert(precision<.042)
assert(rangeError<1.e-8&&checks>10000&&seamChecks>100)
assert.equal(Object.values(counts).reduce((sum,v)=>sum+v,0),full.trees)
assert(full.trees>900000&&deep>250000)
// Walk the surveyed cells independently. Each far instance represents
// either a whole occupied block or exactly one of its component stems.
function* blocks({tx,tz,block}){
  const root={}
  for(let j=tz;j<tz+block;j+=4)for(let i=tx;i<tx+block;i+=4){
    const origin=j*NX+i
    let n=0,sum=0
    for(let y=0;y<4;y++)for(let x=0;x<4;x++){
      const id=origin+y*NX+x
      if(!plots[id])continue
      sum+=plot(id,plots[id],root).flush
      n++
    }
    if(n)yield {origin,n,mean:sum/n}
  }
}
let patches=0
const rows=Array(20).fill(0)
let singles=0
for(let j=0;j<full.tiles.length;j++){
  const {data}=full.tiles[j]
  const records=blocks(full.tiles[j])
  let block,left=0
  assert.deepEqual(data,compact.tiles[j].data)
  assert.equal(data.length%8,0)
  for(let i=0;i<data.length;i+=8){
    patches++
    const [s,z,h,t,w,l,pigment,shade]=data.subarray(i,i+8)
    const row=Math.floor(pigment),flush=(pigment-row-.5)/.46
    assert(Math.abs(flush)<=1.00001)
    if(!left){
      block=records.next().value
      left=block.n
    }
    assert(Math.abs(s)<ARC/2+6&&Math.abs(z)<LENGTH/2+6)
    assert(h>0&&h<32&&Math.abs(t)<=1&&shade>.55&&shade<1.2)
    assert(w>0&&w<92)
    assert(Number.isInteger(row)&&row>=0&&row<20)
    if(row<12){
      assert(l>0&&l<92)
      assert.equal(left,block.n)
      assert(Math.abs(flush-block.mean)<.00001)
      left=0
    }else{
      left--
      singles++
      const index=Math.floor(NX*.5+s/DX)+NX*Math.floor(NZ*.5+z/DZ)
      assert(plots[index])
      assert.equal((Math.floor(index/NX)&~3)*NX+((index%NX)&~3),block.origin)
      const q=plot(index,plots[index])
      assert.equal(row,12+2*q.kind+q.variant)
      assert(Math.abs(flush-(q.flush??0))<.00001)
      assert(Math.hypot(s-q.s,z-q.z)<.0008)
      assert(Math.abs(l-q.angle)<1e-6)
      assert(Math.abs(h-q.height)<2e-6)
      assert(Math.abs(w-1.4*q.width*GROVE[species[q.kind]].height)<2e-6)
    }
    rows[row]++
  }
  assert.equal(left,0)
  assert(records.next().done)
}
assert.equal(patches,full.stands)
// Small pear orchards now remain distinct at range. The small joined
// pear model at row 7 remains available for changed planting schedules.
assert(rows.every((n,i)=>i===7||n>0))
console.log(JSON.stringify({
  bytes,trees:full.trees,stands:full.stands,singles,deep,counts,zones:codes,rows,
  highestTreeMetres:+largest.toFixed(3),widestRadiusMetres:+maxRadius.toFixed(3),
  districtBufferMetres:+minClearance.toFixed(3),contactErrorMetres:+precision.toFixed(4),
  queries:checks,seamChecks,projectionErrorMetres:rangeError
},null,2))
