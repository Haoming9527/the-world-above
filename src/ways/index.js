import {Vector3} from 'three';
import {group as makeGroup} from '../base/form.js';
import {clamp,toSHZ} from '../base/space.js';
import {alignments,portals} from './alignment.js';
import {structure,detail,sharedFinishes,prepareFinishes} from './crossing.js';
import {finishes} from './surfaces.js';
import {streets} from './streets.js';
import {waymarks} from './furniture.js';
import {verges} from './verge.js';

export async function createWays(app,access){
  const begin=performance.now();
  const group=makeGroup(app.scene,'Watershed • public ways');
  const stats={bridgeBuildMs:0,active:0,detailed:0,cached:0,builds:[]};
  const f=finishes(app),light=sharedFinishes(app.quay.light);
  let tier=app.settings.tier,signs,pending=false;
  const routes=alignments(app.land.network,app.land.height);
  const survey=streets(app,group,routes);
  const crossings=routes.map(r=>{
    portals(app,access,r);
    return structure(app,group,r,f);
  });
  prepareFinishes(app,group,crossings.find(i=>i.r.east),f);
  const high=item=>{
    if(item.walk)return item.walk;
    const start=performance.now();
    if(!item.r.ramp)signs??=waymarks(app,routes);
    item.walk=detail(app,item,f,signs,light);
    item.walk.k.setQuality(tier);
    item.walk.blades.setQuality(tier);
    item.walk.group.visible=false;
    stats.cached++;
    stats.builds.push({id:item.r.id,ms:performance.now()-start});
    if(stats.builds.length>40)stats.builds.shift();
    return item.walk;
  };
  stats.bridgeBuildMs=performance.now()-begin;
  const roads=await survey;
  const beginVerge=performance.now();
  const verge=verges(app,group,f.rail,roads.map);
  app.quay.light.decorate(group);
  stats.vergeMs=performance.now()-beginVerge;
  stats.plants=verge.trees.length;
  stats.rejected=verge.rejected;
  stats.workerMs=roads.map.computeMs??0;
  stats.localIndexMs=roads.map.mainMs??0;
  stats.segments=roads.map.count;
  stats.entrances=roads.map.entrances;
  stats.maxPerCell=roads.map.max;
  stats.lookupBytes=roads.map.xy.byteLength+roads.map.addresses.byteLength;
  const p=new Vector3(),nearest=new Vector3();
  let warm=false;
  function prepare(item){
    if(pending||item.walk||!warm||app.settings.freeze)return;
    pending=true;
    const build=()=>{
      pending=false;
      if(item.root.visible&&!item.walk&&stats.cached<3)high(item);
    };
    if(typeof requestIdleCallback==='function')requestIdleCallback(build,{timeout:1800});
    else setTimeout(build,180);
  }
  function update(camera){
    const range=[3300,4600,6200,7700][tier];
    const full=[280,388,488,570][tier];
    stats.active=stats.detailed=0;
    roads.update(camera);
    verge.update(camera);
    stats.tiles=roads.g.instanceCount+roads.remote.instanceCount;
    toSHZ(camera.position,p);
    const indoors=Math.abs(p.x)<6&&p.z>-3.8&&p.z<11&&p.y>51.8&&p.y<58;
    for(const item of crossings){
      const r=item.r;
      const u=clamp(r.from(p.x,p.z)[0],r.start,r.length);
      const d=r.point(u,0,0,nearest).distanceTo(camera.position);
      if(item.walk&&d>full+110){
        item.walk.release();item.walk=null;
        stats.cached--;
      }
      item.root.visible=d<range;
      if(!item.root.visible)continue;
      stats.active++;
      item.k.update(camera);
      if(d<full+84)prepare(item);
      item.low.visible=d>full||indoors&&!item.walk;
      if(item.low.visible){
        if(item.walk)item.walk.group.visible=false;
        continue;
      }
      const walk=high(item);
      stats.detailed++;
      walk.group.visible=true;
      walk.k.update(camera);
      walk.select(camera,tier);
      if(walk.sign)walk.sign.visible=d<[64,99,145,214][tier];
      if(walk.arms)walk.arms.castShadow=d<48;
      walk.blades.update(camera);
      for(const mesh of walk.surfaces)mesh.castShadow=d<50;
    }
    warm=true;
  }
  function setQuality(n){
    tier=n;
    roads.setQuality(n);
    verge.setQuality(n);
    for(const item of crossings){
      item.k.setQuality(n);item.walk?.k.setQuality(n);
      item.blades?.setQuality(n);
    }
  }
  const init=performance.now();
  update(app.camera);
  stats.setupMs=performance.now()-init;
  stats.readyMs=performance.now()-begin;
  return {group,update,setQuality,stats,routes,crossings,roads,verge};
}
