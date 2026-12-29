import {pullover} from './worn.js';
import {layBooks} from './journals.js';
import {buildChair,buildTable} from './furniture.js';
import {finishes} from './finishes.js';
import {combine} from './workshop.js';
import {serveTea} from './ceramics.js';
import {serveFruit} from './orchard.js';

/** The returned pieces share surface maps. tea is the cup's liquid level in table space. */
export async function createBreakfast({surface,loader,compact=false}) {
  const materials=finishes(surface,loader,compact);
  const sweater=pullover(loader,compact);
  const chair=buildChair(materials);
  const table=buildTable(materials);
  const tea=serveTea(table,materials);
  serveFruit(table,materials);
  layBooks(table,materials);
  combine(chair);
  chair.add(await sweater);
  return {chair,table:combine(table),tea};
}
