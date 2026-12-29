import * as T from 'three'
import {placeOnRim,upAt} from '../../../src/base/space.js'
import {defaultFov} from '../../../src/controls/walk.js'
import {lastTwig,oldTree} from '../../../src/seedgarden/site.js'
import {validatePlant} from './checks.js'
import {createSnyder,SNYDER} from '../../../src/pear/snyder.js'

const {eye,anthers,flower,tie}=SNYDER
const inspections={
  'first-pear':['first-pear',.216,1.046,8.153],
  'visitor':['first-pear',.216,1.046,10.83,11.471],
  'daylight':['first-pear',.216,1.046,11.67],
  'first-light':['first-pear',.216,1.046,6.412],
  'old-graft':['old-graft',.119,1.593,8.327],
  'pear-cluster':['pear-cluster',.781,2.991,8.327],
  'old-day':['old-graft',.119,1.593,11.759],
  'spur-day':['pear-cluster',.781,2.991,11.759],
  'old-afternoon':['old-graft',.119,1.593,15.278],
  'spur-afternoon':['pear-cluster',.781,2.991,15.278],
  'old-sunrise':['old-graft',.119,1.593,6.338],
  'spur-sunrise':['pear-cluster',.781,2.991,6.338]
}
const shots={
  approach:[[2.22,1.60,3.24],[.68,1.04,.06],9.63,47],
  plant:[[.285,1.423,1.653],[.079,.91,.021],10.3,58],
  day:[eye,anthers,11.69,16],
  morning:[eye,anthers,6.42,16],
  blossom:[eye,anthers,8.12,16],
  noon:[eye,anthers,12,16],
  pollen:[eye,anthers,14.53,7.05],
  bee:[eye,anthers,10.83,13.41,11.471],
  flight:[eye,anthers,10.83,16.51,10.18],
  side:[[.306,1.298,.287],flower,11.83,21],
  back:[[-.118,1.206,.217],flower,13.45,30],
  bank:[[.315,1.644,.722],[.102,1.26,.174],16.5,48],
  dusk:[eye,anthers,17.47,16],
  night:[eye,anthers,22.1,16],
  union:[[.051,.36,.27],[.005,.25,.008],12.51,26],
  tag:[[.134,1.517,.374],tie,12.12,39],
  wound:[[.746,.871,.867],[0,.652,0],12.74,51]
}

export async function sample(app){
  const {renderer,scene,rig,clouds,shadows,camera,orchard,time}=app
  const gl=renderer.getContext(),hardware=gl.getExtension('WEBGL_debug_renderer_info')
  const shared=orchard?.snyder
  const plant=shared||await createSnyder(app.depot,rig,{pears:orchard?.pears,quality:app.settings.tier,renderer,clouds,shadows})
  if(!shared){
    placeOnRim(plant.group,lastTwig[0],.034,lastTwig[1])
    scene.add(plant.group)
  }
  plant.group.updateMatrixWorld(true)
  const at=point=>plant.group.localToWorld(new T.Vector3(...point))
  const info={
    gpu:hardware&&gl.getParameter(hardware.UNMASKED_RENDERER_WEBGL),
    quality:app.settings.tier,viewport:[innerWidth,innerHeight],shared:!!shared,
    centre:at(flower).toArray(),eye:at(eye).toArray(),tie:at(tie).toArray()
  }
  function enter([id,dx,dz,hour,t=6.23],stepped){
    const {actions,user}=app
    const point=id==='first-pear'?lastTwig:oldTree
    const target=actions.all.get(id).p()
    const fov=defaultFov(camera.aspect)
    user.pose([point[0]+dx,.022,point[1]+dz],0,-.3)
    time.choose(hour,0)
    time.snap=time.meter=true
    time.elapsed=t
    rig.set(hour,t)
    upAt(user.p.x,camera.up)
    camera.lookAt(target)
    camera.updateMatrixWorld()
    actions.frame(0,fov)
    const selected=actions.current?.id
    const projected=actions.projected(innerWidth/2,innerHeight/2)?.id
    if(!actions.use(id))throw Error('Unreachable inspection '+id)
    const frames=[]
    for(let j=0;j<7;j++){
      actions.frame(.1,fov)
      if(stepped)draw()
      frames.push([camera.position.distanceTo(target),camera.fov])
    }
    const ndc=target.clone().project(camera)
    return {selected,projected,frames,centre:[ndc.x,ndc.y],focus:actions.focus?.optics}
  }
  function aim(name,stepped){
    if(app.actions.focus)app.actions.back(true)
    if(inspections[name])return enter(inspections[name],stepped)
    const pose=shots[name]
    if(!pose)throw Error('Unknown shot '+name)
    const [position,target,hour,angle,t=6.23]=pose
    time.choose(hour,0)
    time.snap=time.meter=true
    time.elapsed=t
    rig.set(hour,t)
    camera.fov=Math.max(angle,360/Math.PI*Math.atan(Math.tan((angle*25/16)*Math.PI/360)/camera.aspect))
    camera.updateProjectionMatrix()
    camera.position.copy(at(position))
    upAt(lastTwig[0],camera.up)
    camera.lookAt(at(target))
    camera.updateMatrixWorld()
  }
  function draw(){
    if(!shared)plant.update(camera)
    app.draw(0)
  }
  function capture(name){
    const inspection=aim(name)
    draw();draw()
    return {error:gl.getError(),...plant.stats,inspection}
  }
  const dispose=()=>{if(!shared)plant.dispose()}
  const validate=profile=>validatePlant({app,plant,aim,at,draw,profile})
  return {info,capture,dispose,validate}
}
