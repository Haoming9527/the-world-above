import {Market,point} from './site.js'
import {staticHouse} from './packed.js'
import {paints,loadLight,applyLight} from './paint.js'
import {grounds} from './grounds.js'
import {walls} from './walls.js'
import {roof} from './roof.js'
import {stalls} from './stalls.js'
import {fresh} from './fresh.js'
import {carriage,animateHouse} from './motion.js'
import {pressBench,openPress} from './press.js'
import {equipment} from './tools.js'
import {nursery} from './nursery.js'

export function construct(app){
  const k=new Market(app,paints(app.depot))
  grounds(k)
  walls(k)
  roof(k)
  stalls(k)
  carriage(k)
  pressBench(k)
  equipment(k)
  nursery(k)
  k.shot('east',32.8,0,8.384,12.05,4.804,0)
  k.shot('bridge',25.701,0,-22.318,7.267,4.172,-3.425)
  k.shot('axis',-1.77,0,-.15,-1.79,2.478,-9.99)
  k.shot('west',-13.79,0,-.56,-1.47,2.451,.036)
  k.shot('terrace',4.886,0,10.942,-2.364,1.317,12.084)
  k.shot('sky',38.51,30.64,-29.762,1.38,1.882,0)
  return k.finalise()
}
export async function flowers(app,{preview=false}={}){
  const table=preview?null:loadLight(app.depot)
  const k=construct(app)
  const {out:group,visitors,stops}=k
  applyLight(k,await table)
  const stock=fresh(k)
  const clock=animateHouse(k)
  const press=openPress(k)
  const built=staticHouse(k)
  app.scene.add(group)
  app.quay.light.decorate(group)
  const centre=point(0,4,0)
  let quality=app.settings.tier
  const stats={draws:0,triangles:0}
  function setQuality(n){quality=n}
  function update(camera,dt){
    const p=camera.position,d=centre.distanceTo(p)
    const scale=[.638,.79,1,1.14][quality]
    built(p,d,scale,stats)
    clock.update(d,dt)
    press.update(d,dt)
    const count=stock(camera,quality)
    stats.draws+=count.draws
    stats.flowers=count.flowers
    stats.triangles+=count.triangles
  }
  return {group,visitors,stops,stats,update,setQuality,clock,press}
}
