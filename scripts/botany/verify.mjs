/** Run against the actual distributed mesh. Optional second argument is a
 * build cache for diagnostics requiring individual leaf and berry identities. */
import assert from 'node:assert/strict'
import {readFileSync,statSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {Triangle,Vector3} from 'three'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {checkCrown} from './pachira-check.mjs'
import {decodePlants} from '../../src/botany/index.js'

const [dir=fileURLToPath(new URL('../../public/botany/',import.meta.url)),cache] = process.argv.slice(2)
const bytes = path => Uint8Array.from(readFileSync(path)).buffer
const packed=bytes(join(dir,'botany.bin'))
await MeshoptDecoder.ready
const collection=decodePlants(packed)
const sizes=['sill.webp','sill-nr.jpg','garden.webp','garden-nr.jpg'].map(p=>statSync(join(dir,p)).size)
const payload=packed.byteLength+sizes.reduce((a,b)=>a+b)
const height={
  pachira:1.90,heart:.84,succulent:.27,calathea:.767,herbs:.65,flower:.705,tomato:1.343
}
const baseHeight={
  pachira:.39,heart:.26,succulent:.12,calathea:.218,herbs:.218,flower:.218,tomato:.237
}

// Absolute displacement bound across the entire wind cycle in leaf.js.
const bound=(a,b)=>Math.hypot(.014,.0016,.009)*1.36*a + Math.hypot(.003,.0055,.004)*b
let triangles=0
for (const key in height) {
  const {geometry:g}=collection.get(key)
  const {position:p,normal:n,uv,garden:w}=g.attributes
  const {index}=g
  assert.equal(index.count%3,0)
  triangles+=index.count/3
  for(const i of index.array) assert(i<p.count)
  for(const attr of [p,n,uv,w]) {
    assert.equal(attr.count,p.count)
    assert(attr.array.every(Number.isFinite))
  }
  if(key==='pachira'){
    const {gauze,pinna}=g.attributes
    assert(gauze?.count===p.count && pinna?.count===p.count,'missing crown attributes')
    assert(gauze.itemSize===4 && pinna.itemSize===4 && gauze.normalized && pinna.normalized,
      'wrong transfer stream')
    // East gallery copy. Treat all projecting wall fins as one solid
    // boundary and include the full sweep of every vertex.
    let gap=Infinity
    const turn=-1.73,size=.954
    for(let i=0;i<p.count;i++){
      const x=4.994+size*(Math.cos(turn)*p.getX(i)+Math.sin(turn)*p.getZ(i))
      const z=5.218+size*(Math.cos(turn)*p.getZ(i)-Math.sin(turn)*p.getX(i))
      const range=size*bound(w.getX(i),w.getY(i))
      gap=Math.min(gap,5.3295-x-range,z-4.391-range)
      if(w.getZ(i)>.25)assert(pinna.getW(i)>.17 && pinna.getW(i)<.63,'rib scale')
      if(w.getZ(i)===0)assert(gauze.getX(i)+gauze.getY(i)+gauze.getZ(i)+gauze.getW(i)===0,
        'extra scattering data on opaque trunk or ceramic')
    }
    assert(gap>.012,'gallery trim clearance')
    console.log('Gallery trim clearance ≥',(gap*1000).toFixed(2),'mm including wind')
  }
  g.computeBoundingBox()
  const {min,max}=g.boundingBox
  assert.equal(min.y,0,key+' ground')
  assert(Math.abs(max.y-height[key])<.02,key+' height')
  let support=0,largest=0,dark=1,bright=0
  for(let i=0;i<p.count;i++) {
    const x=p.getX(i), y=p.getY(i), z=p.getZ(i)
    const swing=w.getX(i), flutter=w.getY(i)
    const move=bound(swing,flutter)
    const local=new Vector3(x,y,z)
    assert(local.distanceTo(g.boundingSphere.center)+move<g.boundingSphere.radius,key+' culling margin')
    assert(Math.abs(new Vector3().fromBufferAttribute(n,i).length()-1)<.012,key+' normal at '+i)
    assert(uv.getX(i)>0 && uv.getX(i)<1 && uv.getY(i)>0 && uv.getY(i)<1,key+' atlas')
    if(y===0) support++
    if(y<baseHeight[key]) assert.equal(move,0,key+' rigid base')
    largest=Math.max(largest,move)
    dark=Math.min(dark,w.getW(i))
    bright=Math.max(bright,w.getW(i))
    if(key==='flower'||key==='herbs') {
      assert(z-.009*1.36*swing-.004*flutter>-.211,key+' windbreak clearance')
      if(y<.217) assert(Math.abs(x)<.701 && Math.abs(z)<.191,key+' bottom tray dimensions')
    }
  }
  assert(support>1,key+' stable footing')
  assert(dark<.58 && bright>.8,key+' diffuse visibility')
  console.log(key,index.count/3,'triangles, height',max.y.toFixed(3),'m, maximum motion', (largest*1e3).toFixed(2),'mm')
}
console.log(payload,'bytes,',triangles,'triangles')
assert(payload<=5_000_000 && triangles<=100_000,'botany budget')

if(cache) {
  checkCrown(collection.get('pachira').geometry,cache)
  // Use exact triangle closest points on the full leaf sheets. The cutouts
  // remove material, so this is conservative for arbitrary view directions.
  const {parts}=JSON.parse(readFileSync(join(cache,'data.json'),'utf8')).find(r=>r.name==='tomato')
  const verts=new Float32Array(bytes(join(cache,'tomato.vert')))
  const faces=new Uint32Array(bytes(join(cache,'tomato.tri')))
  const fruit=[],leaves=[]
  // Allow position rounding of half one grid step per axis, and weight rounding.
  const eps=Math.sqrt(3)/32768 + bound(.5/255,.5/255)
  for(const [start,n,f,nt,limit,name] of parts) {
    if(name!=='berry' && name!=='tomato') continue
    assert(nt===limit)
    const pos=i=>new Vector3().fromArray(verts,14*(start+i))
    const motion=i=>eps+bound(verts[14*(start+i)+12],verts[14*(start+i)+13])
    if(name==='berry') {
      assert(n===17*11)
      const c=new Vector3()
      for(let i=0;i<16;i++) c.addScaledVector(pos(17*5+i),1/16)
      let radius=0
      for(let i=0;i<n;i++) radius=Math.max(radius,c.distanceTo(pos(i))+motion(i))
      fruit.push({c,radius})
    } else {
      for(let j=f;j<f+nt;j++) {
        const [a,b,c]=faces.subarray(3*j,3*j+3)
        leaves.push({shape:new Triangle(pos(a),pos(b),pos(c)),extra:Math.max(motion(a),motion(b),motion(c))})
      }
    }
  }
  assert.equal(fruit.length,16)
  let nearestFruit=Infinity,nearestLeaf=Infinity
  for(const berry of fruit) {
    const {c,radius:r}=berry
    for(const other of fruit) if(other!==berry) {
      nearestFruit=Math.min(nearestFruit,c.distanceTo(other.c)-r-other.radius)
    }
    for(const {shape,extra} of leaves) {
      nearestLeaf=Math.min(nearestLeaf,c.distanceTo(shape.closestPointToPoint(c,new Vector3()))-r-extra)
    }
  }
  console.log('Allowing wind and quantization, fruit to fruit ≥', (1e3*nearestFruit).toFixed(2),
    'mm, fruit to blades ≥',(1e3*nearestLeaf).toFixed(2),'mm')
  assert(nearestFruit>0 && nearestLeaf>0)
}
