import {DataUtils} from 'three'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {readFileSync,writeFileSync,readdirSync,statSync} from 'node:fs'
import {applyBanks,room,reaches} from '../../src/riparian/grade.js'
import {sample} from '../../src/land/survey.js'
import {WATER} from '../../src/base/space.js'

function catalogue(){
  const path='public/riparian/'
  const source=readFileSync(path+'toe.bin')
  const size=file=>statSync(path+file).size
  const total=readdirSync(path).reduce((sum,file)=>sum+size(file),0)
  const desktop=source.length+size('stone.webp')+size('mineral.webp')
  const compact=source.length+size('stone.small.webp')+size('mineral.small.webp')
  assert.ok(total<=1800000)
  assert.equal(source.toString('ascii',0,4),'TOE2')
  assert.equal(source.readUInt32LE(4),8)
  let offset=8,triangles=0
  const faces=[]
  for(let shape=0;shape<24;shape++){
    const n=source.readUInt16LE(offset),count=source.readUInt16LE(offset+2)
    offset+=4
    const p=[],ids=new Map(),edges=new Map()
    let volume=0
    for(let i=0;i<n;i++,offset+=16){
      const coord=k=>source.readInt16LE(offset+2*k)/65534
      const key=source.subarray(offset,offset+6).toString('hex')
      const normal=Math.hypot(...[10,11,12].map(k=>source.readInt8(offset+k)/127))
      assert.ok(Math.abs(normal-1)<.014)
      const u=source.readUInt16LE(offset+6)/65535,v=source.readUInt16LE(offset+8)/65535
      assert.equal(Math.floor(u*4)+4*Math.floor(v*2),Math.floor(shape/3))
      if(!ids.has(key))ids.set(key,ids.size)
      p.push([coord(0),coord(1),coord(2),ids.get(key)])
    }
    for(let i=0;i<count;i+=3,offset+=6){
      const [a,b,c]=[0,2,4].map(k=>p[source.readUInt16LE(offset+k)])
      for(const [u,v] of [[a[3],b[3]],[b[3],c[3]],[c[3],a[3]]]){
        assert.notEqual(u,v)
        const k=Math.min(u,v)*65536+Math.max(u,v)
        edges.set(k,(edges.get(k)??0)+Math.sign(u-v))
      }
      const area=b[1]*c[2]-b[2]*c[1],dy=b[2]*c[0]-b[0]*c[2],dz=b[0]*c[1]-b[1]*c[0]
      volume+=(a[0]*area+a[1]*dy+a[2]*dz)/6
    }
    assert.ok(volume>.029&&volume<.99)
    assert.ok([...edges.values()].every(v=>v===0))
    triangles+=count/3
    faces.push(count/3)
  }
  assert.equal(offset,source.length)
  assert.equal(faces.length,24)
  return {shapes:faces.length,triangles,desktop,compact,total}
}

const assets=catalogue()
const w=1537,stride=2049
const src=execFileSync(process.env.PYTHON||'python3',['-c',
  "from PIL import Image; import sys; sys.stdout.buffer.write(Image.open('public/geography/quay.png').convert('RGB').tobytes())"],
  {maxBuffer:w*w*4})
assert.equal(src.length,w*w*3)
const original=Float32Array.from({length:w*w},(_,i)=>(src[i*3]*256+src[i*3+1]-128)*.1)
const values=original.slice()
const half=new Uint16Array(stride*stride)
for(let z=0;z<w;z++)for(let x=0;x<w;x++)half[z*stride+x]=DataUtils.toHalfFloat(original[z*w+x])
const quay={values,stride,half,map:{},w}
const start=performance.now()
const banks=applyBanks({quay})
const startMs=performance.now()-start
assert.equal(banks,applyBanks({quay}))
assert.equal(quay.map.needsUpdate,true)
const gpu=new Float32Array(w*w)
let changed=0,mask=999,depth=0,halfError=0,corner=0,cut=0
const paths=JSON.parse(readFileSync('public/network/rim.json','utf8')).points.filter(([s,z])=>s>=129&&s<=252)
let rail=999,bridge=999
for(let z=0;z<w;z++)for(let x=0;x<w;x++){
  const i=x+z*w,c=half[z*stride+x]
  if(c!==DataUtils.toHalfFloat(values[i]))throw Error('Unshared grade at '+i)
  gpu[i]=DataUtils.fromHalfFloat(c)
  if(values[i]===original[i])continue
  changed++
  const s=x-768,t=z-768
  const range=room(s,t,true)
  if(-224<=s&&s<=169&&-114.7<=t&&t<=152){
    assert.ok(s>149&&t< -94)
    corner++
    let nearest=Infinity
    for(let l=-7;l<=7;l++)for(let v=-7;v<=7;v++){
      const j=i+l+v*w
      for(const ds of [1,w]){
        const left=original[j]-WATER,right=original[j+ds]-WATER
        if(left*right>0)continue
        const ratio=left===right?0:left/(left-right)
        nearest=Math.min(nearest,Math.hypot(l+(ds===1?ratio:0),v+(ds===w?ratio:0)))
      }
    }
    cut=Math.max(cut,nearest)
  }
  mask=Math.min(mask,range)
  for(let i=1;i<paths.length;i++){
    const [a,b]=paths[i-1],u=paths[i][0]-a,v=paths[i][1]-b
    const n=Math.max(0,Math.min(1,((s-a)*u+(t-b)*v)/(u*u+v*v)))
    rail=Math.min(rail,Math.hypot(s-a-n*u,t-b-n*v))
  }
  if(s>0)bridge=Math.min(bridge,Math.abs(.1808746962*s+.9835061486*t-77.56359063))
  if(range<=1.55)throw Error('Crossing protected boundary at '+[s,t])
  const delta=Math.abs(original[i]-values[i])
  depth=Math.max(depth,delta)
  halfError=Math.max(halfError,Math.abs(gpu[i]-values[i]))
  for(const h of [values[i],gpu[i]])if(Math.sign(h-WATER)!==Math.sign(original[i]-WATER))throw Error('Changed shore at '+[s,t])
}
assert.equal(banks.counts[0]+banks.counts[1],changed)
assert.ok(rail>8&&bridge>7)
function at(data,s,z){return sample(data,w,s+768,z+768)}
const slopes=[],prior=[]
let probes=0,maxShift=0,maxCpu=0,largest=null,surf=0
for(const {t0,run} of banks.lines){
  for(const {s,z,tx,tz} of run){
    if(room(s,z,true)<-1)continue
    const x=d=>s-d*tz,y=d=>z+d*tx
    for(let l=-.48;l<.48;l+=.025){
      function root(data){
        let a=-2,b=2
        for(let i=0;i<21;i++){
          const d=.5*(a+b)
          if(at(data,x(d)+l*tx,y(d)+l*tz)>WATER)b=d
          else a=d
        }
        return (a+b)*.5
      }
      const before=root(original),cpu=root(values),after=root(gpu)
      if(Math.abs(after-before)>maxShift){maxShift=Math.abs(after-before);largest={s,z,l,cpu,before,after}}
      maxCpu=Math.max(maxCpu,Math.abs(cpu-before))
      probes++
      const h=at(values,x(before)+l*tx,y(before)+l*tz)
      surf=Math.max(surf,Math.abs(h-WATER))
    }
    if(room(s,z,true)<18.6)continue
    for(let i=0;i<90;i++){
      const h0=i*.1
      for(const [data,list] of [[original,prior],[values,slopes]]){
        const slope=(at(data,x(h0+.2),y(h0+.2))-at(data,x(h0),y(h0)))/.2
        list.push(slope)
      }
    }
  }
}
function quantify(series){
  const s=series.slice().sort((a,b)=>a-b)
  return [0,.05,.50,.95,.995,.999,1].map(k=>+s[Math.floor((s.length-1)*k)].toFixed(3))
}
const stats={assets,changed,corner,cut,counts:banks.counts,mask,depth,rail,bridge,halfError,startMs,probes,maxCpu,maxShift,surf,
  largest,prior:quantify(prior),slopes:quantify(slopes)}
console.log(JSON.stringify(stats))
if(process.argv[2])writeFileSync(process.argv[2],Buffer.from(values.buffer))
assert.ok(maxCpu<.03&&maxShift<.03&&surf<.04)
assert.ok(cut<=6)
assert.ok(halfError<.004)
