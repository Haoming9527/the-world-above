// Distances are in the survey's rim, elevation and axial coordinates.
// Keep these helpers independent of the scene graph and typed asset loaders.
import { RIM, clamp, ramp, relative } from './acoustics.js'

export function at(s,h,z) {
  return {x:(RIM-h)*Math.sin(s/RIM), y:RIM-(RIM-h)*Math.cos(s/RIM), z}
}

export const INTAKE = {s:-119,z:-95,x:14.24,d:12.58,h:7.36,across:3.96,along:2.79,lintel:3.18}
export const SWIFT = {s:-38.5,z:-91.5,x:15.33,d:9.51,h:11.86,across:1.78,along:2.147,lintel:3.284}
export const station = (house,x,y,z) => ({x,y,z,point:at(house.s+x,.119+y,house.z+z)})
export const SPINDLE = 82.667

const edge = (x,size,blur) => 1-ramp(size,size+blur,Math.abs(x))

// Each changing stall has its own door on the pool side. The pocket leaf
// slides towards decreasing s. The exposed strip starts at the right jamb.
const openStalls=[-10.71,-7.566,-4.422,4.422,7.566,10.71]
  .map(x=>({x,z:19.381,position:.946}))
function changingRoom(view,mask,doors=openStalls) {
  const s=view.arc-143,z=view.position.z-4,h=view.alt-.292
  if (z<19 || z>23.4 || h<-.1 || h>3.17) return
  for(const door of doors) {
    const x=s-door.x
    if (Math.abs(x)>1.576) continue
    const depth=z-door.z-.071
    const inside=ramp(-.19,.37,depth)*edge(depth,3.424,.281)*
      edge(h-1.49,1.393,.234)*edge(x,1.416,.16)
    if (!inside) continue
    const travel=clamp(door.position,0,.946)
    const opening=Math.sqrt(travel/.946)
    const clearance=Math.max(0,x-.632,.632-travel-x,h-2.19)
    const near=1-ramp(.157,2.49,Math.hypot(depth,clearance))
    // The upper slats leave a little sound even with the door closed.
    const cover=inside*(1-opening*(.37+.63*near))
    const mouth=at(143+door.x+.632-travel*.5,1.613,4+door.z+.071)
    view.cabin=inside
    view.mouth=relative(view,mouth)
    mask.gain*=1-.891*cover
    mask.cutoff*=1-.883*cover
    mask.pan=inside*(.28+.38*opening)*view.mouth.side
    mask.room+=inside*.171
    return
  }
}

// Height-dependent attenuation in the open parts of the neighborhood.
// Preload the district clips on approach. Returning to the apartment,
// including a free-flight jump to the far side, clears the whole profile.
export function site(view,mask,state={}) {
  if (!['street','away'].includes(view.zone) || view.ride) return
  const p=view.position
  const s=RIM*Math.atan2(p.x,RIM-p.y)
  const h=RIM-Math.hypot(p.x,RIM-p.y)
  const z=p.z
  const roof=Math.abs(p.x)<37 && Math.abs(z-1)<15 && h>60.1 && h<96
  view.platform=/\bplatform\s+\d/i.test(view.place)
  view.forecourt=!view.platform && /\bstation$/i.test(view.place)
  view.lido=state.lido!==undefined && h<40 && Math.abs(s-143)<41 && Math.abs(z-4)<41
  view.nearDistrict=roof || view.lido || h<45 && (
    z< -32 && z> -204 && s> -215 && s<150 ||
    z< -168 && z> -391 && Math.abs(s-SPINDLE)<54 ||
    Math.abs(s-356)<52 && Math.abs(z+350)<52 ||
    z>34 && z<192 && s> -225 && s< -25)
  if (!view.nearDistrict) return
  view.arc=s
  view.alt=h
  view.roof=roof ? edge(p.x,30.93,5)*edge(z-1.012,7.26,6)*ramp(63.76,64.79,h)*edge(h-66,6,18) : 0
  if (view.lido) changingRoom(view,mask,state.cabins)
  if (roof || view.lido) return
  view.pines=edge(s+123,51,23)*edge(z-113.5,27,19)*edge(h,13,14)
  view.orchard=edge(s-35.32,23.59,4.82)*edge(z+89.84,22.81,4.94)*edge(h,6,10)
  view.bridge=edge(s-SPINDLE,3.02,9)*edge(z+232,93,9)*edge(h-7,7,10)
  view.pier=edge(s-11.36,15.86,8.1)*edge(z+138.42,2.61,6.53)*edge(h,3,6)

  // The Moon Room is a three-sided shed. It screens the river at its
  // back and admits the trees from the open side and the round roof light.
  if (view.orchard) {
    const moon=edge(s-52.64,4.36,.83)*edge(z+107.8,2.92,.89)*edge(h-1.78,1.36,.529)
    if (moon) {
      const round=Math.hypot(s-49.9,z+107.56)
      const above=1-ramp(.89,1.512,round)
      const west=Math.hypot(s-48.011,z+107.8,h-1.39)
      const back=Math.hypot(s-49.9,z+111.136,h-1.563)
      const window=1-ramp(.671,2.081,Math.min(west,back))
      const cover=moon*(1-.663*above)*(1-.58*window)*(1-.786*ramp(-107.8,-104.27,z))
      view.moon=moon
      view.hall=.618*moon
      mask.gain*=1-.437*cover
      mask.cutoff*=1-.419*cover
      mask.room+=.164*moon
    }
  }

  // A line through the middle of a doorway has a gradual transition.
  // The space just inside a solid side wall is already well sheltered.
  for (const b of [INTAKE,SWIFT]) {
    const x=Math.abs(s-b.s), d=Math.abs(z-b.z)
    const bound=Math.max(x-b.x,d-b.d,h-b.h,-h)
    if (bound>.54) continue
    const opening=Math.min(Math.hypot(d-b.d,Math.max(0,x-b.across)),
      Math.hypot(x-b.x,Math.max(0,d-b.along)))
    const inside=1-ramp(-.36,.54,bound)
    const cover=inside*ramp(-.64,4.31,Math.hypot(opening,Math.max(0,h-b.lintel)))
    view.hall=inside
    view.cover=cover
    mask.gain*=1-(b===INTAKE?.716:.594)*cover
    mask.cutoff*=1-.792*cover
    mask.room+=.187*inside
    break
  }
}

// For a source behind a wall, find the plane through which its direct ray
// exits. If the ray misses the portal, shift the apparent arrival to the
// closest opening edge. Use the broken path length for pressure falloff.
export function through(view,house,source) {
  const path=relative(view,source.point)
  const p=view.position
  const x=(view.arc??RIM*Math.atan2(p.x,RIM-p.y))-house.s,z=p.z-house.z
  const y=(view.alt??RIM-Math.hypot(p.x,RIM-p.y))-.119
  const {x:w,d,h,across,along,lintel}=house
  const bound=Math.max(Math.abs(x)-w,Math.abs(z)-d,y-h,-y)
  path.gain=1
  if (bound<=0) return path
  const tx=Math.abs(x)>w ? (Math.sign(x)*w-source.x)/(x-source.x) : Infinity
  const tz=Math.abs(z)>d ? (Math.sign(z)*d-source.z)/(z-source.z) : Infinity
  const t=Math.min(tx,tz)
  if (!Number.isFinite(t)) {
    path.gain=1-.986*ramp(0,.77,bound)
    return path
  }
  const px=source.x+(x-source.x)*t
  const pz=source.z+(z-source.z)*t
  const py=source.y+(y-source.y)*t
  const ax=tx<tz?px:clamp(px,-across,across)
  const az=tx<tz?clamp(pz,-along,along):pz
  const ay=clamp(py,.2,lintel)
  const miss=Math.hypot(ax-px,az-pz,ay-py)
  const turn=ramp(0,.456,bound)*ramp(0,1.121,miss)
  if (!turn) return path
  const arrival=relative(view,at(house.s+ax,.119+ay,house.z+az))
  const length=Math.hypot(ax-source.x,ay-source.y,az-source.z)
  path.distance+=turn*(arrival.distance+length-path.distance)
  path.gain-=turn*(.714+.211*ramp(1.1,7.06,miss))
  for (const key of ['side','front','vertical']) path[key]+=turn*(arrival[key]-path[key])
  return path
}

// The hall sources at fixed coordinates and the moving one-shots share
// the same propagation model. Resolve each emitter's *current* position.
export function viaHall(house) {
  return (view,point) => {
    const x=RIM*Math.atan2(point.x,RIM-point.y)-house.s
    const y=RIM-Math.hypot(point.x,RIM-point.y)-.119
    return through(view,house,{point,x,y,z:point.z-house.z})
  }
}

const axis=52.64/RIM
const cos=Math.cos(axis),sin=Math.sin(axis),tan=Math.tan(.041)
function moonLocal(p) {
  return {x:p.x*cos+(p.y-RIM)*sin, y:RIM-.114+(p.y-RIM)*cos-p.x*sin, z:p.z+107.8}
}

// Test the direct ray from the Moon Room against its three partial walls
// and sloping roof. The timber blades admit more than the low brick dado.
// Broad penumbras approximate leakage and diffraction at each reveal.
export function viaMoon(view,source) {
  const path=relative(view,source)
  path.gain=1
  const a=moonLocal(source),b=moonLocal(view.position)
  const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z
  const disc=(r,R)=>ramp(R-.21,R+.26,r)
  const edge=d=>1-ramp(-.113,.168,d)
  let loss=0
  if (Math.abs(b.x)>4.629) {
    const at=(Math.sign(b.x)*4.629-a.x)/dx
    const y=a.y+at*dy,z=a.z+at*dz
    const mask=edge(Math.abs(z)-3.336)*ramp(4.629,4.936,Math.abs(b.x))
    const wall=b.x<0 ? .809*disc(Math.hypot(z,y-1.276),1.089)*edge(y-2.585)
      : (.311+.498*edge(y-.784))*edge(y-2.71+.044*z)
    loss=Math.max(loss,mask*wall)
  }
  if (b.z< -3.336) {
    const at=(-3.336-a.z)/dz
    const x=a.x+at*dx,y=a.y+at*dy
    const mask=edge(Math.abs(x)-4.629)*ramp(3.336,3.643,-b.z)*edge(y-2.731)
    const shutters=.342+.478*edge(y-1.053)
    const wall=.844*disc(Math.hypot(x+2.7395,y-1.449),1.072)
    loss=Math.max(loss,mask*(wall+ramp(-.97,-.732,x)*(shutters-wall)))
  }
  if (b.y+b.z*tan>3.341) {
    const at=(3.341-a.y-a.z*tan)/(dy+dz*tan)
    const x=a.x+at*dx,z=a.z+at*dz
    const mask=edge(Math.abs(x)-5.5)*edge(Math.abs(z)-4.4)*ramp(3.341,3.664,b.y+b.z*tan)
    loss=Math.max(loss,.897*mask*disc(Math.hypot(x+2.7395,z-.244),1.289))
  }
  path.gain-=loss
  return path
}

// Surveyed warm-pool bed. Derive wet depth at the step rather than
// from eye height, which varies with bob, inspection and slope.
export function waterDepth(p) {
  const s=RIM*Math.atan2(p.x,RIM-p.y)
  const radius=Math.hypot((s-143)/10.8,(p.z-4)/14.4)
  const floor=.075+.217*clamp((radius-.674)/.326)
  return Math.max(0,.259-floor)
}

export function surfaceAt(state,surface) {
  const p=state.position
  if (!p) return surface
  if (state.place==='Spindle Bridge') {
    const t=-p.z
    return Math.min(Math.abs(t-178),Math.abs(t-286))<.219 ? 'metal' : 'deck'
  }
  if (state.place==='Old Seed Garden' && surface==='concrete') {
    // Packed fines stop at the brick course and the stone edging.
    const s=RIM*Math.atan2(p.x,RIM-p.y)
    const along=Math.abs(s-30.414)<1.799 && p.z> -118 && p.z< -58.275 &&
      Math.min(Math.abs(p.z+114.372),Math.abs(p.z+65.313))>.186
    const across=Math.abs(p.z+91.5)<1.799 && s>7.064 && s<63.703 &&
      Math.min(Math.abs(s-9.747),Math.abs(s-60.896))>.186
    if (along || across) return 'gravel'
  }
  return surface
}
