// Positions in the same metres and co-rotating frame as the camera.
export const RIM = 2560
export const SOUND_SPEED = Math.sqrt(1.4 * 287.05 * 295.15)
export const clamp = (x, min = 0, max = 1) => Math.max(min, Math.min(max, x))
export function ramp(lo, hi, x) {
  const a = clamp((x - lo) / (hi - lo))
  return a * a * (3 - 2 * a)
}

// The finite near field is a softened inverse-distance pressure law.
export const pressure = (distance, radius) => radius / Math.hypot(radius, distance)
export const doppler = (away,toward=0) =>
  (SOUND_SPEED + clamp(toward,-55,55)) / (SOUND_SPEED + clamp(away,-55,55))

const FORWARD = { x: 0, y: 0, z: -1 }
const UP = { x: 0, y: 1, z: 0 }
const HOME = { x: 0, y: 55.6, z: 1.2 }
export const WINDOW = { x: 0, y: 55.45, z: -3.8 }
export const SINK = { x: 3.864, y: 55.18, z: 1.79 }
export const RECEIVER = { x: -1.41963, y: 54.65381, z: 2.40147 }
const HALL_DOOR = { x:.23, y:55.2, z:4.282 }
const BATH_DOOR = { x:-1.063, y:55.2, z:3.5 }

export function frame({ position = HOME, forward = FORWARD, up = UP, aboard,
                        zone = aboard ? 'street' : 'home', place, title,
                        hour = 6.3, slide = 0, altitudeAboveGround, radio = false } = {}) {
  const { x, y, z } = forward
  const a = y * up.z - z * up.y
  const b = z * up.x - x * up.z
  const c = x * up.y - y * up.x
  const n = Math.hypot(a,b,c) || 1
  const height = Math.max(0, RIM - Math.hypot(position.x, RIM - position.y))
  const clearance = Number.isFinite(altitudeAboveGround)
    ? Math.max(0, altitudeAboveGround) : height
  const ground = pressure(clearance, 120) * (1 - ramp(300, 1050, clearance))
  const day = ramp(5.1, 6.36, Math.min(hour, 24-hour))
  const sunup = ramp(4.65, 5.88, hour) * (1 - ramp(6.73, 10.9, hour))
  const sunset = ramp(15, 17.93, hour) * (1 - ramp(18.65, 20.81, hour))
  const chorus = .23 * day + .77 * sunup + .31 * sunset
  // Snapshot mutable timetable values. A vehicle can never attenuate the
  // studio if a rider frame overlaps a return home.
  const passenger = aboard && (aboard.kind==='rail' || aboard.kind==='boat') &&
    zone!=='home' && zone!=='balcony' && zone!=='hall' && zone!=='elevator'
  const ride = passenger ? {
    kind:aboard.kind, speed:clamp(Math.abs(aboard.speed || 0),0,55),
    gate:clamp(aboard.gate || 0), tunnel:clamp(aboard.tunnel || 0),
    trainId:aboard.trainId, station:aboard.station
  } : null
  // The awning is open to Market Avenue. It screens the high trees and
  // sky while leaving the sources at the counter and tables unobstructed.
  const awning = zone==='street' && !ride && position.y<4.2 && position.y>0
    ? ramp(-8.32,-12.5,position.x)*(1-ramp(-14,-19.4,position.x))*
      (1-ramp(5.63,6.12,Math.abs(position.z+22))) : 0
  return { position, forward, right: { x: a/n, y: b/n, z: c/n }, height, ground, clearance,
    day, chorus, sunset, zone, slide: clamp(slide), radio, place:place || title || '', ride, awning }
}

// The small Aster receiver radiates up at 0.308 rad and turns 0.213 rad
// toward the bed. Cloth and cabinet coloration are in the mono master.
// Around a corner the opening becomes the apparent direction of arrival.
export function radioPath(view, front = 0, bath = 1) {
  const { zone, position:p, slide } = view
  const path = relative(view, RECEIVER)
  const axis = clamp((-.201*(p.x-RECEIVER.x) + .303*(p.y-RECEIVER.y) -
    .932*(p.z-RECEIVER.z)) / Math.max(.01,path.distance), -1, 1)
  let level = .475 * (.88 + .12*axis)
  let cutoff = 5340 + 2210*axis
  let via, turn = 0
  if (zone === 'home') {
    // A plaster partition between the bedside and the washroom extends
    // to the pocket door. Only muffled leakage remains behind a closed leaf.
    const behind = ramp(2.66,2.94,p.z) * (1-ramp(-1.19,-.87,p.x))
    if (behind) {
      const opening = Math.sqrt(clamp(bath))
      turn = behind
      via = BATH_DOOR
      level *= 1 - behind * (.944 - .295*opening)
      cutoff += behind*(980 + 2260*opening - cutoff)
    }
  } else if (zone === 'hall') {
    const opening = Math.sqrt(clamp(front))
    turn = 1
    via = HALL_DOOR
    level *= .039 + .367*opening
    cutoff = 710 + 2830*opening
  } else if (zone === 'balcony') {
    // Preserve the direct path through an open sliding panel at the sill.
    const arrival = ramp(.06,2.1,Math.hypot(Math.max(0,Math.abs(p.x)-1.15),p.z-WINDOW.z))
    const opening = Math.sqrt(slide)
    turn = arrival
    via = WINDOW
    level *= .041 + (.959-.44*arrival)*opening
    cutoff = 1080 + (cutoff-1080)*opening*(1-.46*arrival)
  } else level = 0
  if (turn) {
    const indirect = relative(view,via)
    const travel = Math.hypot(via.x-RECEIVER.x,via.y-RECEIVER.y,via.z-RECEIVER.z)
    path.distance += turn*(indirect.distance+travel-path.distance)
    for (const key of ['side','front','vertical']) path[key] += turn*(indirect[key]-path[key])
  }
  return { gain:level*pressure(path.distance,.85), cutoff, path }
}

export function relative(view, point) {
  if (!point) return { distance: 0, side: 0, front: 1, vertical: 0 }
  const { position:p, forward:f, right:r } = view
  const x = (point.x ?? point[0]) - p.x
  const y = (point.y ?? point[1]) - p.y
  const z = (point.z ?? point[2]) - p.z
  const distance = Math.hypot(x,y,z)
  const d = Math.max(.1, distance)
  return {
    distance,
    side: clamp((x*r.x + y*r.y + z*r.z) / d, -1, 1),
    front: clamp((x*f.x + y*f.y + z*f.z) / d, -1, 1),
    vertical: clamp((x*(r.y*f.z-r.z*f.y) + y*(r.z*f.x-r.x*f.z) +
                    z*(r.x*f.y-r.y*f.x)) / d, -1, 1)
  }
}

// Translate a perch along the local rim and toward the axis. This keeps
// sound sources out of the ground when the visitor lands on the far wall.
export function perchAt(view, arc, up, z) {
  const p = view.position
  const r = Math.max(1, RIM - view.height)
  const theta = Math.atan2(p.x, RIM-p.y) + arc/r
  return { x:(r-up)*Math.sin(theta), y:RIM-(r-up)*Math.cos(theta), z:p.z+z }
}

// Glass attenuates treble even more than the low, diffuse city sound.
// A wider aperture contributes more acoustic power. Standing in the opening
// should already sound like being on the balcony, with no step at the sill.
export function transmission(view) {
  const { zone, slide, position } = view
  if (zone === 'home') {
    const window = relative(view, WINDOW)
    const near = 1 - ramp(.05, 4.05, Math.hypot(
      Math.max(0, Math.abs(position.x)-.94), position.z-WINDOW.z))
    const gap = Math.sqrt(slide)
    return {
      gain: .047 + gap * (.278 + .675*near),
      cutoff: 1320 + gap * (8450 + 6030*near),
      pan: window.side * (.52 - .18*gap) * (1-near),
      room: .19 - .05 * gap - .055 * near
    }
  }
  if (zone === 'hall') return { gain: .024, cutoff: 770, pan: 0, room: .33 }
  if (zone === 'elevator') return { gain: .008, cutoff: 450, pan: 0, room: .122 }
  if (view.ride) {
    const {kind,gate,tunnel} = view.ride
    const opening = Math.sqrt(gate)
    if (kind==='rail') return {
      gain:(.089+.643*opening)*(1-.84*tunnel), cutoff:1090+9050*opening,
      pan:0, room:.238-.08*opening+.072*tunnel
    }
    return {gain:.192+.593*opening,cutoff:2530+7710*opening,pan:0,room:.169-.045*opening}
  }
  if (/archive|reading room/i.test(view.place)) {
    const inside = ramp(12,16.35,position.x)
    return {gain:1-.859*inside,cutoff:15100-12950*inside,pan:0,room:.055+.184*inside}
  }
  if (view.awning) return {gain:1,cutoff:15200,pan:0,room:.037+.092*view.awning}
  return { gain: 1, cutoff: 15800, pan: 0, room: zone === 'balcony' ? .074 : .037 }
}

// Walk is fed only the observed travel after collision resolution. A turn,
// pushing a wall, teleporting and tab restoration cannot trigger extra steps.
export function strideLength(speed) {
  return .72 + .41 * ramp(1.7, 4.1, speed)
}
export function strideAdvance(phase, travel = 0, speed = 0) {
  if (!(travel > 0 && travel < 1.5 && speed > .03)) return { phase, hit: false }
  const next = phase + travel / strideLength(speed)
  return { phase: next % 1, hit: next >= 1 }
}

// A local approximation of a short quay. The caller may instead supply a
// world-space nearest point from the river polygon under the current observer.
export function nearWater(view, shore) {
  if (shore) return relative(view, shore)
  const { x } = view.position
  return relative(view, { x: clamp(x,-215,108), y: -2.5, z: -132 })
}

// River stations contain [arc, axial coordinate, half width]. Index each
// segment by axial band once, padding for the furthest audible listener.
// Return the nearest wet point, including the water under a ferry or bridge.
export function indexRiver(rows) {
  const bands = new Map(), waterRadius = RIM+2.5
  for (let i=1;i<rows.length;i++) {
    const [x,z,w] = rows[i-1], [x1,z1,w1] = rows[i]
    const dx=x1-x, dz=z1-z, n=dx*dx+dz*dz
    if (!(n>0)) continue
    const reach=Math.max(w,w1)+180
    const first=Math.floor((Math.min(z,z1)-reach)/128)
    const last=Math.floor((Math.max(z,z1)+reach)/128)
    const segment={x,z,w,dx,dz,dw:w1-w,inv:1/n}
    for (let k=first;k<=last;k++) {
      if (!bands.has(k)) bands.set(k,[])
      bands.get(k).push(segment)
    }
  }
  return view => {
    const p=view.position, row=bands.get(Math.floor(p.z/128))
    if (!row || view.height>179) return {distance:1e3,side:0}
    const s=RIM*Math.atan2(p.x,RIM-p.y)
    let d=180, x=0,z=0
    for (const seg of row) {
      const a=s-seg.x, b=p.z-seg.z
      const t=clamp((seg.dx*a+seg.dz*b)*seg.inv)
      const u=a-t*seg.dx, v=b-t*seg.dz
      const distance=Math.sqrt(u*u+v*v)
      const gap=Math.max(0,distance-seg.w-t*seg.dw)
      if (gap>=d) continue
      const scale=gap/Math.max(.001,distance)
      d=gap
      x=(s-u*scale)/RIM
      z=p.z-v*scale
      if (!gap) break
    }
    if (d>=180) return {distance:1e3,side:0}
    return relative(view,{x:waterRadius*Math.sin(x),y:RIM-waterRadius*Math.cos(x),z})
  }
}
