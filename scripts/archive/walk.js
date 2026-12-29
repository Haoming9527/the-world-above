// Exercise the lot contract in isolation. This fixed-step route uses the
// production barriers, cylinder frame and controls returned by createArchive.
import * as T from 'three'
import {Barriers,EYE} from '../../src/controls/physics.js'

export function walk({visitor,renderer,scene,camera,point,place,hour,sun,state}){
  const walls=new Barriers()
  for(const [x,z,w,d,yaw=0] of visitor.blocks)walls.box(x,z,w,d,-.3,3.2,yaw)
  const gl=renderer.getContext()
  const dt=1/30
  const p=new T.Vector3(.468,0,2.64)
  const eye=()=>[p.x,EYE,p.z]
  const front=[.068,1.417,-7.72]
  const aim=()=>place(eye(),front,61)
  visitor.update(6)
  for(let i=0;i<4&&visitor.getPage()!==0;i++){visitor.turn();visitor.update(2)}
  if(visitor.getPage()!==0)throw Error('Failed to return to the first card')
  state('near')
  renderer.setSize(960,600)
  renderer.toneMappingExposure=2.59
  aim();hour(6.3)
  const samples=new Set(),buf=new Uint8Array(8*8*4)
  let frames=0
  function render(){
    aim()
    if(frames%56===0)hour(6.3)
    sun.update(camera.position)
    visitor.update(dt)
    renderer.render(scene,camera)
    if(frames%10===0){
      gl.readPixels(476,296,8,8,gl.RGBA,gl.UNSIGNED_BYTE,buf)
      if(!buf.some((c,i)=>i%4!==3&&c>0))throw Error('Unlit centre frame '+frames)
      samples.add(buf.reduce((s,c,i)=>(s*37+(i%4===3?0:c))>>>0,0))
    }
    frames++
  }
  const start=p.clone(),advance=1.35*dt
  for(let i=0;i<200;i++){
    const target=p.z-advance
    p.z=target
    walls.resolve(p)
    if(Math.abs(p.z-target)>1e-6)throw Error('Blocked on approach')
    render()
  }
  const target=point(visitor.wheel.toArray())
  const reach=camera.position.distanceTo(target)
  const ray=new T.Raycaster(camera.position,target.clone().sub(camera.position).normalize(),0,reach+.07)
  const hit=ray.intersectObject(visitor.room).find(x=>!x.object.userData.depthOnly)
  let ancestor=hit?.object
  while(ancestor&&ancestor!==visitor.hand)ancestor=ancestor.parent
  if(!ancestor)throw Error('Control occluded by '+hit?.object?.name)
  const pages=[]
  for(let i=0;i<4;i++){
    const requested=visitor.turn()
    for(let n=0;n<32;n++)render()
    if(requested!==visitor.getPage()||requested!==(i+1)%4)throw Error('Card order changed')
    pages.push(visitor.getPage())
  }
  const walk=start.distanceTo(p)
  for(let i=0;i<48;i++){
    p.z-=advance
    walls.resolve(p)
    render()
  }
  if(p.z<=visitor.wheel.z+.15||p.z>=-6.64)throw Error('The approach should end at the cabinet')
  if(gl.getError()!==gl.NO_ERROR||samples.size<2)throw Error('Invalid traversal')
  return {frames,walk,reach,pages,bodyStop:p.z,centreSamples:samples.size}
}
