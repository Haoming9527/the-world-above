import * as T from 'three';
import {toSHZ,clamp} from '../base/space.js';
import {works} from '../quay/works.js';
import {fittingReach} from '../ways/reach.js';
import {S,Z,name,registerBridge} from './route.js';
import {Shell} from './form.js';
import {metal,timber,hardware} from './finishes.js';
import {deck} from './deck.js';
import {mainSpan} from './span.js';
import {parapets} from './parapet.js';
import {cutwaters,foundations} from './piers.js';
import {thresholds} from './threshold.js';
import {flagstone} from './flags.js';
import {alignShadows} from './shade.js';
import {sampleFinish,filaments} from './coverage.js';
import {landing} from './landing.js';

const sub=(parent,name)=>{
  const g=new T.Group();
  g.name=name;
  parent.add(g);
  return g;
};
const reaches=[3050,4350,5870,7540],nearby=[79,96,119,145];
const inscriptions=[26,40,54,77],furniture=[179,252,350,501];

export function northBridge(app){
  const group=sub(app.scene,name);
  const near=sub(group,'Walkway');
  const far=sub(group,'Northern bow');
  const m=app.quay.m,f=hardware(m);
  const k=works(app,{parent:group,name:name+' · hardware'});
  const ctx={app,m,k,f,near,far,group};
  for(const key of ['floor','treads','plates','stone','court','low'])ctx[key]=new Shell();
  registerBridge(app);
  deck(ctx);
  f.rope.userData.hanger=true;
  mainSpan(ctx);
  const braid=parapets(ctx);
  foundations(ctx);
  const archive=thresholds(ctx);
  const [soil,benches]=landing(ctx);
  k.commit();
  const rods=k.parts.find(part=>part.mesh.material.userData.hanger).mesh;
  sampleFinish(rods.material);
  const iron=metal(m);
  sampleFinish(iron);
  const coarse=ctx.low.add(far,iron,'Long span');
  const steel=ctx.plates.add(near,iron,'Ribs, girders and cap rails');
  const oak=timber(m);
  const treads=ctx.treads.add(far,oak,'Long footway',{cast:false});
  const boards=ctx.floor.add(near,oak,'Oiled boards',{cast:false});
  const stone=ctx.stone.add(group,cutwaters(m),'Forked cutwaters',{finish:false});
  const ground=ctx.court.add(group,flagstone(m),'Paving',{cast:false});
  sampleFinish(boards.material);
  app.shadows?.add(coarse);
  app.shadows?.add(treads);
  app.shadows?.add(stone);
  app.quay.light.decorate(group);
  filaments(app,group,rods,braid);
  alignShadows(steel,boards,ground,stone,benches);
  // Keep only the collars and fasteners which resolve to a visible edge.
  for(const part of k.parts){
    if(part.level===4)part.limit=25;
    if(part.level===3)part.limit=54;
  }
  const select=fittingReach(k,2);
  const p=new T.Vector3();
  let quality=app.settings.tier;
  function update(camera){
    toSHZ(camera.position,p);
    const d=Math.hypot(p.x-S,p.z-clamp(p.z,Z(218),Z(0)),p.y-3.1);
    group.visible=d<reaches[quality];
    if(!group.visible)return;
    near.visible=d<nearby[quality];
    far.visible=!near.visible;
    const bank=Math.min(Math.abs(p.z-Z(0)),Math.abs(p.z-Z(200)));
    archive.visible=Math.hypot(p.x-S,p.y,bank)<inscriptions[quality];
    const courtDistance=Math.hypot(p.x-S,p.y,p.z-Z(206));
    soil.visible=benches.visible=courtDistance<furniture[quality];
    benches.castShadow=courtDistance<39;
    k.update(camera);
    braid.visible=rods.visible;
    select(camera,quality);
    coarse.castShadow=false;
    steel.castShadow=stone.castShadow=d<39;
    ground.visible=d<1390;
  }
  function setQuality(n){
    quality=n;k.setQuality(n);
  }
  setQuality(quality);
  update(app.camera);
  return {group,update,setQuality};
}

