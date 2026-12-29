import * as T from 'three';
import {construct} from '../../src/lido/index.js';
import {createSurfaces} from '../../src/surfaces/index.js';
import {createFieldSurfaces} from '../../src/fieldmats/index.js';
import {Barriers} from '../../src/controls/physics.js';
import {decks} from '../../src/quay/plinth.js';

export function assemble(){
  const loader={load:url=>Object.assign(new T.Texture(),{name:url})};
  const app={
    depot:{loader,surface:createSurfaces(loader),field:createFieldSurfaces(loader)},
    barriers:new Barriers(),world:{places:[]},actions:{add:()=>{}}
  };
  app.ward={access:decks(app)};
  const kit=construct(app);
  return {app,kit};
}
if(process.argv[1]?.endsWith('fixture.mjs')){
  const begin=performance.now(),{kit,app}=assemble();
  let close=0,far=0,verts=0;
  console.table(kit.parts.map(p=>{
    const n=p.mesh.geometry.attributes.position.count;
    close+=p.near.count/3;far+=(p.far?.count||0)/3;verts+=n;
    return {name:p.mesh.name,close:p.near.count/3,far:(p.far?.count||0)/3,verts:n};
  }));
  console.info({far,close,verts,ms:performance.now()-begin,barriers:app.barriers.items.length});
}
