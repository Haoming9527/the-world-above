import * as T from 'three'
import {finishes} from './finishes.js'
import {banquette,shelves,LEDGE,LOWER,UPPER} from './structure.js'
import {fillShelves} from './editions.js'
import {keepsakes} from './keepsakes.js'
import {upholstery} from './upholstery.js'

/** East-wall reading seat and shelves. Local +Z faces into the room. */
export async function createLibrary(assets,m){
  const root=new T.Group()
  root.name='The reading corner'
  const palette=finishes(assets,m)
  banquette(root,palette)
  upholstery(root,palette)
  shelves(root,palette)
  fillShelves(root,palette,LOWER,UPPER,LEDGE)
  keepsakes(root,palette,LOWER,UPPER,LEDGE)
  return root
}
