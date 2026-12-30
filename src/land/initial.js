import {assetJSON} from '../base/transfer.js';
import {firmament} from '../sky/index.js';
import {settlements} from './town.js';
import * as T from 'three';
import {R,C,L,toXYZ,clamp} from '../base/space.js';
import {landVertex,worldFragment} from './haze.js';

import {surveys} from './survey.js';
import {countryside} from './relief.js';
async function loadNetwork(){
  const [express,rim,bridges]=await Promise.all(['express','rim','bridges'].map(key=>assetJSON('/network/'+key+'.json')));
  return {express,rim,bridges,exclude:new Set([...express.exclude,...rim.exclude,...bridges.flatMap(b=>b.exclude??[])])};
}
export async function initialLand(scene,assets,rig,cloudsPromise,quality,barriers,shadows,surveyed){
  const [survey,clouds,network]=await Promise.all([surveys(assets),cloudsPromise,loadNetwork()]);
  surveyed?.();
  const ground=countryside(scene,assets,rig,survey,clouds,shadows,quality);
  const city=settlements(scene,survey,ground,quality,barriers,network.exclude);
  shadows.register(ground.group);shadows.register(city.group);
  const ceiling=firmament(scene,rig,survey,{depot:assets,ground,barriers,shadows});
  return {height:survey.height,survey,network,ground,city,ceiling,
    update(camera){ground.updateLOD(camera.position);city.update(camera);ceiling.update(camera)},
    detail:ground.detail};
}
