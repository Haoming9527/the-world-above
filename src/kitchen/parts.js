import * as T from 'three'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

const tau = Math.PI * 2
export const V = (x, y, z) => new T.Vector3(x, y, z)
export const UP = V(0, 1, 0)
export const WHITE = 0xffffff

export function materials(surface, loader, folder) {
  const physical = (name, color, roughness, metalness = 0, extras = {}) =>
    new T.MeshStandardMaterial({ name, color, roughness, metalness, ...extras })
  const image = (tag, color, meter = 1) => {
    const map = loader.load(folder + tag + '.webp')
    map.name = 'galley-' + tag
    map.colorSpace = color ? T.SRGBColorSpace : T.NoColorSpace
    map.wrapS = map.wrapT = T.RepeatWrapping
    map.repeat.setScalar(1 / meter)
    map.anisotropy = color ? 8 : 4
    map.updateMatrix()
    return map
  }
  const pbr = (id, tone, meter) => {
    const mat = physical(id, WHITE, 1, 0, {
      map: image(id + '-c', true, meter),
      normalMap: image(id + '-n', false, meter),
      roughnessMap: image(id + '-r', false, meter)
    })
    mat.userData.albedo = new T.Color(tone).toArray()
    return mat
  }
  const marks = image('marks', true)
  const label = physical('Printed slip', WHITE, .64, 0, { map: marks, side: T.DoubleSide })
  label.userData.albedo = new T.Color(0xded0b0).toArray()
  const enamel = physical('Screen-printed glass', WHITE, .16, .14, { map: marks })
  enamel.userData.albedo = new T.Color(0x292d2f).toArray()
  const screen = physical('Instrument display', WHITE, .28, .1, {
    map: marks, emissiveMap: marks, emissive: WHITE, emissiveIntensity: .27
  })
  screen.userData.albedo = new T.Color(0x313932).toArray()
  const kiln = pbr('kiln',0xf9f8f6,.18432)
  kiln.name='Kiln glaze'
  kiln.vertexColors=true
  const leaf = pbr('herb', 0x7da153)
  leaf.side=T.DoubleSide
  leaf.vertexColors=true
  leaf.normalScale.setScalar(.44)
  return {
    oak: surface('oak', { color: 0xeee6dd }),
    ash: surface('ash'),
    dark: surface('oak', { color: 0x806d5b }),
    steel: surface('steel', { normalScale: new T.Vector2(.42,.42), roughness: .8 }),
    chrome: physical('Polished steel', 0xe3e1dd, .185, .98),
    graphite: physical('Powder coated metal', 0x302f2c, .34, .56),
    ceramic: kiln,
    matte: physical('Pigmented ceramic', WHITE, .71, 0, { vertexColors: true }),
    ivory: physical('Lacquer', 0xd6d3c7, .39),
    black: physical('Appliance glass', 0x202122, .145, .18),
    strip: physical('Cabinet diffuser', 0xf0e6db, .5, 0, { emissive: 0xffe3be, emissiveIntensity: 1.35 }),
    linen: surface('linen', { vertexColors: true, side: T.DoubleSide }),
    stone: pbr('aggregate', 0xccc6b8, .8192),
    glaze: pbr('glaze', 0xbac2ba),
    crust: pbr('crust', 0xad6f3e),
    crumb: pbr('crumb', 0xd7ab7f),
    leaf,
    label, screen, enamel
  }
}

export function place(parent, thing, p, rot, name) {
  if (p) thing.position.set(...p)
  if (rot) thing.rotation.set(...rot)
  if (name) thing.name = name
  parent.add(thing)
  return thing
}
export const group = (parent, p, rot, name) => place(parent, new T.Group(), p, rot, name)

export function mesh(parent, mat, geo, p, color = WHITE, rot, name) {
  if (mat.vertexColors && !geo.getAttribute('color')) {
    const c = new T.Color(color)
    const colors = new Float32Array(geo.getAttribute('position').count * 3)
    for (let i = 0; i < colors.length; i += 3) c.toArray(colors, i)
    geo.setAttribute('color', new T.BufferAttribute(colors, 3))
  }
  const item = new T.Mesh(geo, mat)
  item.castShadow = item.receiveShadow = true
  return place(parent, item, p, rot, name)
}

/** Make planar UVs in metres, following each face of the joinery. */
function metricBox(geo, axis, offset) {
  const { position, uv } = geo.attributes
  const sides = [['z','y'],['z','y'],['x','z'],['x','z'],['x','y'],['x','y']]
  const read = { x: i => position.getX(i), y: i => position.getY(i), z: i => position.getZ(i) }
  for (let j = 0; j < 6; j++) {
    const [p, q] = sides[j]
    const rotate = axis === p
    for (let i = position.count / 6 * j; i < position.count / 6 * (j + 1); i++) {
      const a = read[p](i) * (j === 0 || j === 5 ? -1 : 1)
      const b = read[q](i) * (j === 2 ? -1 : 1)
      uv.setXY(i, (rotate ? -b : a) + offset[0], (rotate ? a : b) + offset[1])
    }
  }
  geo.clearGroups()
  return geo
}

export function box(parent, mat, size, p, bevel = 0, axis = 'y', uv0, color, rot) {
  const geo = bevel ? new RoundedBoxGeometry(...size, 1, bevel) : new T.BoxGeometry(...size)
  const offset = uv0 || (axis === 'x' ? [-p[1], p[0]] : [p[0], p[1]])
  metricBox(geo, axis, offset)
  const [w,h,d] = size
  const large = w*h + h*d + w*d > .068
  if (large) {
    const n=geo.attributes.position.count
    const ids=new Uint8Array(n)
    for (let i=0; i<n; i++) ids[i]=Math.floor(6*i/n)
    geo.setAttribute('chartFace',new T.BufferAttribute(ids,1))
  }
  const indexed = bevel ? mergeVertices(geo,1e-6) : geo
  if (large) indexed.userData.lmBox = size
  return mesh(parent, mat, indexed, p, color, rot)
}

/** Parametric surface with UV seam at u=0 and u=1 and ccw tangents du x dv. */
export function patch(nx, ny, point, { reverse = false, round = false } = {}) {
  const p = [], uv = [], tris = []
  for (let j=0; j<=ny; j++) {
    for (let i=0; i<=nx; i++) {
      const u = i/nx, v = j/ny
      const [x,y,z,s=u,t=v] = point(u, v, i, j)
      p.push(x,y,z)
      uv.push(s,t)
      if (!i || !j) continue
      const a = j*(nx+1)+i, b=a-1, c=a-nx-1, d=c-1
      if (reverse) tris.push(d,b,c,c,b,a)
      else tris.push(d,c,b,c,a,b)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(p,3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv,2))
  geo.setIndex(tris)
  geo.computeVertexNormals()
  if (round) {
    const normals = geo.getAttribute('normal')
    for (let j=0; j<=ny; j++) {
      const a = j*(nx+1), b = a+nx
      const n = V().fromBufferAttribute(normals, a).add(V().fromBufferAttribute(normals,b)).normalize()
      normals.setXYZ(a,n.x,n.y,n.z)
      normals.setXYZ(b,n.x,n.y,n.z)
    }
  }
  return geo
}

export function lathe(parent, mat, profile, p, seg=28, color, rot) {
  const radius = Math.max(...profile.map(([r])=>r))
  const g = new T.LatheGeometry(profile.map(([r,y]) => new T.Vector2(r,y)), seg)
  const {uv, position} = g.attributes
  for (let i=0; i<uv.count; i++) uv.setXY(i, uv.getX(i)*tau*radius, position.getY(i))
  return mesh(parent, mat, g, p, color, rot)
}

export function cylinder(parent, mat, radius, height, p, seg=24, color, rot) {
  const geo = new T.CylinderGeometry(radius, radius, height, seg)
  const uv = geo.getAttribute('uv')
  for (let i=0; i<uv.count; i++) {
    const side = (i < 2*(seg+1))
    uv.setXY(i, uv.getX(i) * radius * (side ? tau : 2), uv.getY(i) * (side ? height : 2*radius))
  }
  return mesh(parent, mat, geo, p, color, rot)
}

export function rod(parent, mat, a, b, radius, seg=10, color) {
  const x = V(...a), y = V(...b), delta = y.clone().sub(x)
  const obj = cylinder(parent,mat,radius,delta.length(),x.lerp(y,.5).toArray(),seg,color)
  obj.quaternion.setFromUnitVectors(UP, delta.normalize())
  return obj
}

export function tube(parent, mat, points, r, along, around, color) {
  const curve = new T.CatmullRomCurve3(points.map(p=>V(...p)))
  const geo = new T.TubeGeometry(curve,along,r,around)
  const {uv} = geo.attributes
  const length = curve.getLength()
  for (let i=0; i<uv.count; i++) uv.setXY(i, uv.getX(i)*length, uv.getY(i)*r*tau)
  return mesh(parent,mat,geo,null,color)
}

export const printUV = (rect, u, v) => [(rect[0]+rect[2]*u)/2048, 1 - (rect[1]+rect[3]*(1-v))/1536]

export function decal(parent, mat, rect, w, h, pos, rot) {
  const g = patch(1, 1, (u,v) => [w*(u-.5), h*(v-.5), 0, ...printUV(rect,u,v)])
  const print = mesh(parent, mat, g, pos, WHITE, rot)
  print.castShadow = false
  return print
}

export function roundPath(shape, x, y, w, h, r) {
  shape.moveTo(x+r,y)
  shape.lineTo(x+w-r,y)
  shape.absarc(x+w-r,y+r,r,-Math.PI/2,0)
  shape.lineTo(x+w,y+h-r)
  shape.absarc(x+w-r,y+h-r,r,0,Math.PI/2)
  shape.lineTo(x+r,y+h)
  shape.absarc(x+r,y+h-r,r,Math.PI/2,Math.PI)
  shape.lineTo(x,y+r)
  shape.absarc(x+r,y+r,r,Math.PI,3*Math.PI/2)
  shape.closePath()
  return shape
}

/** Extrude from an X,Z plan. Input 2D path uses -Z as vertical. */
export function slab(parent, mat, shape, low, depth, bevel = .0015) {
  const geo = new T.ExtrudeGeometry(shape, {
    depth: depth - 2*bevel, bevelEnabled: !!bevel, bevelSize: bevel,
    bevelThickness: bevel, bevelSegments: 2, curveSegments: 4
  })
  geo.rotateX(-Math.PI / 2)
  geo.clearGroups()
  // Use a centered chart only on the two flat faces. Sink cutout, softened
  // arrises and cut edges use the actual geometry for visibility and bounce.
  geo.computeBoundingBox()
  const center=geo.boundingBox.getCenter(new T.Vector3())
  const dims=geo.boundingBox.getSize(new T.Vector3())
  if (dims.x*dims.z>.067) {
    geo.translate(-center.x,-center.y,-center.z)
    const norm=geo.getAttribute('normal')
    const ids=new Uint8Array(norm.count)
    for (let i=0;i<norm.count;i++) {
      const y=norm.getY(i)
      ids[i]=y>.998?2:y<-.998?3:0
    }
    geo.setAttribute('chartFace',new T.BufferAttribute(ids,1))
    geo.userData.lmBox=dims.toArray()
    return mesh(parent,mat,geo,[center.x,low+bevel+center.y,center.z])
  }
  return mesh(parent,mat,geo,[0, low+bevel, 0])
}
