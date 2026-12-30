// Validate the relief atlas against the actual cut parts in local metres.
import assert from 'node:assert/strict'
import * as T from 'three'
import {createSurfaces} from '../../src/surfaces/index.js'
import {finishes} from '../../src/home/shell.js'
import {createLibrary} from '../../src/library/index.js'
import {layout,surfaceSet} from '../../src/light/layout.js'

let signature
for(const compact of [false,true]){
  const maps=[]
  const loader={load(url){
    const texture=new T.Texture()
    if(url.startsWith('/library/rub'))maps.push({url,texture})
    return texture
  }}
  const surface=createSurfaces(loader,{compact}),m=finishes(surface)
  const seat=await createLibrary({loader,surface,compact},m)
  seat.updateMatrixWorld(true)
  const {records,hash}=layout(surfaceSet(seat),58)
  signature??=hash
  assert.equal(signature,hash)
  assert.equal(maps.length,1)
  const [{texture,url}]=maps
  assert.equal(url,compact?'/library/rub-small.webp':'/library/rub.webp')
  assert.equal(texture.format,T.RedFormat)
  assert.equal(texture.colorSpace,T.NoColorSpace)
  assert.equal(texture.flipY,false)
  const pulls=records.filter(r=>r.m.name==='Through pull')
  assert.equal(pulls.length,3)
  let minArea=Infinity,fronts=0
  const p=[0,1,2].map(()=>new T.Vector3()),uv=p.map(()=>new T.Vector2())
  for(const {m:drawer,g,mat} of pulls){
    assert.equal(mat.map,m.oak.map)
    assert.deepEqual(mat.userData.albedo,m.oak.userData.albedo)
    const {position,normal,uv:st}=g.attributes
    for(let j=0;j<g.index.count;j+=3){
      for(let k=0;k<3;k++){
        const i=g.index.getX(j+k)
        p[k].fromBufferAttribute(position,i)
        uv[k].fromBufferAttribute(st,i)
        if(normal.getZ(i)>.995){
          fronts++
          assert.ok(Math.abs(.32-uv[k].x-p[k].y)<1.e-6)
          assert.ok(Math.abs(uv[k].y-.43-(p[k].x+drawer.position.x))<1.e-6)
        }
      }
      const area=p[1].sub(p[0]).cross(p[2].sub(p[0])).length()
      if(area>1e-12)minArea=Math.min(minArea,Math.abs(uv[1].sub(uv[0]).cross(uv[2].sub(uv[0])))/area)
    }
    const ray=new T.Raycaster(new T.Vector3(drawer.position.x,.251,.84),new T.Vector3(0,0,-1))
    assert.equal(ray.intersectObject(drawer).length,0)
    ray.ray.origin.y+=.015
    const [hit]=ray.intersectObject(drawer)
    assert.ok(hit&&Math.abs(hit.point.z-.6615)<.00001)
  }
  assert.ok(minArea>.04&&fronts>0)
  // On the long straight edge the cut cover must meet the boxing thread
  // for thread. The local U coordinate on the latter is arc length.
  const {position:points,uv:arc}=records.find(r=>r.m.name==='Boxing').g.attributes
  let joined=0
  for(let i=0;i<points.count;i++){
    const x=points.getX(i)
    if(points.getZ(i)<.65||Math.abs(x+.172)>.97)continue
    assert.ok(Math.abs(x-(arc.getX(i)-1.21071087))<1.e-6)
    joined++
  }
  assert.ok(joined>900)
  const shaders=new Set([m.plaster,...records.map(r=>r.mat).filter(m=>m.customProgramCacheKey().includes('-lacquer-'))])
  assert.equal(shaders.size,4)
  for(const mat of shaders){
    const s={...T.ShaderLib.standard,uniforms:{}}
    mat.onBeforeCompile.call(mat.clone(),s)
    assert.equal(s.uniforms.uRub.value,texture)
    assert.equal(s.fragmentShader.match(/texture2D\(uRub/g)?.length,1)
  }
  console.log({compact,hash,fronts,joined,minArea,programs:shaders.size})
}
