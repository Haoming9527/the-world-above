import * as T from 'three'
import {species} from './forms.js'
import {R,toXYZ} from '../base/space.js'
import {makeSurface} from '../understory/habitat.js'

// The ruled deck gives us the correct parcel, but a rendered course is a
// chord, not an arc. Even the ~0.3 mm difference can swallow a petal. Keep
// an index into the actual public path triangles, without duplicating them.
function paving(ways){
  const parts=[]
  let left=Infinity,right=-Infinity,front=Infinity,back=-Infinity
  for(const mesh of ways.root.children){
    if(!mesh.material?.userData?.pavingYard)continue
    const p=mesh.geometry.attributes.position.array,tri=mesh.geometry.index.array
    parts.push({p,tri})
    for(let k=0;k<p.length;k+=3){
      left=Math.min(left,p[k]);right=Math.max(right,p[k])
      front=Math.min(front,p[k+2]);back=Math.max(back,p[k+2])
    }
  }
  if(!parts.length)return ()=>false
  const x0=Math.floor(left*.5),z0=Math.floor(front*.5)
  const columns=Math.floor(right*.5)-x0+1,rows=Math.floor(back*.5)-z0+1
  const cell=(i,j)=>(j-z0)*columns+i-x0
  // Packed two-metre bins, one triangle address per covered cell. The
  // prefix scan avoids an object and allocation per triangle or cell.
  const offset=new Uint32Array(columns*rows+1)
  function fill(out){
    for(let part=0;part<parts.length;part++){
      const {p,tri}=parts[part]
      const bits=part<<23
      for(let k=0;k<tri.length;k+=3){
        const a=tri[k]*3,b=tri[k+1]*3,c=tri[k+2]*3
        const x=p[a],z=p[a+2],u=p[b],v=p[b+2],s=p[c],t=p[c+2]
        if((v-z)*(s-x)-(u-x)*(t-z)<.0000001)continue
        const l=Math.floor(Math.min(x,u,s)*.5),r=Math.floor(Math.max(x,u,s)*.5)
        const f=Math.floor(Math.min(z,v,t)*.5),g=Math.floor(Math.max(z,v,t)*.5)
        for(let i=l;i<=r;i++)for(let j=f;j<=g;j++){
          const id=cell(i,j)
          if(out)out[--offset[id]]=k|bits
          else offset[id]++
        }
      }
    }
  }
  fill(null)
  for(let k=1;k<offset.length;k++)offset[k]+=offset[k-1]
  const grid=new Uint32Array(offset[offset.length-1])
  fill(grid)
  function fit(centre,tan,normal,limit=.004){
    const {x,y,z}=centre
    const bin=cell(Math.floor(x*.5),Math.floor(z*.5))
    if(bin<0||bin>=offset.length-1)return false
    let dist=limit,dy=0,dx=0,dz=0,found=false
    for(let i=offset[bin];i<offset[bin+1];i++){
      const ref=grid[i],k=ref&0x7fffff
      const {tri,p}=parts[ref>>>23]
      const a=tri[k]*3,b=tri[k+1]*3,c=tri[k+2]*3
      const ax=p[a],az=p[a+2]
      const u=x-ax,v=z-az,bx=p[b]-ax,bz=p[b+2]-az,cx=p[c]-ax,cz=p[c+2]-az
      const den=bz*cx-bx*cz
      const wb=(cx*v-cz*u)/den,wc=(bz*u-bx*v)/den
      if(wb<-.00014||wc<-.00014||wc+wb>1.00014)continue
      const ay=p[a+1],by=p[b+1]-ay,cy=p[c+1]-ay
      const sx=(cy*bz-by*cz)/den,sz=(by*cx-cy*bx)/den
      if(sx*sx+sz*sz>.18)continue
      // Evaluate the intersection with a ray along the local cylinder
      // radius rather than a globally vertical line.
      const step=(ay+by*wb+cy*wc-y)/(1+tan*sx)
      if(Math.abs(step)>=dist)continue
      dist=Math.abs(step);dy=step;dx=sx;dz=sz;found=true
    }
    if(found){
      centre.x-=dy*tan;centre.y+=dy
      normal.set(-dx,1,-dz).normalize()
    }
    return found
  }
  fit.bytes=grid.byteLength+offset.byteLength
  return fit
}

export function surfaces(app,forms){
  const {ways,set}=app.district,{land}=app
  const access=app.ward.access
  const streets=new Map(ways.patches.map(p=>[p.grade,p]))
  const spaces=new Map(access.spaces.filter(s=>streets.has(s.solution)).map(s=>[s.i,streets.get(s.solution)]))
  let stepped=false
  const project=paving(ways),survey=makeSurface(land.survey)
  const patch=new Float64Array(3)
  const site=new T.Vector3(),normal=new T.Vector3(),x=new T.Vector3(),z=new T.Vector3()
  const result=new T.Matrix4()
  const structures=[...set.hard,...set.houses]
  const local=(s,t)=>structures.filter(r=>{
    const h=(r.a??r.r)+(r.b??0)+2.7
    return Math.abs(r.x-s)<h&&Math.abs(r.z-t)<h
  })
  function fit(s,t,r,turf,avoid){
    if(set.measure(s,t,r+.02,avoid)<r+.004)return
    const support=access.floor(s,t,.261,true)
    stepped=false
    const sin=Math.sin(s/R),cos=Math.cos(s/R)
    if(turf){
      if(support)return
      const h=land.height(s,t)
      if(h<-.002||h>.045)return
      survey(s,t,patch)
      if(Math.abs(h-patch[0])>.00045||patch[1]**2+patch[2]**2>.0019)return
      toXYZ(s,patch[0],t,site)
      normal.set(-sin-cos*patch[1],cos-sin*patch[1],-patch[2]).normalize()
    }else{
      const owner=support&&spaces.get(support.key)
      if(!owner)return
      const trail=owner.style==='trail'||owner.style==='soil'
      stepped=trail||!!owner.water
      toXYZ(s,support.h,t,site)
      if(!project(site,sin/cos,normal,trail?.011:.004))return
    }
    // Overhang is only legal along a flush seam. Do not bridge a step,
    // a garden wall or the transition from the turf onto raised paving.
    for(let i=0;i<4;i++){
      const a=i%2===0?r*(1-i):0,b=i%2?r*(2-i):0
      const loc=access.floor(s+a,t+b,.271,true)
      if(turf){
        if(loc||Math.abs(land.height(s+a,t+b)-patch[0]-a*patch[1]-b*patch[2])>.0007)return
      }else{
        if(!loc||!spaces.has(loc.key))return
        toXYZ(s+a,loc.h,t+b,x)
        if(Math.abs(x.sub(site).dot(normal))>(stepped?.009:.0011))return
      }
    }
    z.set(0,0,1)
    x.crossVectors(normal,z).normalize()
    z.crossVectors(x,normal)
    // A fraction of a millimetre allows for the packed depth buffer and
    // the relief in the dust. The supporting plane itself stays unchanged.
    site.addScaledVector(normal,turf?.00021:.00013)
    return result.makeBasis(x,normal,z).setPosition(site)
  }
// Each template has a stable contact triangle on its convex hull. The
  // bevel across a rolled gravel verge can differ by several millimetres
  // over the length of one twig. Evaluate that tripod on the actual deck.
  const body=forms??app.fall.group.children
  const feet=species.map((_,id)=>{
    const part=body[id].form||body[id].geometry
    const p=part.attributes.position
    const low=[]
    for(let k=0;k<p.count;k++)if(p.getY(k)<.0001)low.push(new T.Vector3().fromBufferAttribute(p,k))
    const base=low.filter(p=>p.y<.000001)
    let area=0,tripod
    for(const a of base)for(const b of base)for(const c of base){
      const e=(b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x)
      if(e>area){area=e;tripod=[a,b,c]}
    }
    return {low,tripod}
  })
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),n=new T.Vector3()
  const v=new T.Vector3(),w=new T.Vector3(),rot=new T.Quaternion()
  const turn=new T.Matrix4(),centre=new T.Vector3()
  function sample(foot,m,out){
    out.copy(foot).applyMatrix4(m)
    return project(out,out.x/(R-out.y),v,.012)
  }
  function rest(m,id){
    if(!stepped)return true
    const {low,tripod}=feet[id]
    if(!sample(tripod[0],m,a)||!sample(tripod[1],m,b)||!sample(tripod[2],m,c))return false
    n.crossVectors(b.sub(a),c.sub(a)).normalize()
    if(n.y<0)n.negate()
    if(n.dot(normal)<.991)return false
    rot.setFromUnitVectors(normal,n)
    turn.makeRotationFromQuaternion(rot)
    m.premultiply(turn)
    centre.setFromMatrixColumn(m,0).multiplyScalar(tripod[0].x)
    centre.addScaledVector(w.setFromMatrixColumn(m,2),tripod[0].z)
    m.setPosition(centre.subVectors(a,centre))
    let minimum=Infinity,top=-Infinity
    for(const foot of low){
      w.copy(foot).applyMatrix4(m)
      const height=w.y
      if(!project(w,w.x/(R-w.y),v,.012))return false
      const gap=height-w.y
      minimum=Math.min(minimum,gap)
      top=Math.max(top,gap)
    }
    if(minimum<-.0013||top-minimum>.0018)return false
    m.elements[13]+=.00013-minimum
    return true
  }

  return {fit,local,rest,bytes:project.bytes||0}
}
