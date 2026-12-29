import {bench} from './bench.js';
import {inks,mailroom} from './paper.js';
import {mending,flax} from './weaving.js';
import {clay} from './kiln.js';
import {salt,mill} from './stores.js';
import {clocks} from './horology.js';
import {reeds} from './reeds.js';
import {scions,oil,preserves} from './orchards.js';
export const names=['Wren Works','Salt Box','Cutter Terrace','Mill Court','Ink House','Post Cottages',
  'The Reeds','Olive Row','Kite Exchange','Seed Exchange','East Field','Stone Fruit'];
const plans=[clocks,salt,mending,mill,inks,mailroom,reeds,oil,clay,scions,flax,preserves];
export function build(id,capacity){
  const d=bench(id,capacity);
  plans[id](d);return d.finish();
}
