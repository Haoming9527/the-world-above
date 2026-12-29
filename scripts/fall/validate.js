import * as T from 'three'
import {toXYZ,toSHZ,upAt} from '../../src/base/space.js'
import {drifts,assemble,stride} from '../../src/fall/wind.js'
import {surfaces} from '../../src/fall/support.js'
import {species} from '../../src/fall/forms.js'

// Independent ray/triangle measurement, not the placement interpolator.
function triangleIndex(root){
  const grid=new Map(),v=new T.Vector3()
  for(const mesh of root.children){
    if(!mesh.material?.userData?.pavingYard)continue
    const g=mesh.geometry,pos=g.attributes.position,idx=g.index.array
    const vertices=Array.from({length:pos.count},(_,i)=>v.fromBufferAttribute(pos,i).clone())
    for(let k=0;k<idx.length;k+=3){
      const a=vertices[idx[k]],b=vertices[idx[k+1]],c=vertices[idx[k+2]]
      const tri=[a,b,c]
      const x0=Math.floor(Math.min(a.x,b.x,c.x)),x1=Math.floor(Math.max(a.x,b.x,c.x))
      const z0=Math.floor(Math.min(a.z,b.z,c.z)),z1=Math.floor(Math.max(a.z,b.z,c.z))
      for(let i=x0;i<=x1;i++)for(let j=z0;j<=z1;j++){
        const key=i*4096+j
        const list=grid.get(key)
        if(list)list.push(tri);else grid.set(key,[tri])
      }
    }
  }
  const ray=new T.Ray(new T.Vector3(),new T.Vector3(0,-1,0))
  return p=>{
    const row=grid.get(Math.floor(p.x)*4096+Math.floor(p.z))||[]
    ray.origin.copy(p);ray.origin.y+=.015
    let nearest=Infinity
    for(const [a,b,c] of row){
      if(ray.intersectTriangle(a,b,c,false,v)){
        const d=p.y-v.y
        if(Math.abs(d)<Math.abs(nearest))nearest=d
      }
    }
    return nearest
  }
}

function grassCheck(app){
  const {district,ward,herbs}=app
  const camera=app.camera.clone()
  const p=new T.Vector3(),target=new T.Vector3(),root=new T.Vector3()
  const names=new Set(district.ways.patches.map(p=>p.title))
  let inspected=0,floors=0,roots=0,inside=0,blades=0,penetrating=0
  const sample=[]
  for(const path of district.ways.patches){
    if(path.length<6&&path.style!=='trail'&&path.style!=='soil')continue
    const steps=Math.ceil(path.length/13)
    if(path.length<6&&inspected++%4)continue
    for(let i=0;i<steps;i++){
      path.sample(i/steps,0,p)
      toXYZ(p.x,p.y+1.68,p.z,camera.position)
      upAt(p.x,camera.up)
      path.sample(i/steps+3.4/path.length,0,p)
      toXYZ(p.x,p.y,p.z,target)
      camera.lookAt(target);camera.updateMatrixWorld(true)
      herbs.update(camera)
      floors++
      for(const item of herbs.group.children){
        if(!item.visible)continue
        const {position:v,root:site,habit:h}=item.geometry.attributes
        const fine=item===herbs.group.children[1]
        for(let j=0;j<item.geometry.instanceCount;j++){
          root.fromBufferAttribute(site,j)
          if(root.distanceToSquared(camera.position)>46)continue
          toSHZ(root,p)
          ++roots
          const s=ward.access.floor(p.x,p.z,.226,true)
          if(s&&s.h>p.y-.021&&names.has(s.title))inside++
          if(!fine)continue
          // These are the two feet of each true three-dimensional blade.
          // Check for a visible culm emerging from a constructed course.
          const c=h.getY(j),d=h.getZ(j),w=site.getW(j)
          for(let n=0;n<v.count;n+=5){
            const x=v.getX(n),z=v.getZ(n)
            const x0=p.x+(x*c-z*d)*w,z0=p.z+(z*c+x*d)*w
            const q=ward.access.floor(x0,z0,.226,true)
            blades++
            if(q&&names.has(q.title)&&q.h>p.y-.015&&q.h+.002<p.y+h.getX(j)*v.getY(n+4)){
              penetrating++
              if(sample.length<10)sample.push([x0,z0,q.title,q.h,p.y])
            }
          }
        }
      }
    }
  }
  return {floors,roots,inside,blades,penetrating,sample}
}

function movement(app,sites){
  const {fall}=app,camera=app.camera.clone()
  const restore=app.settings.tier
  const quality=[]
  const setPose=(x,h,z,tx,tz)=>{
    toXYZ(x,h,z,camera.position)
    upAt(x,camera.up);camera.lookAt(toXYZ(tx,.058,tz))
    camera.updateMatrixWorld(true);fall.update(camera)
  }
  const stats=()=>{
    const {count,triangles,clipped,bytes}=fall.stats
    return {count,triangles,clipped,bytes}
  }
  for(let q=0;q<=3;q++){
    fall.setQuality(q)
    let maxCount=0,maxTris=0,dropped=0,cases=0,peak=0
    for(const site of sites){
      if(site.turf||site.n<21)continue
      const {x,z}=site
      setPose(x-.97,1.703,z+1.34,x,z)
      const result=stats()
      maxCount=Math.max(maxCount,result.count)
      maxTris=Math.max(maxTris,result.triangles)
      peak=Math.max(peak,result.bytes)
      dropped+=result.clipped;cases++
    }
    setPose(-100.617,1.701,1.688,-98.738,.745)
    const lane=stats()
    setPose(-100,53.6,1.4,-99,.745)
    const air=stats()
    setPose(-100.617,1.701,1.688,-98.738,.745)
    const back=stats()
    quality.push({q,cases,maxCount,maxTris,dropped,peak,restored:lane.count===back.count&&
      lane.triangles===back.triangles&&lane.count>0&&air.count===0&&air.bytes===0})
  }
  fall.setQuality(restore)
  fall.update(app.camera)
  return quality
}

export function validate(app,grass=false){
  const {district,fall}=app
  const ray=triangleIndex(district.ways.root)
  const slots=[]
  for(const path of district.ways.patches){
    if(!path.water)continue
    for(const sign of [-1,1]){
      const e=sign*(1-2*path.water.setback/path.width)
      const a=path.sample(.15/path.length,e,new T.Vector3())
      const b=path.sample(1-.15/path.length,e,new T.Vector3())
      const x=b.x-a.x,z=b.z-a.z
      slots.push({a,x,z,inv:1/(x*x+z*z),half:.5*path.water.slot})
    }
  }
  function slotDistance(p){
    let d2=Infinity
    for(const {a,x,z,inv,half} of slots){
      const u=p.x-a.x,v=p.z-a.z
      const t=Math.min(1,Math.max(0,(u*x+v*z)*inv))
      const ds=u-x*t,dz=v-z*t
      if(ds*ds+dz*dz<half*half)return 0
      d2=Math.min(d2,ds*ds+dz*dz)
    }
    return Math.sqrt(d2)
  }
  let overSlot=0
  const feet=species.map(([name],i)=>{
    const g=fall.group.children[i].geometry
    const pos=g.attributes.position
    const points=[]
    for(let j=0;j<pos.count;j++){
      if(pos.getY(j)<.0001)points.push(new T.Vector3().fromBufferAttribute(pos,j))
    }
    if(points.length<2)throw Error(name+' has no stable support')
    return points
  })
  const p=new T.Vector3(),q=new T.Vector3()
  const m=new T.Matrix4()
  const support=surfaces(app),sites=drifts(district)
  let lowP=1,highP=-1,min=1,max=-1,over=.0,unknown=0,blocked=0,repeat=0,n=0,turf=0,distance=0,paved=0
  const offenders=[]
  for(const site of sites){
    const row=assemble(site,support),next=assemble(site,support)
    if(row.length!==next.length||row.some((v,i)=>!Number.isFinite(v)||next[i]!==v))repeat++
    for(let k=0;k<row.length;k+=stride){
      const id=row[k+19]
      m.fromArray(row,k)
      p.setFromMatrixPosition(m);toSHZ(p,q)
      if(district.set.measure(q.x,q.z,.01,district.set.houses)<.009||
        district.set.measure(q.x,q.z,.01,district.set.hard)<.009)blocked++
      distance=Math.max(distance,Math.hypot(site.tree.x-q.x,site.tree.z-q.z)/site.tree.r)
      if(site.turf)turf++;else paved++
      if(!site.turf&&slotDistance(q)<.19){
        const g=fall.group.children[id].geometry,vertex=g.attributes.position
        for(let j=0;j<vertex.count;j++){
          p.fromBufferAttribute(vertex,j).applyMatrix4(m)
          toSHZ(p,q)
          if(slotDistance(q)===0){overSlot++;break}
        }
      }
      let low=Infinity
      for(const point of feet[id]){
        p.copy(point).applyMatrix4(m)
        let d
        if(site.turf){
          toSHZ(p,q)
          d=q.y-app.land.height(q.x,q.z)
        }else d=ray(p)
        if(!Number.isFinite(d)){unknown++;continue}
        n++
        low=Math.min(low,d)
      }
      min=Math.min(min,low);max=Math.max(max,low)
      if(!site.turf){lowP=Math.min(lowP,low);highP=Math.max(highP,low)}
      if(low<-.00041||low>.00069){
        over++
        if(offenders.length<8)offenders.push([id,site.path?.title,low,p.x,p.z])
      }
    }
  }
  const contact={paved,turf,min,max,lowP,highP,n,overSlot,over,unknown,blocked,distance,repeat,offenders}
  const grassData=grass?grassCheck(app):null
  return {contact,grass:grassData,movement:movement(app,sites),error:app.renderer.getContext().getError()}
}
