import {staticHouse} from '../flowers/packed.js'
import {Forge,deck} from './forge.js'
import {surfaces,readTransport,prepareTransport,preservationGlass,localLines} from './surfaces.js'
import {animate,sphereShade} from './motion.js'
import {court} from './court.js'
import {tower} from './tower.js'
import {consoleStand} from './regulator.js'

export function construct(app){
  const k=new Forge(app,surfaces(app))
  court(k)
  tower(k)
  consoleStand(k)
  return k.emit()
}
export async function plummet(app,{preview=false}={}){
  const table=preview?null:readTransport(app.depot.loader)
  const k=construct(app)
  const {out:group,visitors,stops}=k
  const frames=prepareTransport(k,await table)
  const built=staticHouse(k)
  // Lay down the narrow engraved faces before their overlapping metal
  // and stone carriers. The concealed mortar under the flags is last.
  const {p}=k
  const priority=new Map([[p.scale.mat,-5],[p.glint.mat,-4],[p.dark.mat,-3],
    [p.wood.mat,-3],[p.oxide.mat,-2],[p.slate.mat,-1],[p.cast.mat,0]])
  for(const node of group.children){
    node.name='Minute • '+node.material.name
    node.renderOrder=priority.get(node.material)??node.renderOrder
  }
  const animation=animate(k,frames)
  app.scene.add(group)
  app.quay.light.decorate(group)
  preservationGlass(k.p.pane.mat)
  localLines(animation.ball.children[0].material,k.p.light.mat)
  localLines(p.glint.mat,p.light.mat)
  sphereShade(group,animation.centre,animation.ball)
  const origin=deck(0,4.36,3.1)
  let quality=app.settings.tier
  const stats={draws:0,triangles:0}
  function setQuality(n){quality=n}
  function update(camera,dt){
    const p=camera.position,d=origin.distanceTo(p)
    const scale=[.657,.787,1,1.156][quality]
    group.visible=d<768
    built(p,d,scale,stats)
    animation.update(d,dt,scale,stats)
  }
  return {group,visitors,stops,stats,update,setQuality,clock:animation.clock,state:animation.state}
}

