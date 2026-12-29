import {garden} from './garden.js';
import {fishScreen,screenActions} from './screen.js';
import {landing,landingActions} from './landing.js';
import {galleryReturns,rinse} from './rinse.js';
import {pump,inspection} from './pump.js';
import {chamber,experiment} from './experiment.js';
import {worksSigns} from './inscriptions.js';
import {lighting,timepiece,governor} from './lamps.js';
import {Works,here} from './works.js';
import {palette,illuminate,loadTable} from './finish.js';
import {masonry} from './masonry.js';
import {floor,cistern} from './basin.js';

export function construct(app){
  const k=new Works(app,palette(app));
  masonry(k);
  floor(k);
  lighting(k);
  timepiece(k);
  worksSigns(k);
  chamber(k);
  pump(k);
  galleryReturns(k);
  k.section=1;landing(k);fishScreen(k);
  k.section=2;garden(k);
  return k.commit();
}

export async function intake(app,production=true){
  const table=production?loadTable(app.depot):null;
  const k=construct(app);
  illuminate(k,await table);
  const group=k.out;
  app.scene.add(group);
  inspection(k);landingActions(k);screenActions(k);
  const clock=governor(k),drop=experiment(k);
  const mirror=cistern(k),wash=rinse(k,mirror);
  app.quay.light.decorate(group);
  const centre=here(0,4,0),pier=here(-5,0,-43);
  for(const {mesh,level} of k.parts)if(!mesh.material.transparent&&level<=1)app.shadows.add(mesh);
  let quality=app.settings.tier;
  function setQuality(n){quality=n;mirror.setQuality(n)}
  const stats={triangles:0,draws:0};
  function update(camera,dt=0){
    if(!group.visible)return;
    const eye=camera.position,d=eye.distanceTo(centre);
    const scale=[.594,.792,1,1.17][quality];
    const offshore=eye.distanceTo(pier);
    let triangles=0,draws=0;
    for(const part of k.parts){
      const {mesh,section,level,near,far,bounds}=part;
      const local=section===1?offshore:d;
      const cut=d>=118||local>Math.min(118,102*scale);
      const close=bounds.distanceToPoint(eye);
      if(!level)mesh.geometry.index=cut?far:near;
      mesh.visible=local<760&&(!level||!cut&&close<[0,68,33,16][level]*scale);
      mesh.castShadow=mesh.visible&&close<28&&level<3&&!mesh.material.transparent;
      if(mesh.visible){draws++;triangles+=mesh.geometry.index.count/3}
    }
    const active=d<Math.min(69,68*scale);
    clock(active);drop.update(dt,active&&d<47);wash.update(dt,active&&d<61);
    mirror.water.visible=d<90;
    if(mirror.water.visible)mirror.render(camera);
    stats.triangles=triangles;stats.draws=draws;
  }
  const {visitors,stops}=k;
  const seats=visitors.filter(v=>v.seated);
  return {group,visitors,seats,stops,mirror,drop,wash,stats,update,setQuality};
}
