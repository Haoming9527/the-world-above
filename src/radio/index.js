import {group} from '../base/form.js';
import {materials} from './materials.js';
import {table,reading} from './stand.js';
import {receiver} from './receiver.js';
import {readingLamp} from './lamp.js';
import {readers} from './readers.js';

export function createNightstand(assets,m){
  const room=group(null,'East Bank • Orchard at Night');
  const palette=materials(assets,m);
  const cabinet=table(room,palette),books=reading(room,palette);
  const tuner=receiver(room,palette),lamp=readingLamp(room,palette);
  const spectacles=readers(room,palette);
  function update(hour,playing,illumination,seconds){
    tuner.update(hour,playing,seconds);
    lamp.update(illumination);
  }
  return {
    room,radio:tuner.radio,light:lamp.light,update,
    assemblies:{cabinet,books,tuner,lamp,spectacles}
  };
}
