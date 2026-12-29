/** Structural checks on the actual compressed payload, without a display. */
import assert from 'node:assert/strict'
import {readFile,readdir,stat} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import {Vector3,Triangle} from 'three'
import {gunzipSync} from 'node:zlib'
import {PEARS} from '../../src/pear/index.js'
import {decodeGrove} from '../../src/grove/decode.js'

const directory=resolve(process.argv[2]??fileURLToPath(new URL('../../public/pear',import.meta.url)))
const file=name=>resolve(directory,name)
const files=await readdir(directory,{withFileTypes:true})
const sizes=await Promise.all(files.filter(f=>f.isFile()).map(async f=>(await stat(file(f.name))).size))
const total=sizes.reduce((a,b)=>a+b)
assert(total<=2_500_000,'Transfer budget exceeded')
const packed=await readFile(file('amberfall.bin'))
const all=await decodeGrove(packed)
const inflated=gunzipSync(packed)
const entries=JSON.parse(inflated.subarray(8,8+inflated.readUInt32LE(4)))
const quantizers=new Map(entries.map(entry=>[entry.id+entry.variant+'-'+entry.level,entry.q]))
const counts={models:0,wood:0,leaves:0,vertices:0}
const sizesByPlant={}
const a=new Vector3(),b=new Vector3(),c=new Vector3()

function check(mesh,variant,level){
  const {name,attributes:{position,normal,uv,twig},index}=mesh
  const spec=PEARS[variant]
  mesh.computeBoundingBox()
  const n=position.count
  assert(n===normal.count&&n===uv.count&&n===twig.count)
  assert(n<65536)
  assert(index.count%3===0)
  const triangles=index.count/3
  const foliage=v=>(twig.array[4*v+2]&7)>=4
  const free=new Map(),edges=new Map(),vertices=new Map(),keys=new Uint32Array(n)
  let height=0,radius=0,moving=0,minAO=1,maxAO=0
  for(let i=0;i<n;i++){
    a.fromBufferAttribute(position,i)
    assert(Number.isFinite(a.lengthSq()),name+' nonfinite position')
    b.fromBufferAttribute(normal,i)
    assert(Math.abs(b.length()-1)<.008,name+' normal decoding')
    height=Math.max(height,a.y)
    radius=Math.max(radius,Math.hypot(a.x,a.z))
    minAO=Math.min(minAO,twig.getW(i))
    maxAO=Math.max(maxAO,twig.getW(i))
    const amp=twig.getX(i)+twig.getY(i)
    if(amp>0.)moving++
    if(a.y<=0.)assert(amp===0,name+' unanchored root')
    if(foliage(i)){
      for(const st of [uv.getX(i),uv.getY(i)])assert(st>0&&st<1,name+' sample outside atlas')
    }else{
      const key=[a.x,a.y,a.z].join(',')
      if(!vertices.has(key))vertices.set(key,vertices.size)
      keys[i]=vertices.get(key)
    }
  }
  assert(moving>0,name+' no wind')
  assert(minAO>0&&maxAO<=1&&maxAO>minAO,name+' visibility')
  if(level===0){
    assert(Math.abs(height-spec.height)<.002,name+' height')
    assert(Math.abs(radius-spec.radius)<.002,name+' radius')
    assert(triangles>9500&&triangles<(variant?35000:108000))
  }
  if(level===1)assert(triangles<=13000&&triangles>=1500)
  if(level===2)assert(triangles<2400)
  assert(height<spec.height*1.25&&radius<spec.radius*1.24,name+' crown envelope')
  function edge(i,j){
    const k=i<j?i*65536+j:j*65536+i
    edges.set(k,(edges.get(k)||0)+1)
    free.set(k,(free.get(k)||0)+(i<j?1:-1))
  }
  // Rounded positions in metres can hide a collapse in the 16-bit
  // coordinates. Recover the integers before testing the cross product.
  const q=quantizers.get(name)
  assert(q>0)
  let wood=0,leaves=0,collapsed=0
  for(let i=0;i<index.count;i+=3){
    const u=index.getX(i),v=index.getX(i+1),w=index.getX(i+2)
    assert(u<n&&v<n&&w<n)
    assert(foliage(u)===foliage(v)&&foliage(u)===foliage(w))
    a.fromBufferAttribute(position,u).multiplyScalar(q).round()
    b.fromBufferAttribute(position,v).multiplyScalar(q).round().sub(a)
    c.fromBufferAttribute(position,w).multiplyScalar(q).round().sub(a)
    if(b.cross(c).lengthSq()<1)collapsed++
    if(foliage(u))leaves++
    else{
      wood++
      edge(keys[u],keys[v]);edge(keys[v],keys[w]);edge(keys[w],keys[u])
    }
  }
  const open=[...free.values()].filter(n=>n!==0).length
  const joins=[...edges.values()].filter(n=>n!==2).length
  assert.equal(open,0,name+" open timber edge")
  assert.equal(joins,0,name+" non-manifold timber edge")
  assert.equal(collapsed,0,name+" degenerate triangle")
  counts.models++
  counts.wood+=wood
  counts.leaves+=leaves
  counts.vertices+=n
  sizesByPlant[name.split('-')[0]]??=[]
  sizesByPlant[name.split('-')[0]].push(triangles)
}
function inspectable(mesh){
  // Use the decoded atlas addresses to distinguish a whole spray from a
  // single leaf or petal, and the five opaque tissue patches from either.
  const {position,uv,twig}=mesh.attributes
  const centre=new Vector3(.027,1.357,.635)
  const axis=new Vector3(.108,.632,.798).normalize()
  const spur=new Vector3(.746,1.648,2.481)
  const p=new Vector3(),q=new Vector3()
  const samples=[0,0,0,0,0]
  let gap=Infinity,low=Infinity,high=-Infinity,rings=0
  const tufts=new Set(),tri=new Triangle()
  for(let i=0;i<position.count;i++){
    p.fromBufferAttribute(position,i)
    const kind=twig.array[i*4+2]&7
    if(kind===3&&p.distanceTo(centre)<.16){
      const depth=q.subVectors(p,centre).dot(axis)
      low=Math.min(low,depth)
      high=Math.max(high,depth)
      rings++
    }
    if(kind!==4)continue
    const x=1280*uv.getX(i),y=1280*uv.getY(i)
    if(x<672&&y>=1000)tufts.add(i)
    if(x>1256&&y>=430&&y<586){
      const k=Math.round((y-438)/32)
      assert(k>=0&&k<samples.length)
      assert(p.distanceTo(spur)<.082)
      samples[k]++
    }
  }
  const indices=mesh.index.array
  for(let i=0;i<indices.length;i+=3){
    if(!tufts.has(indices[i]))continue
    tri.a.fromBufferAttribute(position,indices[i])
    tri.b.fromBufferAttribute(position,indices[i+1])
    tri.c.fromBufferAttribute(position,indices[i+2])
    tri.closestPointToPoint(spur,p)
    gap=Math.min(gap,p.distanceTo(spur))
  }
  assert(gap>.22,'A flattened spray reaches the low corymb')
  assert(rings>=768&&high-low>.012,'Dished graft lost its relief')
  assert.equal(samples[0],4*20*6,'Each of four flowers needs twenty filaments')
  assert.equal(samples[1]+samples[2]+samples[3],4*20*2*12,'Two pollen sacs per filament')
  assert.equal(samples[4],4*(11+5*12),'Nectary and five styles per flower')
  return {nearestTuftSurface:gap,woundDepth:high-low,filaments:samples[0]/6}
}
counts.inspection=inspectable(all.get('pear0-0'))
for(let i=0;i<PEARS.length;i++)for(let level=0;level<3;level++){
  const name='pear'+i+'-'+level
  const shape=all.get(name)
  assert(shape,name+' missing')
  check(shape,i,level)
}
assert.equal(counts.models,all.size)
for(const g of all.values())g.dispose()
console.log(JSON.stringify({bytes:total,...counts,triangles:sizesByPlant},null,1))
