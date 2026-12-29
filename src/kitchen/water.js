import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { group, mesh, patch } from './parts.js'
import { SOURCE_Y, HIT_Y } from './wash.js'

const OMEGA = Math.sqrt(9.80665 / 2560)
const R = 2560 - 54 - SOURCE_Y
const X = 4.187 - .323
const V0 = .87
const R0 = .00485

/**
 * A freely flying parcel, in the local vertical plane of the faucet.
 * Inertial release at (X,-R) with the habitat's tangential speed plus V0 down.
 * Rotate that straight path back through the hull angle. Local +z is habitat -x.
 */
export function path(t, p = new T.Vector3()) {
  const a = OMEGA*t, cs=Math.cos(a), sn=Math.sin(a)
  const x = X + OMEGA*R*t
  const y = -R + (OMEGA*X-V0)*t
  return p.set(0,-x*sn+y*cs+R,X-x*cs-y*sn)
}

function crossing() {
  let a=0, b=.5
  for (let i=0;i<36;i++) {
    const t=(a+b)/2
    if (path(t).y > HIT_Y-SOURCE_Y) a=t
    else b=t
  }
  return .5*(a+b)
}

export const FLIGHT = crossing()
const impact=path(FLIGHT)
const TAU=Math.PI*2
const around=10, along=32
const count=18

function makeDrops() {
  const drops=[]
  for (let i=0;i<count;i++) {
    const geo=new T.IcosahedronGeometry(.0005,0)
    drops.push(geo)
  }
  return mergeGeometries(drops)
}
function flowingGeometry() {
  const g=patch(around,along,(u,v) => [R0*Math.sin(u*TAU),-.42*v,R0*Math.cos(u*TAU)],
    {reverse:true, round:true})
  // The first rendered frame may only contain a few centimetres of water.
  // Keep the culling extent valid for the whole trajectory.
  g.computeBoundingSphere()
  g.boundingSphere.radius += .008
  g.attributes.position.setUsage(T.DynamicDrawUsage)
  g.attributes.normal.setUsage(T.DynamicDrawUsage)
  return g
}

function bend(g,t,begin,end) {
  const {position, normal}=g.attributes
  const c = new T.Vector3()
  for(let j=0;j<=along;j++) {
    const f=begin+(end-begin)*j/along
    path(f,c)
    // Conservation of volume in the narrowing jet.
    const r=R0*Math.sqrt(V0/(V0+OMEGA*OMEGA*R*f))
    const theta=(t-f)*91
    const ripple=(.038+.58*f)*Math.cos(theta)*Math.cos(theta*.32)
    for(let i=0;i<=around;i++) {
      const angle=TAU*i/around, k=j*(around+1)+i
      const a=r*(1+ripple+.051*Math.sin(3*angle-theta*.8))
      const x=Math.sin(angle), z=Math.cos(angle)
      position.setXYZ(k,a*x+.00076*Math.sin(theta)*f,c.y,a*z+c.z+.001*Math.cos(theta*.5)*f)
      normal.setXYZ(k,x,-.13*Math.sin(theta)+z*.014,z)
    }
  }
  position.needsUpdate=normal.needsUpdate=true
}

function spray(geometry,base,t) {
  const {position}=geometry.attributes
  const n=base.count/count
  for (let i=0;i<count;i++) {
    // Parabolic rebound, followed by the next impact.
    const u=(t*(9.53+i*.31)+i*.377)%1
    const angle=i*TAU*.381966
    const radial=u*(.012+.016*(i%7)/7)
    const x=Math.sin(angle)*radial, z=Math.cos(angle)*radial
    const y=(.033+.046*(i%6)/6)*u*(1-u)
    for(let j=i*n;j<(i+1)*n;j++) {
      position.setXYZ(j,x+base.getX(j),y+base.getY(j)*1.4,z+base.getZ(j))
    }
  }
  position.needsUpdate=true
}

/** The valve can close before the end of the stream reaches the basin. */
export function water(parent,tap,lever) {
  const spout=group(parent,[tap.x,SOURCE_Y,tap.z],null,'Recovery stream')
  const g=flowingGeometry()
  const material=new T.MeshStandardMaterial({
    name:'Aerated water',color:0xe5f4f1,roughness:.072,metalness:.28,
    transparent:true,opacity:.48,depthWrite:false
  })
  const jet=mesh(spout,material,g)
  const crown=group(spout,impact.toArray())
  const splash=makeDrops()
  const base=splash.getAttribute('position').clone()
  splash.attributes.position.setUsage(T.DynamicDrawUsage)
  mesh(crown,material,splash).frustumCulled=false
  const lip=patch(28,4,(u,v)=>{
    const angle=TAU*u
    const radius=R0*.55+.014*v
    const height=.0007+.005*(1-v)**4+.0014*Math.exp(-((v-.55)**2)*35)
    return [radius*Math.cos(angle),height,radius*Math.sin(angle)]
  },{round:true})
  mesh(crown,material,lip)
  spout.traverse(o=>{
    o.userData.dynamic=true
    o.castShadow=o.receiveShadow=false
  })
  spout.visible=false
  let running=false, opened=-Infinity, closed=-Infinity, previous
  return function refresh(t,on) {
    const dt=previous==null ? 0 : Math.max(0,t-previous)
    if(previous!=null && t<previous) running=false
    previous=t
    if(on!==running) {
      if(on) opened=t
      else closed=t
      running=on
    }
    lever.rotation.x+=((running ? .74 : 0)-lever.rotation.x)*(1-Math.exp(-dt*19))
    spout.visible=running || t-closed<FLIGHT+.08
    if(!spout.visible) return
    const start=running?0:t-closed
    const end=Math.min(FLIGHT,t-opened)
    jet.visible=start<end
    if(jet.visible) bend(g,t,start,end)
    crown.visible=end>=FLIGHT
    if(crown.visible) {
      spray(splash,base,t)
      crown.rotation.y=.135*Math.sin(29*t)
      crown.scale.y=running?1:Math.min(1,Math.max(0,1-(start-FLIGHT)/.08))
    }
  }
}
