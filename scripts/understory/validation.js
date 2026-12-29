import * as T from 'three'
import {C,L,toSHZ} from '../../src/base/space.js'
import {streetAt} from '../../src/ways/survey.js'
import {makeSurface,rectangle,clearance,reservedSites} from '../../src/understory/habitat.js'

const check=(condition,message)=>{if(!condition)throw Error(message)}
function changed(a,b,threshold=8){
  let count=0
  for(let k=0;k<a.length;k+=4){
    if(Math.abs(a[k]-b[k])+Math.abs(a[k+1]-b[k+1])+Math.abs(a[k+2]-b[k+2])>threshold)count++
  }
  return count
}

function readDisplay(app){
  const gl=app.renderer.getContext()
  const data=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4)
  gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,data)
  return data
}

// Isolate the actual running shader without altering its comparison
// texture, directional light, orientation or wind field.
function optics(app,herbs){
  const {renderer,camera,rig}=app
  const target=new T.WebGLRenderTarget(640,360,{samples:app.view.target.samples})
  const original=renderer.getRenderTarget()
  const clear=renderer.getClearColor(new T.Color()),alpha=renderer.getClearAlpha()
  const shadows=renderer.shadowMap.autoUpdate
  const scene=new T.Scene(),time=rig.uniforms.uTime,flux=rig.uniforms.uFlux
  const t=time.value,c=flux.value.clone()
  renderer.setClearColor(0,0)
  renderer.shadowMap.autoUpdate=false
  function plate(){
    renderer.setRenderTarget(target)
    renderer.render(scene,camera)
    renderer.setRenderTarget(original)
    const out=new Uint8Array(640*360*4)
    renderer.readRenderTargetPixels(target,0,0,640,360,out)
    return out
  }
  let initial,later,dim
  try{
    scene.add(herbs.group)
    initial=plate()
    time.value=t+.517
    later=plate()
    time.value=t
    flux.value.multiplyScalar(.105)
    dim=plate()
  }finally{
    time.value=t
    flux.value.copy(c)
    app.scene.add(herbs.group)
    renderer.setClearColor(clear,alpha)
    renderer.shadowMap.autoUpdate=shadows
    renderer.setRenderTarget(original)
    target.dispose()
  }
  let occupied=0
  for(let i=3;i<initial.length;i+=4)if(initial[i]>9)occupied++
  const wind=changed(initial,later),daylight=changed(initial,dim)
  check(wind>149&&occupied>740,'Missing blades or wind')
  check(daylight>399,'Missing incident light response')
  return {occupied,wind,daylight}
}

export async function validate({app,herbs,options,locations,setCamera,draw}){
  const {camera,land,user,world,time,ward}=app
  const masks=[...reservedSites,...options.exclude].map(rectangle)
  const surface=makeSurface(land.survey)
  const p=new T.Vector3(),xyh=new T.Vector3(),surveyed=new Float32Array(3)
  const measured={sampled:0,flowers:0,wet:0,maxRootError:0,heights:{},contacts:0,
    active:[0,0],above:[0,0],maxAir:[0,0],air:{},peak:{}}
  function audit(){
    // Compare roots with the actual adaptive tessellation selected this
    // frame, independently of the fine surface used to plant them.
    land.ground.updateLOD(camera.position,true)
    herbs.update(camera)
    const active=new Map()
    for(const {g,tile} of land.ground.parts)for(let k=0;k<g.instanceCount;k++){
      const x=tile.getX(k),y=tile.getY(k),resolution=1/tile.getZ(k)
      if(!active.has(resolution))active.set(resolution,new Set())
      active.get(resolution).add(x*resolution*65536+y*resolution)
    }
    const resolve=(s,z)=>{
      for(const [r,tiles] of active){
        const i=Math.floor((s/C+.5)*r),j=Math.floor((z/L+.5)*r)
        if(tiles.has(i*65536+j))return 16*r
      }
      throw Error('No matching terrain facet')
    }
    for(const mesh of herbs.group.children){
      if(!mesh.visible||!herbs.group.visible)continue
      const g=mesh.geometry,{root,habit,site}=g.attributes
      const record=measured.heights[g.name]??=[Infinity,-Infinity]
      for(let k=0;k<g.instanceCount;k++){
        const coord=toSHZ(p.fromBufferAttribute(root,k),xyh)
        const {x:s,y:h,z}=coord
        const width=root.getW(k),height=habit.getX(k)
        record[0]=Math.min(record[0],height);record[1]=Math.max(record[1],height)
        check(Number.isFinite(s+z+h+site.getX(k)+site.getY(k))&&width>0&&height>0,'Invalid stem')
        for(const box of masks)check(clearance(box,s,z)>=-.002,'Plant encroached on a reservation')
        const floor=ward?.access?.floor(s,z,h+.59,true)
        check(!floor||floor.h<h-.12,'Root inside public paving')
        if(land.survey.fieldTracks)check(land.survey.fieldTracks(s,z)<.56,'Root on a field track')
        if(app.ways)check(streetAt(app.ways.roads.map,s,z,.015)<0,'Root on a street')
        if(land.city.parcel)check(land.city.parcel.clearance(s,z)>=-.001,'Root on a house apron')
        surface(s,z,surveyed,resolve(s,z))
        const error=Math.abs(h-surveyed[0]+.0055)
        measured.maxRootError=Math.max(measured.maxRootError,error)
        if(error<.001)measured.contacts++
        measured.sampled++
        const d=p.distanceTo(camera.position)
        const reach=mesh.material.uniforms.reach.value
        if(d<reach){
          const level=+(d>=6.)
          const resolution=resolve(s,z)
          measured.active[level]++
          const gap=h-surveyed[0]
          if(gap>0){
            measured.above[level]++
            const key=g.name+':'+resolution
            measured.air[key]=(measured.air[key]||0)+1
            if(gap>(measured.peak[key]?.gap||0))measured.peak[key]={gap,s,z,h,d,dx:site.getX(k),dz:site.getY(k)}
          }
          measured.maxAir[level]=Math.max(measured.maxAir[level],gap)
        }
        if(g.name==='annuals'&&habit.getW(k)<4)measured.flowers++
        if(g.name==='blades'&&habit.getW(k)>=12)measured.wet++
      }
    }
  }
  for(const key of ['east','path','wet','meadow','flight','quay','dusk','tracks']){
    setCamera(locations[key]);herbs.update(camera);audit()
  }
  check(measured.wet>12,'Missing wetland habitat')
  check(measured.flowers>60,'Missing annuals')
  check(measured.contacts/measured.sampled>.999,'Terrain mismatch at roots '+JSON.stringify(measured))
  setCamera(locations.path);draw();draw()
  const opticsTest=optics(app,herbs)
  setCamera(locations.lawn);draw();draw()
  const before=readDisplay(app)
  const shading=herbs.group.children.map(m=>m.castShadow)
  for(const mesh of herbs.group.children)mesh.castShadow=false
  app.draw()
  const unshadowed=readDisplay(app)
  const shadowPixels=changed(before,unshadowed,14)
  check(shadowPixels>256,'Missing local shadow pass')
  for(let i=0;i<shading.length;i++)herbs.group.children[i].castShadow=shading[i]
  herbs.group.visible=false
  app.draw()
  const impact=changed(unshadowed,readDisplay(app),20)
  check(impact>500,'Geometry did not reach the viewer')
  herbs.group.visible=true

  // Use the player and the collision world. The visitor steps off the
  // plaza, walks, runs, climbs above the vegetation and lands again.
  // A nursery fence or a new young tree can occupy the old test line.
  // Select the first level grass route clear for at least eight metres.
  let route=null
  const freeLine=(s,z)=>{
    for(let i=0;i<=32;i++){
      if(!herbs.allows(s+i*.25,z,.364,1.81)||Math.abs(world.surface(s+i*.25,z,.4))>.011)return false
    }
    return true
  }
  for(const [s,z] of [[7.65,-77],[71,-86],[82,-98],[-62,-69],[118,-74],[82,44]]){
    if(freeLine(s,z)){route=[s,z];break}
  }
  check(!!route,'Supply a new level test line')
  const [sx,zx]=route
  user.pose([sx,world.surface(sx,zx,.4),zx],-Math.PI*.5,-.36)
  const start=user.world.clone()
  let frames=0
  time.snap=false
  function step(input){
    user.tick(.04,input,world)
    herbs.update(camera)
    if(++frames%12===0)app.draw(0)
    time.elapsed+=.04
  }
  for(let n=0;n<44;n++)step({x:0,z:-1,run:false})
  const walk=start.distanceTo(user.world)
  const runStart=user.world.clone()
  for(let n=0;n<26;n++)step({x:0,z:-1,run:true})
  const run=runStart.distanceTo(user.world)
  check(walk>.8&&run>1.7,'Could not cross the lawn')
  check(user.fly(true,world),'Could not enter flight')
  user.pitch=-1.08
  for(let n=0;n<37;n++)step({x:0,z:0,vertical:1,run:n>29})
  const top=toSHZ(user.world).y
  const hidden=!herbs.group.visible
  check(hidden&&top>34,'Flight culling failed')
  check(user.fly(false,world),'Could not land')
  draw()
  const landing=toSHZ(user.world).y
  check(herbs.group.visible&&Math.abs(landing-1.62)<.21,'Ground cover did not return')
  const original=options.quality
  for(const tier of [0,1,2,3,original]){
    herbs.setQuality(tier)
    herbs.update(camera)
    check(herbs.stats.triangles>0,'Empty quality '+tier)
  }
  const visit=[16,-79,1.62,20,-86,.15,10.34]
  setCamera(visit)
  const newlyReserved={s:16,z:-79,width:4.26,depth:8,angle:.563}
  masks.push(rectangle(newlyReserved))
  check(!herbs.allows(-111,-75)&&!herbs.allows(0,-97),'Reservation ignored')
  check(!herbs.allows(-91,-67)&&!herbs.allows(75,-229),'Civic mask ignored')
  check(!herbs.allows(0,0)&&!herbs.allows(1,1,-1),'Invalid planting accepted')
  herbs.exclude(newlyReserved)
  check(!herbs.allows(16,-79),'Dynamic reservation ignored')
  herbs.lawn([16,-119,90,-80])
  herbs.update(camera)
  audit()
  let candidate
  for(let s=19;s<81&&!candidate;s+=4)for(let z=-81;z< -67;z+=4){
    if(herbs.allows(s,z,1.65)){candidate={s,z,r:1.74};break}
  }
  function heightAverage(){
    const g=herbs.group.children[0].geometry
    const {root,habit}=g.attributes
    let sum=0,count=0
    for(let i=0;i<g.instanceCount;i++){
      const {x,z}=toSHZ(p.fromBufferAttribute(root,i),xyh)
      if(Math.hypot(x-candidate.s,z-candidate.z)<1.41){
        count++;sum+=habit.getX(i)
      }
    }
    return sum/count
  }
  check(!!candidate,'No plantable lawn')
  const {s,z}=candidate
  setCamera([s,z+1.4,1.62,s,z,.08,15])
  herbs.update(camera)
  const cut=heightAverage()
  herbs.verge(candidate)
  herbs.update(camera)
  const tall=heightAverage()
  audit()
  check(tall>=cut*.996&&tall>.138,'No-mow area did not grow')
  const glError=app.renderer.getContext().getError()
  check(!glError,'GL error '+glError)
  return {measured,route,cut,tall,opticsTest,shadowPixels,impact,walk,run,top,landing,frames,glError}
}
