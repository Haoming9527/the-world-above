import * as T from 'three'
import {createGrove} from '../grove/index.js'
import {decodeGrove} from '../grove/decode.js'
import {toSHZ,toXYZ,groundQuat,Y} from '../base/space.js'
import {plot,hash32,NX,NZ,DX,DZ,ARC,LENGTH,species} from './plan.js'

const fromRim=new T.Quaternion()
const yaw=new T.Quaternion()
const point=new T.Vector3()
const scale=new T.Vector3()
const out={}

// The lee sides of tree groups collect low shrubs, with thinner grasses
// at the margin. Keep these inside a tree's own surveyed clearance.
function persistent(p){
  return p.zone===5&&Math.abs(p.s)<=768&&Math.abs(p.z)<=768
}

export function border(p,survey,layer,quality,bank=false){
  const seed=hash32(p.key+54263)
  const {s,z,angle,zone,deep}=p
  const margin=zone===5||zone===7
  const wet=.5+.5*Math.sin(s*.088+z*.036)*Math.sin(z*.103-s*.034)
  const patch=(seed&255)/255
  const orchard=zone===4
  const lush=margin?.96:deep?.73:.52
  if(patch>lush+.34*(wet-.5))return
  const n=orchard?3:Math.round((quality<1?4.8:8.7)*(.51+.76*wet))
  const h0=survey.height(s,z),onBank=persistent(p)
  const opening=angle+((seed>>>8)&1023)/1023*3.6
  for(let k=0;k<n;k++){
    const v=hash32(seed+k*3947)
    const u=(v&1023)/1023
    const r=((v>>>10)&1023)/1023
    const tall=((v>>>20)&1023)/1023
    const shrub=!orchard&&k<1+Math.floor(3*wet)
    if((shrub&&onBank)!==bank)continue
    const a=opening+k*.88+u*1.55
    const size=(shrub?.48+.96*tall:.38+.64*tall)*(orchard?.55:1.)
    const distance=(shrub?1.15:.73)+(deep?4.68:1.13)*r
    const x=s+Math.cos(a)*distance
    const y=z+Math.sin(a)*distance
    const h=survey.height(x,y)
    if(h<-2.34||Math.abs(h-h0)>1.57)continue
    toXYZ(x,h-.038,y,point)
    groundQuat(x,fromRim).multiply(yaw.setFromAxisAngle(Y,a*1.68))
    scale.set(size*(.73+.49*u),size*(.63+.56*r),size)
    const reach=bank?6.8/size:1
    layer.add(shrub?'shrub':'grass',point,fromRim,scale,v>>>31,.51+.25*wet+.11*tall,reach)
  }
}

// Sight lines across water stay open for hundreds of metres. Move the
// same shrubs to a resident batch with a longer last fade. Only grasses
// stream from these root cells. Number and positions are quality invariant.
function embankment({plots},survey,layer,willows){
  const w=Math.ceil(768/DX),d=Math.ceil(768/DZ)
  for(let z=NZ/2-d;z<NZ/2+d;z++)for(let i=z*NX+NX/2-w;i<z*NX+NX/2+w;i++){
    const code=plots[i]
    if(((code>>4)&7)!==5)continue
    const p=plot(i,code,out)
    if(persistent(p))border(p,survey,layer,2,true)
    if(p.fork){
      const g=(z&~3)*NX+((i%NX)&~3)
      const stagger=((hash32(g+6623)>>>8)&65535)/32768-1
      groundQuat(p.s,fromRim).multiply(yaw.setFromAxisAngle(Y,p.angle))
      toXYZ(p.s,survey.height(p.s,p.z)-.018,p.z,point)
      willows.add('willow',point,fromRim,scale.set(p.width,p.h,p.width),p.fork,p.shade,1,0,stagger)
    }
  }
  layer.commit()
  willows.commit()
  darkenRoots(willows.group)
}

function darkenRoots(group){
  // The forest owns its own material even when it shares the survey's
  // meshes. Shield the bole under its crown, especially near damp soil.
  for(const {material:m} of group.children){
    if(m.uniforms?.canopy&&!m.defines.SURVEY_TREE){
      m.defines.SURVEY_TREE=1
      m.needsUpdate=true
    }
    if(!m.uniforms?.sprigs||m.userData.rootShadow)continue
    const mark='float occlusion=vCondition.y;'
    if(!m.fragmentShader.includes(mark))throw Error('Incompatible grove surface')
    m.fragmentShader=m.fragmentShader.replace(mark,mark+/*glsl*/`
      if(!tissue){
        float altitude=dot(vStem,up);
        float wet=1.-smoothstep(.065,.87+1.23*(finish.r-.5),altitude);
        albedo*=mix(vec3(1.),vec3(.53,.61,.41),wet);
        occlusion*=.49+.51*smoothstep(.1,7.75,altitude);
      }
    `)
    // On the remote mesh a single leaf spray covers differently folded
    // blades. Its unresolved slopes broaden the reflected sun, particularly
    // at grazing angles. The first two meshes still carry separate blades.
    const roughness='float rough=clamp(finish.b,.32,.99);'
    if(!m.fragmentShader.includes(roughness))throw Error('Incompatible leaf surface')
    m.fragmentShader=m.fragmentShader.replace(roughness,roughness+/*glsl*/`
      if(vParams.x>4.5)rough=sqrt(sqrt(min(.965,rough*rough*rough*rough+.283)));
    `)
    m.defines.SURVEY_TREE=1
    m.userData.rootShadow=true
    m.needsUpdate=true
  }
}

// Fixed survey tiles stream into a small pool. Whole patches persist during
// movement, so a flight cannot force a rebuild of every nearby tree at once.
function grid(layers,sizeX,sizeZ,range,brush,field){
  const free=[...layers]
  const active=new Map()
  const candidates=[]
  const nx=NX/sizeX,nz=NZ/sizeZ
  const sx=sizeX*DX,sz=sizeZ*DZ
  const cache=new Map()
  let quality=2,serial=0
  let survey,plots
  function setup(plan,terrain){
    plots=plan.plots
    survey=terrain
  }
  function bounds(tx,tz){
    const cx=(tx+nx)%nx,id=tz*nx+cx
    if(cache.has(id))return cache.get(id)
    const x=cx*sizeX,z=tz*sizeZ
    let any=false
    for(let j=z;j<z+sizeZ&&!any;j++)for(let i=x;i<x+sizeX;i++){
      if(plots[j*NX+i]){any=true;break}
    }
    if(!any){cache.set(id,null);return null}
    const s=x*DX-ARC*.5,fz=z*DZ-LENGTH*.5
    let lo=Infinity,hi=-Infinity
    for(let j=0;j<=4;j++)for(let i=0;i<=4;i++){
      const h=survey.height(s+i*sx*.25,fz+j*sz*.25)
      lo=Math.min(lo,h)
      hi=Math.max(hi,h)
    }
    const pad=.14*Math.hypot(sx,sz)
    const item={id,x,z,low:lo-pad,high:hi+pad+25,layer:null,seen:-1,distance:Infinity}
    cache.set(id,item)
    return item
  }
  function release(patch){
    patch.layer.group.removeFromParent()
    patch.layer.reset()
    free.push(patch.layer)
    patch.layer=null
    active.delete(patch.id)
    field.epoch++
  }
  function install(patch){
    const layer=free.pop()
    if(!layer)throw Error('Too many active woodland tiles')
    const {x,z}=patch
    for(let j=z;j<z+sizeZ;j++)for(let i=x;i<x+sizeX;i++){
      const k=j*NX+i,code=plots[k]
      if(!code)continue
      const p=plot(k,code,out)
      if(brush){
        border(p,survey,layer,quality)
      }else if(!p.fork){
        const h=survey.height(p.s,p.z)
        groundQuat(p.s,fromRim).multiply(yaw.setFromAxisAngle(Y,p.angle))
        toXYZ(p.s,h-.018,p.z,point)
        layer.add(species[p.kind],point,fromRim,scale.set(p.width,p.h,p.width),p.variant,p.shade)
      }
    }
    layer.commit()
    if(!brush)darkenRoots(layer.group)
    field.group.add(layer.group)
    patch.layer=layer
    active.set(patch.id,patch)
    field.epoch++
  }
  function select(origin){
    serial++
    const end=range[1],keep=end+(brush?32:45)
    candidates.length=0
    if(origin.y<=598+keep){
      // A search in the chart needs more arc metres on the high ridges.
      // Shortest possible chord to a root that still has leaves in range.
      const factor=.85*Math.sqrt(Math.max(.65,1-origin.y/2560))
      const a=Math.floor((origin.x-keep/factor+ARC*.5)/sx)
      const b=Math.floor((origin.x+keep/factor+ARC*.5)/sx)
      const lo=Math.max(0,Math.floor((origin.z-keep+LENGTH*.5)/sz))
      const hi=Math.min(nz-1,Math.floor((origin.z+keep+LENGTH*.5)/sz))
      for(let j=lo;j<=hi;j++)for(let i=a;i<=b;i++){
        const patch=bounds(i,j)
        if(!patch)continue
        const x=Math.max(0,Math.abs((i+.5)*sx-ARC*.5-origin.x)-sx*.5)*factor
        const z=Math.max(0,Math.abs((j+.5)*sz-LENGTH*.5-origin.z)-sz*.5)
        const y=Math.max(0,patch.low-origin.y,origin.y-patch.high)
        const d=Math.sqrt(x*x+y*y+z*z)
        if(d>keep)continue
        patch.seen=serial
        patch.distance=d
        if(!patch.layer&&d<keep-6)candidates.push(patch)
      }
    }
    for(const p of active.values())if(p.seen!==serial)release(p)
    candidates.sort((a,b)=>a.distance-b.distance)
    for(let i=0;i<candidates.length;i++){
      const p=candidates[i]
      if(i>0&&p.distance>end+12)break
      install(p)
    }
  }
  function setQuality(n){
    if(n!==quality&&brush)for(const p of active.values())release(p)
    quality=n
    for(const layer of layers)layer.setQuality(n)
    if(brush)range.splice(0,2,...[[29,43],[35,55],[48,72],[54,83]][n])
  }
  function update(camera,result){
    for(const {layer} of active.values()){
      const stats=layer.update(camera)
      for(const k of fields)result[k]+=stats[k]
      for(let i=0;i<4;i++)result.lod[i]+=stats.lod[i]
    }
  }
  function dispose(){
    for(const layer of layers)layer.dispose()
    cache.clear()
    active.clear()
  }
  return {setup,select,setQuality,update,dispose}
}

const fields=['total','cells','activeCells','visible','submitted','triangles','draws','street']
export async function makeNear({source,assets,rig,clouds,shadows,quality,range}){
  const loader=new T.FileLoader(assets.loader?.manager).setResponseType('arraybuffer')
  const forks=loader.loadAsync('/forest/forks.bin').then(decodeGrove)
  const group=new T.Group()
  group.name='Woodland • under the canopy'
  const field={group,epoch:0}
  const eye=new T.Vector3(),origin=new T.Vector3()
  const prev=new T.Vector3(Infinity,0,0)
  const stats={lod:[0,0,0,0]}
  const under=[48,72]
  // The stream already invalidates the two shared maps together after
  // 21 m of travel. Newly activated cells outside that pass cannot cast
  // on its local receivers until the next refresh.
  const shadowView=shadows?{...shadows,dirty(){}}:null
  const layer=(distance,detail)=>createGrove(assets,rig,{source,clouds,shadows:shadowView,quality,range:distance,detail})
  const trees=await Promise.all(Array.from({length:20},()=>layer(range,.748)))
  const edge=await Promise.all(Array.from({length:28},()=>layer(under,1.48)))
  const bankRange=[444,534]
  const bank=await layer(bankRange,1.48)
  const plantings={meshes:await forks,rows:{willow2:0,willow3:0},castRange:731}
  const forkRange=[784,1176]
  const willows=await createGrove(assets,rig,{source,clouds,shadows:shadowView,quality,range:forkRange,detail:.748,plantings})
  willows.group.name='Woodland • the north bank'
  // Survey trees and their two crowns use different light and coverage
  // from the urban plantings. Submit their real materials before tiles
  // are in range. No survey rows, textures or buffers are uploaded.
  let seed=new T.Group()
  seed.name='Woodland • compiler samples'
  seed.visible=false
  const patch=new T.PlaneGeometry()
  function sample(material,geometry=patch){
    const mesh=new T.InstancedMesh(geometry,material,0)
    mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(),3)
    mesh.userData.peninsulaIgnore=true
    seed.add(mesh)
  }
  sample(trees[0].surface)
  for(const crown of trees[0].crowns)sample(crown.material,crown.geometry)
  darkenRoots(seed)
  // Outlying brush has neither the damp stems of surveyed trees nor
  // the building radiance used for the resident embankment shrubs.
  sample(edge[0].surface)
  group.add(seed)
  const primary=grid(trees,32,16,range,false,field)
  const border=grid(edge,8,8,under,true,field)
  function setQuality(n){
    forkRange.splice(0,2,...[[420,660],[601,877],[784,1176],[987,1460]][n])
    plantings.castRange=[606,674,731,924][n]
    willows.setQuality(n)
    bankRange.splice(0,2,...[[234,320],[346,423],[444,534],[509,618]][n])
    bank.setQuality(n)
    primary.setQuality(n)
    border.setQuality(n)
    prev.x=Infinity
  }
  function setup(plan,survey){
    embankment(plan,survey,bank,willows)
    group.add(bank.group,willows.group)
    primary.setup(plan,survey)
    border.setup(plan,survey)
  }
  function update(camera){
    if(seed){seed.removeFromParent();seed=null}
    camera.getWorldPosition(eye)
    if(eye.distanceToSquared(prev)>3.7*3.7){
      toSHZ(eye,origin)
      primary.select(origin)
      border.select(origin)
      prev.copy(eye)
    }
    for(const k of fields)stats[k]=0
    stats.lod.fill(0)
    primary.update(camera,stats)
    border.update(camera,stats)
    for(const resident of [bank,willows]){
      const wet=resident.update(camera)
      for(const k of fields)stats[k]+=wet[k]
      for(let i=0;i<4;i++)stats.lod[i]+=wet.lod[i]
    }
    return stats
  }
  function dispose(){
    primary.dispose()
    border.dispose()
    bank.dispose()
    willows.dispose()
    for(const mesh of plantings.meshes.values())mesh.dispose()
    group.clear()
    shadows?.dirty()
  }
  return Object.assign(field,{stats,setQuality,setup,update,dispose})
}
