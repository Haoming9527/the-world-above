import {distantCafe} from './distance.js'
import {pantry} from './pantry.js'
import {spray} from './orchard.js'
import {firstService} from './service.js'
import {teaUrn,payment} from './boiler.js'
import {bins,bakery} from './harvest.js'
import {stack} from './stack.js'
import {group} from '../base/form.js'
import {palette,glassMerge} from './common.js'
import {shell,awning} from './structure.js'
import {kitchen} from './kitchen.js'
import {terrace,seats} from './terrace.js'

export async function createCafe(assets,m){
  const room=group(null,'Second Bloom')
  const p=palette(assets,m)
  const blocks=[
    [0,-2.432,11.58,5.322],
    [-.273,.409,7.842,.382],
    [5.308,.402,.674,.375],
    [-4.991,.244,1.501,.158]
  ]
  shell(room,p)
  awning(room,p)
  kitchen(room,p)
  pantry(room,p)
  bakery(room,p)
  bins(room,p,stack)
  teaUrn(room,p)
  payment(room,p)
  spray(room,p)
  const tables=terrace(room,p,blocks)
  firstService(room,p,tables)
  const glazing=glassMerge(room,p)
  return {room,distant:distantCafe(p),blocks,glazing,seats:seats.map(p=>p.slice()),
    staff:[[-.16,0,-.70,0],[2.08,0,-.76,0]],guest:[-.16,0,1.15,Math.PI]}
}
