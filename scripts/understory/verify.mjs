/** Validate frame geometry, radii, seam handling and both half-float surveys. */
import assert from 'node:assert/strict'
import {readdir,stat,readFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {DataUtils,Vector3} from 'three'
import {template,names} from '../../src/understory/growth.js'
import {boundaries,clearance,columns,makeSurface,rectangle,stepS} from '../../src/understory/habitat.js'
import {C,R,L,wrap,toXYZ,toSHZ} from '../../src/base/space.js'
import {contactGrid} from '../../src/understory/contact.js'

const physical=(got,expected,eps)=>assert(Math.abs(got-expected)<=eps,`${got} differs from ${expected}`)
physical(columns*stepS,C,1e-8)
physical(wrap(columns/2,columns),-columns/2,0)
const rect=rectangle([3,-12,4,13])
physical(clearance(rect,3,0),-.1,1e-9)
physical(clearance(rect,2,0),.9,1e-9)
const seam=rectangle({s:C/2-.13,z:1,width:2,depth:6,angle:Math.PI/2,pad:0})
physical(clearance(seam,-C/2+.37,1),-1,1e-9)
physical(clearance(seam,-C/2+.37,3),1,1e-9)
physical(clearance(seam,-C/2+3.87,1),1,1e-9)
assert.throws(()=>rectangle([3,0,2,4]))
assert.throws(()=>rectangle({s:0,z:0,width:1}))
assert.throws(()=>rectangle({s:1,z:0,r:-3}))
assert.throws(()=>rectangle({s:1,z:0,r:1,pad:-1}))
const circle=rectangle({s:4,z:5,r:2.2})
physical(clearance(circle,4,5),-2.2,1e-9)
physical(clearance(circle,7,9),2.8,1e-9)
const reservations=boundaries([[-203,-130,206,114],{s:C/2-.21,z:122,r:1.1}],2.5)
for(let j=0;j<380;j++){
  const centre=j%2?2:C/2
  const record={s:centre+(j%73)*2.51-72,z:(j%23)*7.3-52}
  reservations.add(j%7?{...record,r:.677+j%6}:{...record,width:11,depth:3.4,angle:j*.498})
}
for(let j=0;j<1000;j++){
  const s=wrap((j%2?2:C/2)+99*Math.cos(j*.3816),C)
  const z=45+87*Math.sin(j*.17)
  const hits=[]
  reservations.sample(s,z,hits)
  const raw=reservations.list.filter(box=>clearance(box,s,z)<2.5)
  assert.equal(hits.length,raw.length)
  for(const box of raw)assert(hits.includes(box))
}

// Two roots occupying a single planting cell straddle the circumferential
// seam and receive different adaptive terrain levels. Change only the
// west patch and check each root independently after the next revision.
const extent=[1/4096,1/2048]
const contact=contactGrid([{g:{instanceCount:2},tile:{
  getX:i=>i?0:1-extent[i],getY:()=>.5,getZ:i=>extent[i]
}}],(s,z,out,res)=>{
  out[0]=res/65536;out[1]=res/131072;out[2]=0
},12)
const pos=new Vector3(),layer={rows:[new Float32Array(24)]}
for(let i=0;i<2;i++)toXYZ(C/2+(i-.5)*.76,0,.5).toArray(layer.rows[0],i*12)
contact.watch(layer,C/2-.5,0,1,1)
for(const generation of [1,2]){
  if(generation===2)extent[1]*=.25
  contact.fit(layer,{x:-C/2,z:.61},generation)
  for(let i=0;i<2;i++){
    const at=toSHZ(pos.fromArray(layer.rows[0],i*12))
    physical(at.y,16/extent[i]/65536-.0055,.00031)
    physical(layer.rows[0][i*12+8],16/extent[i]/131072,1e-6)
  }
}

function source(n,point){
  const w=n+1,data=new Uint16Array(w*w)
  for(let j=0;j<=n;j++)for(let i=0;i<=n;i++)data[j*w+i]=DataUtils.toHalfFloat(point(i,j))
  return {map:{image:{data}},w,n}
}
const land=source(2048,(i,j)=>Math.abs(j-1024)<260?196+(j-1024)*.25:84)
const quay=source(1536,(i,j)=>Math.abs(i-768)<260&&Math.abs(j-768)<260?2+(i-768)*.25-(j-768)*.125:2)
const elevation=makeSurface({land,quay})
const out=new Float32Array(3)
for(let k=1;k<=500;k++){
  const x=2.34+6.7*Math.cos(k*.52),z=-2.19+6.2*Math.cos(k*.452)
  elevation(x,z,out)
  const expected=2+x*.25-z*.125
  physical(out[0],expected,1e-6)
  physical(out[1]*(1.-out[0]/R),.25,2e-6)
  physical(out[2],-.125,1e-6)
  const remote=C*.44+x,z2=z*167
  elevation(remote,z2,out)
  physical(out[0],196+z2*.25*2048/L,2e-5)
  physical(out[1],0,1e-9)
  physical(out[2],.25*2048/L,1e-7)
}
const triangleCounts={}
// Conservative projection at a paved edge. The gust and ripple phases
// are allowed to coincide. Independent extrema for the growth offsets
// also bound every interpolation of the two crossed swath panels.
function checkSwath(p,detail){
  const gust=.47+.36+.28
  const wind=Math.hypot(.13*gust+.054,.047*gust+.027)
  for(let i=0;i<p.count;i++)for(const v of [0,1])for(const a of [-1,1]){
    for(const b of [-1,1])for(const edge of [0,1]){
      let x=p.getX(i),y=p.getY(i),z=p.getZ(i)*(.47+.68*v)*.963
      if(detail.getY(i)>0){
        x+=(.179-.036*v)*edge
        z+=(-.359+.077*a)*edge
        y*=.872+.17*b
      }
      const t=Math.min(1,Math.max(0,y)),rooted=1-t*t*(3-2*t)
      assert(Math.hypot(x,z)*(1+wind*y*Math.sqrt(.885)*rooted)<1.15)
      assert(wind*y*y<.34)
    }
  }
}
for(const compact of [false,true])for(let k=0;k<names.length;k++){
  const g=template(k,compact)
  const {position:p,uv,detail}=g.attributes
  if(k===4)checkSwath(p,detail)
  for(const attr of [p,uv,detail]){
    assert.equal(attr.count,p.count)
    for(const value of attr.array)assert(Number.isFinite(value))
  }
  assert([...uv.array].every(v=>v>=-.001&&v<=1.001))
  const a=new Vector3(),b=new Vector3(),c=new Vector3()
  const read=(v,i)=>{
    const j=g.index.getX(i)
    assert(j>=0&&j<p.count)
    v.fromBufferAttribute(p,j)
    v.y+=detail.getW(j)*.26
  }
  for(let i=0;i<g.index.count;i+=3){
    read(a,i);read(b,i+1);read(c,i+2)
    assert(a.sub(b).cross(c.sub(b)).lengthSq()>1e-10)
  }
  triangleCounts[g.name+(compact?'Compact':'')]=g.index.count/3
  g.dispose()
}
const dir=fileURLToPath(new URL('../../public/understory/',import.meta.url))
const files=await readdir(dir,{recursive:true})
let bytes=0
for(const f of files){
  const info=await stat(dir+f)
  if(!info.isFile())continue
  const data=await readFile(dir+f)
  assert.equal(data.toString('ascii',8,12),'WEBP')
  bytes+=info.size
}
assert(bytes<=1_500_000)
console.log({bytes,terrainSamples:1000,maskSamples:1000,triangleCounts})
