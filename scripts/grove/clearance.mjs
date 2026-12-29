// Build the actual ferry planting schedule without a renderer. All branches,
// leaves, retaining shoes and lamps use the same metric frames as the street.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import * as T from 'three'
import {avenue} from '../../src/quay/street.js'
import {riverfront} from '../../src/quarter/riverside.js'
import {shz} from '../../src/quarter/paving.js'
import {decodeGrove} from '../../src/grove/decode.js'
import {TRAINED} from '../../src/grove/index.js'

const models=await decodeGrove(await readFile(new URL('../../public/grove/grove.bin',import.meta.url)))
const noop=()=>{}
const m=new Proxy({},{get:(o,k)=>o[k]??=new T.MeshStandardMaterial()})
let site
const beds=[],lamps=[]
const app={
  scene:new T.Scene(),settings:{tier:2},quay:{m},depot:{field:()=>m.soil},
  barriers:{box:noop,post:noop},woods:{grove:{
    add(id,p,q,k,variant,shade,reach,retain){
      if(!site)return
      const local=new T.Matrix4().compose(p,q,new T.Vector3(k,k,k)).premultiply(site.inv)
      site.specimens.push({id,p,q,k,variant,shade,reach,retain,local})
    }
  }}
}
const street=avenue(app,shz,634132617,'Check the avenue')
const K=street.kit,item=K.item
K.item=(type,material,at,options)=>{
  if(site){
    if(material===m.soil)site.soils.push({type,inv:at.clone().invert()})
    const y=at.clone().premultiply(site.inv).elements
    site.base=Math.min(site.base,y[13]-(Math.abs(y[1])+Math.abs(y[5])+Math.abs(y[9]))*.5)
  }
  return item(type,material,at,options)
}
const set={
  reserve:noop,fixture:noop,
  lamp(frame,h){lamps.push({frame,h})},
  bed(frame,w,d,spec,h,tint){
    if(spec?.[5]!=null){
      site={frame,inv:frame.mat.clone().invert(),w,d,h,id:spec[5],specimens:[],soils:[],base:Infinity}
      beds.push(site)
    }
    street.bed(frame,w,d,spec,h,tint)
    site=null
  }
}
riverfront({app,K,m,set,street})
assert.equal(beds.length,21)
const summary={beds:beds.length,companions:0,heights:[],trained:0,clearance:Infinity,
  nearestLight:Infinity,rootCover:Infinity,contact:Infinity,motion:0,movingClearance:Infinity}
// Volumes enclose the complete sightlines, with allowance for eye
// height, cylindrical rise and the width of each sign or ticket gate.
// They cover the approaches from the Old Seed Garden, the central walk
// and the ramp, then the route from the stairhead to Gannet's gate.
// These are world-space boxes. Keep their extents conservative.
const corridor=(name,s0,s1,y0,y1,z0,z1)=>({
  name,box:new T.Box3(new T.Vector3(s0,y0,z0),new T.Vector3(s1,y1,z1))
})
const approaches=[
  corridor('Pier 2 and ramp sign',-3.62,7.29,0,2.18,-132.5,-106),
  corridor('Water gate',27.58,33.36,0,2.41,-127,-113),
  corridor('Step-free route',42.44,48.71,0,2.65,-132.5,-114),
  corridor('Departure board and folding gate',-3.53,15.42,-1.52,2.22,-140.75,-126)
]
const swath=new T.Box3()
const v=new T.Vector3(),pole=new T.Vector3()
function excursion(twig,i){
  // The three wave magnitudes sum to 1.69. The wind vector is horizontal,
  // with norm less than one. The largest simultaneous component bounds
  // form a sphere, conservative for every relative angle of a lamp.
  const x=twig.getX(i),y=twig.getY(i)
  return Math.hypot(.081*1.69*x+.021*y,.036*y)
}
function passage(position,index,local,motion,bed){
  const triangle=new T.Triangle()
  const strips=[]
  for(const axis of ['x','z'])for(const side of [-1,1]){
    const box=new T.Box3(new T.Vector3(-12,-3,-12),new T.Vector3(12,2.20,12))
    box[side>0?'min':'max'][axis]=side*.5*(axis==='x'?bed.w:bed.d)
    strips.push(box)
  }
  const expanded=new T.Box3()
  for(let j=0;j<index.count;j+=3){
    const i=index.getX(j),k=index.getX(j+1),l=index.getX(j+2)
    const a=triangle.a.fromBufferAttribute(position,i).applyMatrix4(local)
    const b=triangle.b.fromBufferAttribute(position,k).applyMatrix4(local)
    const c=triangle.c.fromBufferAttribute(position,l).applyMatrix4(local)
    const pad=Math.max(motion[i],motion[k],motion[l])
    if(Math.min(a.y,b.y,c.y)>2.2+pad)continue
    for(const box of strips){
      assert(!expanded.copy(box).expandByScalar(pad).intersectsTriangle(triangle),'low branch over path at bed '+bed.id)
    }
  }
}
function lampCheck(shape,toLamp,h){
  const projected=toLamp.clone().multiply(shape.local)
  const box=(x,y,z,w,t,d)=>new T.Box3(new T.Vector3(x,y,z),new T.Vector3(w,t,d))
  const keep=[box(-.081,0,-.081,.081,h+.061,.081),
              box(-.272,h-.386,.249,.272,h+.227,.793),
              box(-.038,h-.71,-.031,.038,h-.255,.551)]
  const triangle=new T.Triangle()
  const {position,index,movement}=shape
  const moving=new T.Box3()
  for(let i=0;i<index.count;i+=3){
    const a=triangle.a.fromBufferAttribute(position,index.getX(i)).applyMatrix4(projected)
    const b=triangle.b.fromBufferAttribute(position,index.getX(i+1)).applyMatrix4(projected)
    const c=triangle.c.fromBufferAttribute(position,index.getX(i+2)).applyMatrix4(projected)
    const pad=Math.max(.055,movement[index.getX(i)],movement[index.getX(i+1)],movement[index.getX(i+2)])
    if(Math.min(a.y,b.y,c.y)>h+.227+pad||Math.min(a.x,b.x,c.x)>.272+pad||Math.max(a.x,b.x,c.x)<-.272-pad)continue
    for(const prism of keep)assert(!moving.copy(prism).expandByScalar(pad).intersectsTriangle(triangle),'lamp contact on bed '+shape.id)
  }
}
function sightlines(bed,record){
  // Bronze shrubs share the green shrub 1 geometry.
  const key=record.id+(record.id==='shrub'&&record.variant===2?1:record.variant)
  const world=bed.frame.mat.clone().multiply(record.local)
  const n=models.has(key+'-2')?3:2
  for(let i=0;i<n;i++){
    const model=models.get(key+'-'+i)
    assert(model,key+'-'+i)
    const {position,twig}=model.attributes
    const bounds=new T.Box3()
    let motion=0
    for(let j=0;j<position.count;j++){
      bounds.expandByPoint(v.fromBufferAttribute(position,j).applyMatrix4(world))
      motion=Math.max(motion,excursion(twig,j))
    }
    // Broad rejection before testing triangles. Include the full leaf
    // card and the largest possible sway under the actual wind function.
    bounds.expandByScalar(motion)
    for(const {name,box} of approaches){
      if(!box.intersectsBox(bounds))continue
      const {index}=models.get(key+'-'+i)
      const tri=new T.Triangle()
      for(let j=0;j<index.count;j+=3){
        const a=index.getX(j),b=index.getX(j+1),c=index.getX(j+2)
        tri.a.fromBufferAttribute(position,a).applyMatrix4(world)
        tri.b.fromBufferAttribute(position,b).applyMatrix4(world)
        tri.c.fromBufferAttribute(position,c).applyMatrix4(world)
        const pad=Math.max(excursion(twig,a),excursion(twig,b),excursion(twig,c))
        assert(!swath.copy(box).expandByScalar(pad).intersectsTriangle(tri),
          'obstructed sightline to '+name+' at bed '+bed.id+' ('+key+')')
      }
    }
  }
}
for(const bed of beds){
  assert.equal(bed.soils.length,1)
  const soil=bed.soils[0]
  assert(bed.base<-.035)
  for(const record of bed.specimens){
    const {p:base,retain}=record
    v.copy(base).applyMatrix4(soil.inv)
    assert(Math.abs(v.y)<.5)
    const at=soil.type==='soil'?Math.hypot(v.x,v.z):Math.max(Math.abs(v.x),Math.abs(v.z))
    assert(at<.5,'root outside bed '+bed.id+' '+at)
    summary.rootCover=Math.min(summary.rootCover,.5-at)
    assert(retain>=175)
    sightlines(bed,record)
  }
  const tree=bed.specimens[0]
  assert(tree.id==='plane'||tree.id==='pear')
  assert(bed.specimens.length>=2)
  summary.companions+=bed.specimens.length-1
  const key=tree.id+tree.variant
  const trained=Object.hasOwn(TRAINED,key)
  if(trained)summary.trained++
  const nearby=lamps.filter(l=>l.frame.p.distanceTo(tree.p)<8.)
  let clearance=Infinity,nearest=Infinity
  for(let level=0;level<(trained?3:2);level++){
    const shape=models.get(key+'-'+level)
    const {position,twig}=shape.attributes
    const movement=new Float64Array(position.count)
    const lampTests=nearby.map(({frame,h})=>({h,toLamp:frame.mat.clone().invert().multiply(bed.frame.mat)}))
    for(let i=0;i<position.count;i++){
      v.fromBufferAttribute(position,i).applyMatrix4(tree.local)
      const radius=movement[i]=excursion(twig,i)
      summary.motion=Math.max(summary.motion,radius)
      if(Math.abs(v.x)+radius>.5*bed.w||Math.abs(v.z)+radius>.5*bed.d){
        summary.movingClearance=Math.min(summary.movingClearance,v.y-radius)
      }
      if(Math.abs(v.x)>.5*bed.w-.09||Math.abs(v.z)>.5*bed.d-.09){
        clearance=Math.min(clearance,v.y)
      }
      for(const {h,toLamp} of lampTests){
        pole.copy(v).applyMatrix4(toLamp)
        const body=Math.hypot(pole.x,pole.z,Math.max(0,pole.y-h))-.081
        const lens=Math.hypot(pole.x,pole.z-.521,Math.max(0,pole.y-h-.227,h-.383-pole.y))-.272
        nearest=Math.min(nearest,body,lens)
      }
    }
    passage(position,shape.index,tree.local,movement,bed)
    for(const {h,toLamp} of lampTests)lampCheck({id:bed.id,position,index:shape.index,local:tree.local,movement},toLamp,h)
    if(!level){
      shape.computeBoundingBox()
      const h=shape.boundingBox.max.y*tree.k
      const base=shape.boundingBox.min.y*tree.k+tree.local.elements[13]
      summary.contact=Math.min(summary.contact,bed.h-.041-base)
      summary.heights.push(+h.toFixed(2))
    }
  }
  if(process.env.DETAIL)console.log(bed.id,key,bed.specimens.length-1,clearance.toFixed(3),nearest.toFixed(3))
  summary.nearestLight=Math.min(summary.nearestLight,nearest)
  summary.clearance=Math.min(summary.clearance,clearance)
}
summary.approaches=approaches.map(x=>x.name)
console.log(JSON.stringify(summary,null,1))
assert(summary.clearance>2.21&&summary.nearestLight>.105&&summary.contact>.058)
assert(summary.movingClearance>2.2)
for(const g of models.values())g.dispose()
