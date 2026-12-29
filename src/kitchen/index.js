import * as T from 'three'
import { materials } from './parts.js'
import { buildCabinets, buildDrawer, buildRange } from './casework.js'
import { buildWash } from './wash.js'
import { prepareFood } from './prep.js'
import { dressKitchen } from './tableware.js'
import { water } from './water.js'
import { rigid } from './moving.js'

/**
 * The single-wall kitchen stands on y=0 with its back at z=0.
 * Coordinates for the two interactions are relative to the returned group.
 * The host owns audio, proximity, collisions and switching.
 */
export async function createKitchen({ surface, loadGLB, loader, compact=false }) {
  const group = new T.Group()
  group.name='Orchard kitchen'
  const folder=compact?'/kitchen/compact/':'/kitchen/'
  const m=materials(surface,loader,folder)
  buildCabinets(group,m)
  const tray=buildDrawer(group,m)
  const drawer=new T.Vector3(.23,.795,.61)
  const {tap, lever}=buildWash(group,m)
  rigid(lever)
  rigid(tray)
  const flow=water(group,tap,lever)
  buildRange(group,m)
  dressKitchen(group,m)
  await prepareFood(group,m,loadGLB,folder)
  let last, travel=0
  const update=(t,waterOn=false,drawerOpen=false)=>{
    const dt=last===undefined ? 0 : T.MathUtils.clamp(t-last,0,.1)
    last=t
    flow(t,waterOn)
    const direction=drawerOpen ? 1 : -1
    travel=T.MathUtils.clamp(travel+direction*dt/.47,0,1)
    tray.position.z=.335*T.MathUtils.smoothstep(travel,0,1)
    drawer.z=.61+tray.position.z
  }
  return {group,tap,drawer,update}
}
