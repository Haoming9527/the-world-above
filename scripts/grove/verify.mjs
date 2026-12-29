/** Structural checks on the actual compressed payload, without a display. */
import assert from 'node:assert/strict'
import {readFile,readdir,stat} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import {Vector3} from 'three'
import {GROVE,TRAINED} from '../../src/grove/index.js'
import {decodeGrove} from '../../src/grove/decode.js'
import {crownShell} from '../../src/grove/canopy.js'

const directory=resolve(process.argv[2]??fileURLToPath(new URL('../../public/grove',import.meta.url)))
const file=name=>resolve(directory,name)
const files=(await readdir(directory,{withFileTypes:true})).filter(f=>f.isFile())
const sizes=await Promise.all(files.map(async f=>(await stat(file(f.name))).size))
const total=sizes.reduce((a,b)=>a+b)
assert(total<=5_428_340+700_000+300_000,'Transfer budget exceeded')
const packed=await readFile(file('grove.bin'))
const all=await decodeGrove(packed)
const counts={models:0,wood:0,leaves:0,vertices:0}
const sizesByPlant={}
const a=new Vector3(),b=new Vector3(),c=new Vector3()

function check(mesh,species,level){
  const {name,attributes:{position,normal,uv,twig},index}=mesh
  const spec=GROVE[species]
  mesh.computeBoundingBox()
  const n=position.count
  const tree=spec.row>=0
  assert(n===normal.count&&n===uv.count&&n===twig.count)
  assert(n<65536)
  assert(index.count%3===0)
  const triangles=index.count/3
  const foliage=v=>(twig.array[4*v+2]&7)>=4
  const trained=level===2&&tree
  const sun=mesh.getAttribute('sideAccess'),zenith=mesh.getAttribute('skyAccess')
  assert(!!sun===trained&&!!zenith===trained)
  let daylight=0,tissue=0,lowest=1,highest=0
  const free=new Map(),edges=new Map(),vertices=new Map(),keys=new Uint32Array(n)
  let height=0,radius=0,moving=0,minAO=1,maxAO=0
  for(let i=0;i<n;i++){
    a.fromBufferAttribute(position,i)
    assert(Number.isFinite(a.lengthSq()),name+' nonfinite position')
    b.fromBufferAttribute(normal,i)
    assert(Math.abs(b.length()-1)<.008,name+' normal decoding')
    const hanging=species==='ivy'
    height=Math.max(height,hanging?-a.y:a.y)
    radius=Math.max(radius,hanging?Math.abs(a.x):Math.hypot(a.x,a.z))
    minAO=Math.min(minAO,twig.getW(i))
    maxAO=Math.max(maxAO,twig.getW(i))
    const amp=twig.getX(i)+twig.getY(i)
    if(amp>0.)moving++
    if(!hanging&&a.y<=0.)assert(amp===0,name+' unanchored root')
    if(foliage(i)){
      if(trained){
        assert.equal(twig.array[4*i+2]&7,5)
        const values=[sun.getX(i),sun.getY(i),sun.getZ(i),sun.getW(i),zenith.getX(i)]
        assert(values.every(x=>x>=0&&x<=1))
        lowest=Math.min(lowest,...values)
        highest=Math.max(highest,...values)
        daylight+=values.reduce((a,b)=>a+b)
        tissue+=5
      }
      for(const st of [uv.getX(i),uv.getY(i)])assert(st>0&&st<1,name+' sample outside atlas')
    }else{
      const key=[a.x,a.y,a.z].join(',')
      if(!vertices.has(key))vertices.set(key,vertices.size)
      keys[i]=vertices.get(key)
    }
  }
  assert(moving>0,name+' no wind')
  assert(minAO>0&&maxAO<=1&&maxAO>minAO,name+' visibility')
  if(trained){
    assert(sun.count===n&&zenith.count===n)
    assert(highest-lowest>.66,name+' unchanging sun access')
    assert(daylight/tissue>.24&&daylight/tissue<.83,name+' outlying shoot transmission')
  }
  if(level===0){
    assert(Math.abs(height-spec.height)<.002,name+' height')
    assert(Math.abs(radius-spec.radius)<.002,name+' radius')
    if(tree)assert(triangles>=20000&&triangles<=35000)
  }
  if(level===1&&tree)assert(triangles<=4000&&triangles>=1000)
  if(level===2)assert(triangles<(tree?700:100))
  function edge(i,j){
    const k=i<j?i*65536+j:j*65536+i
    edges.set(k,(edges.get(k)||0)+1)
    free.set(k,(free.get(k)||0)+(i<j?1:-1))
  }
  let wood=0,leaves=0,collapsed=0
  for(let i=0;i<index.count;i+=3){
    const u=index.getX(i),v=index.getX(i+1),w=index.getX(i+2)
    assert(u<n&&v<n&&w<n)
    assert(foliage(u)===foliage(v)&&foliage(u)===foliage(w))
    a.fromBufferAttribute(position,u)
    b.fromBufferAttribute(position,v).sub(a)
    c.fromBufferAttribute(position,w).sub(a)
    if(b.cross(c).lengthSq()<1e-22)collapsed++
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
for(const [id,spec] of Object.entries(GROVE)){
  for(let variant=0;variant<spec.variants;variant++){
    for(let level=0;level<(spec.row>=0?2:3);level++){
      const shape=all.get(id+variant+'-'+level)
      assert(shape,id+' missing geometry')
      check(shape,id,level)
    }
  }
}
for(const key of Object.keys(TRAINED)){
  const id=key.slice(0,-1)
  assert(GROVE[id]?.row>=0)
  for(let level=0;level<3;level++){
    const shape=all.get(key+'-'+level)
    assert(shape,key+' missing geometry')
    check(shape,id,level)
  }
}
assert.equal(counts.models,all.size)
assert.equal(crownShell(false).index.count,96*3)
assert.equal(crownShell(true).index.count,2*3)
for(const g of all.values())g.dispose()
console.log(JSON.stringify({bytes:total,...counts,triangles:sizesByPlant},null,1))
