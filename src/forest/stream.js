import * as T from 'three'
import {GROVE} from '../grove/index.js'
import {toXYZ,groundQuat,Y,wrap} from '../base/space.js'
import {plot,hash32,NX,NZ,DX,DZ,ARC,species} from './plan.js'

const tile=64
const half=Math.hypot(tile*.5*DX,tile*.5*DZ)
const fromRim=new T.Quaternion()
const yaw=new T.Quaternion()
const point=new T.Vector3()
const scale=new T.Vector3()
const model=new T.Matrix4()
const out={}

function repose(root,survey){
  const {s,z,angle}=root
  const h=survey.height(s,z)
  groundQuat(s,fromRim).multiply(yaw.setFromAxisAngle(Y,angle))
  toXYZ(s,h-.018,z,point)
  return h
}

// Match the surface variation applied by the shared grove library.
function age(p){
  let h=Math.imul(Math.floor(p.x*1000),1597334677)^Math.imul(Math.floor(p.y*1000),3812015801)^Math.imul(Math.floor(p.z*1000),2798796415)
  h=Math.imul(h^(h>>>15),0x85ebca6b)
  h=Math.imul(h^(h>>>13),0xc2b2ae35)
  return ((h^(h>>>16))>>>7)/16777216-1
}

function sectors(survey,plots){
  const regions=[]
  for(let z=0;z<NZ;z+=tile)for(let x=0;x<NX;x+=tile){
    let count=0
    for(let j=z;j<z+tile;j++){
      const end=j*NX+x+tile
      for(let i=end-tile;i<end;i++)if(plots[i])count++
    }
    if(!count)continue
    const s=(x+.5*tile-NX/2)*DX
    const fz=(z+.5*tile-NZ/2)*DZ
    // A ridge at one corner can lie well above the centre of the sector.
    // Use conservative sampled bounds until its actual transforms exist.
    let lo=Infinity,hi=-Infinity
    for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++){
      const h=survey.height(s+i*tile*DX*.25,fz+j*tile*DZ*.25)
      lo=Math.min(lo,h)
      hi=Math.max(hi,h)
    }
    const centre=toXYZ(s,(lo+hi)*.5+8,fz)
    const coarse=new T.Sphere(centre,Math.hypot(half,(hi-lo)*.5+128)+68)
    regions.push({count,x,z,coarse,draw:null})
  }
  return regions
}

function populate(region,plots,survey,crowns){
  const {x,z,count}=region
  const box=new T.Box3()
  const bounds=new T.Sphere()
  const draw=crowns.batch(count,bounds)
  const {mesh}=draw
  let n=0
  for(let j=z;j<z+tile;j++){
    const end=j*NX+x+tile
    for(let i=end-tile;i<end;i++){
      const code=plots[i]
      if(!code)continue
      const p=plot(i,code,out)
      if(p.fork)continue
      repose(p,survey)
      box.expandByPoint(point)
      const details=GROVE[species[p.kind]]
      scale.set(p.width*details.height,p.height,p.width*details.height)
      model.compose(point,fromRim,scale)
      mesh.setMatrixAt(n,model)
      const g=(j&~3)*NX+((i%NX)&~3)
      const jitter=((hash32(g+6623)>>>8)&65535)/32768-1
      mesh.instanceColor.setXYZ(n,jitter,details.row+p.variant+.5+.46*age(point),p.shade)
      n++
    }
  }
  mesh.count=n
  if(draw.shade)draw.shade.count=n
  box.getBoundingSphere(bounds)
  bounds.radius+=38
  region.draw=draw
}

export function nearby(plots){
  const data={}
  return function query(s,z,radius,visit){
    if(!(radius>=0&&Number.isFinite(radius)))return 0
    const search=radius+.57
    const a=Math.floor((s-search)/DX+NX*.5)
    const b=Math.min(a+NX-1,Math.floor((s+search)/DX+NX*.5))
    const lo=Math.max(0,Math.floor((z-search)/DZ+NZ*.5))
    const hi=Math.min(NZ-1,Math.floor((z+search)/DZ+NZ*.5))
    let count=0
    for(let j=lo;j<=hi;j++)for(let i=a;i<=b;i++){
      const k=j*NX+(i%NX+NX)%NX
      const code=plots[k]
      if(!code)continue
      const p=plot(k,code,data)
      const d=wrap(p.s-s,ARC),w=p.z-z
      const id=species[p.kind],r=GROVE[id].trunk*p.w
      if(d*d+w*w>(radius+r)**2)continue
      count++
      visit?.(id,s+d,p.z,r,p.height)
    }
    return count
  }
}

const distances=[
  [84,121,420,660],[106,153,601,877],[138,190,784,1176],[162,223,987,1460]
]

export function stream({plan,survey,shadows,layer,crowns,bands,range,quality=2}){
  const regions=sectors(survey,plan.plots)
  const shadow=crowns.shadow
  layer.setup(plan,survey)
  const middleEye=new T.Vector3(Infinity,0,0)
  const eye=new T.Vector3()
  const stats={trees:plan.trees,stands:plan.stands,sectors:regions.length,
    active:0,batches:0,resident:0,near:layer.stats}
  function setQuality(q){
    quality=T.MathUtils.clamp(Math.round(q),0,3)
    layer.setQuality(quality)
    const d=distances[quality]
    bands.value.fromArray(d)
    range[0]=d[0]
    range[1]=d[1]
    if(shadow)shadow.uShadowBand.value.set([70,92,132,149][quality],[606,674,731,924][quality])
    middleEye.x=Infinity
  }
  function update(camera){
    camera.getWorldPosition(eye)
    if(middleEye.distanceToSquared(eye)>21*21){
      middleEye.copy(eye)
      let active=0,resident=0,batches=0
      const threshold=bands.value.w+40
      for(const region of regions){
        const distance=region.coarse.distanceToPoint(eye)
        if(distance>threshold){
          if(region.draw){
            if(distance>threshold+260){
              region.draw.dispose()
              region.draw=null
            }else{
              resident+=region.count
              region.draw.mesh.visible=false
              if(region.draw.shade)region.draw.shade.visible=false
            }
          }
          continue
        }
        resident+=region.count
        if(!region.draw)populate(region,plan.plots,survey,crowns)
        const {mesh,shade}=region.draw
        const d=mesh.boundingSphere.distanceToPoint(eye)
        mesh.visible=d<=threshold
        if(shade)shade.visible=d<=shadow.uShadowBand.value.y+42
        if(mesh.visible){
          active+=region.count
          batches++
        }
      }
      stats.active=active
      stats.batches=batches
      stats.resident=resident
      if(shadow){
        shadow.uVisitor.value.copy(eye)
        shadows.dirty()
      }
    }
    layer.update(camera)
    return stats
  }
  function dispose(){
    for(const region of regions)region.draw?.dispose()
    regions.length=0
    layer.dispose()
    crowns.dispose()
  }
  setQuality(quality)
  return {stats,setQuality,update,dispose}
}
