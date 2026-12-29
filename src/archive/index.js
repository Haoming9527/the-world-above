import {everyday} from './life.js'
import {maple} from './maple.js'
import {desks,seats,lamps} from './desks.js'
import {stacks} from './stacks.js'
import {group} from '../base/form.js'
import {palette} from './craft.js'
import {structure} from './structure.js'
import {exhibit} from './cards.js'
import {streetModel} from './distance.js'

export async function createArchive(assets,m){
  const room=group(null,'Quay Archive')
  const blocks=[]
  const p=palette(assets,m)
  structure(room,p,blocks)
  stacks(room,p,blocks)
  desks(room,p,blocks)
  lamps(room,p)
  maple(room,p)
  const personal=everyday(room,p)
  const mechanism=exhibit(room,p,blocks)
  const distant=streetModel(p)
  return {room,distant,blocks,seats:seats.map(a=>a.slice()),...personal,...mechanism}
}
