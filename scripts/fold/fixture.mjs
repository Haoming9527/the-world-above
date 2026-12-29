// Use the project's material tables and actual walk physics in Node, with
// placeholder texture handles. Browser testing uses the installed maps.
import * as T from 'three';
import {northBridge} from '../../src/fold/index.js';
import {S,Z,grade} from '../../src/fold/route.js';
import {Barriers,Player} from '../../src/controls/physics.js';
import {localWorld} from '../../src/controls/walk.js';
import {decks} from '../../src/quay/plinth.js';
import {architecture} from '../../src/quay/finish.js';
import {createSurfaces} from '../../src/surfaces/index.js';
import {createFieldSurfaces} from '../../src/fieldmats/index.js';

export function fixture(land){
  const loader={load(){return new T.Texture()}};
  const depot={surface:createSurfaces(loader),field:createFieldSurfaces(loader)};
  const m=architecture(depot);
  const camera=new T.PerspectiveCamera(58,16/9,.038,26000);
  const barriers=new Barriers(),user=new Player(camera,barriers);
  const scene=new T.Scene(),settings={tier:2},quay={m,light:{decorate(){}}};
  const app={depot,land,settings,barriers,user,quay,camera,scene,world:localWorld(land,{}),woods:{plant(){}}};
  const access=decks(app);
  app.ward={access};
  access.rect(S-14,S+14,-132,-112,.119,'Tamarind Quay','concrete');
  const start=performance.now();
  const bridge=northBridge(app);
  bridge.build=performance.now()-start;
  scene.updateMatrixWorld(true);
  return {...app,bridge,access};
}

export function count(app,t,x=0,tier=2,h=grade(t)+1.62){
  if(t==='balcony')app.user.pose([-.43,54,-5.77],-.25,-.22);
  else app.user.pose([S+x,h-1.62,Z(t)],0,-.218);
  app.bridge.setQuality(tier);
  app.bridge.update(app.camera);
  let draws=0,triangles=0;
  const records=[];
  app.bridge.group.traverseVisible(o=>{
    if(!o.isMesh)return;
    const n=(o.isInstancedMesh?o.count:1)*(o.geometry.index?.count??o.geometry.attributes.position.count)/3;
    records.push([o.name,n]);
    draws++;triangles+=n;
  });
  return {draws,triangles,records};
}

