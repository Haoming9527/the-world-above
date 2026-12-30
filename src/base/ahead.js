import {watchImage} from './images.js';

// Each builder owns its requests. Start the next small batch while the
// current builder works, after the preceding group has entered the queue.
// These URLs are common to both device profiles and have no ASTC variant.
const groups={
  valley:['grove/grove.bin','river/waves.bin','forest/plots.bin','forest/forks.bin'],
  shops:['light/cafe/details.bin','light/workshop/details.bin','light/grafts/details.bin','light/archive/details.bin'],
  water:['intake/radiance.webp','lido/radiance.webp','flowers/daylight.webp','plummet/indirect.webp'],
  routes:['residents/quay.bin','citylife/courses.bin','network/streets.bin','estate/steps.bin',
    'transit/light.bin','flotilla/transfer.bin'],
  trees:['pear/amberfall.bin','snyder/shoot.bin','cabinets/lanterns.bin','riparian/toe.bin',
    'snyder/silk.webp','snyder/lamina.webp']
};

export function aheadOfStreet({manager},group){
  const doc=globalThis.document;
  if(!doc?.head||!doc.createElement('link').relList?.supports?.('preload'))return;
  const queue=doc.createDocumentFragment();
  for(const path of groups[group]){
    const hint=doc.createElement('link');
    hint.rel='preload';
    hint.as=path.endsWith('.webp')?'image':'fetch';
    hint.crossOrigin='anonymous';
    hint.href=manager.resolveURL('/'+path);
    if(hint.as==='image')watchImage(hint.href);
    queue.appendChild(hint);
  }
  doc.head.appendChild(queue);
}
