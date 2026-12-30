import * as T from 'three';
import {rng,toXYZ} from '../base/space.js';
import {avenue} from '../quay/street.js';
import {fittingReach} from '../ways/reach.js';
import {shz} from './paving.js';
import {habitat} from './nursery.js';
import {stoops} from './stoop.js';
import {setOut} from './setout.js';
import {riverfront} from './riverside.js';
import {trails,leads} from './prospect.js';
import {courts} from './lanes.js';
import {pearCourt} from './pear.js';
import {housing} from './residents.js';
import {register} from './register.js';
import {lanterns} from './lanterns.js';
import {streets} from './streets.js';

export async function quarter(app){
  const {scene,quay,camera,settings}=app;
  let quality=settings.tier;
  const planting={exclude:[],verge:[]},streetSites=[];
  const street=avenue(app,shz,634132617,'Tamarind Terrace');
  const K=street.kit,m=quay.m,letters=street.letters;
  const ctx={app,K,m,street,letters,planting,streetSites,rand:rng(81664)};
  const ways=ctx.ways=streets(ctx);
  const residents=ctx.residents=housing(ctx);
  const lanes=ctx.lanes=courts(ctx);
  const gardens=trails(ctx);
  const set=ctx.set=setOut(ctx);
  riverfront(ctx);
  stoops(ctx);leads(ctx);
  const beds=ctx.beds=habitat(ctx);
  beds.plantList();
  pearCourt(ctx);
  const colonies=beds.spread();
  lanterns(ctx);register(ctx);
  ways.seal();
  const district=street.finish();
  for(const part of K.parts)if(part.level>1)part.limit=[0,0,113,53,21][part.level];
  const select=fittingReach(K,2);
  const centre=toXYZ(-24,1.238,1.66);
  function update(camera,dt){
    const distance=camera.position.distanceToSquared(centre);
    residents.update(camera);
    ways.root.visible=distance<1350**2;
    K.group.visible=distance<1211**2;
    if(K.group.visible){district.update(camera);select(camera,quality)}
    else letters.visible=false;
  }
  function setQuality(n){quality=n;district.setQuality(n);residents.setQuality(n)}
  update(camera,0);
  return {ways,set,gardens,colonies,lanes,residents,street,district,letters,kit:K,streetSites,planting,update,setQuality};
}
