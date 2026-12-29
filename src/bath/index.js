import {group} from '../base/form.js';
import {lining,soffit} from './lining.js';
import {casework,lavatory} from './casework.js';
import {shower} from './shower.js';
import {bathSheet} from './textile.js';
import {bathFinishes} from './finish.js';

export function createBath(assets,m,barriers){
  const room=group(null,'Washroom · 17D');
  const c=bathFinishes(assets,m);
  lining(room,c,barriers);soffit(room,c);
  const mirror=casework(room,c,barriers);
  lavatory(room,c,barriers);
  bathSheet(room,c,barriers);
  shower(room,c,barriers);
  c.prepare(room);
  room.updateMatrixWorld(true);
  return {room,mirror};
}
