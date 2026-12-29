import {illuminate} from '../intake/finish.js';
import {Court,here} from './site.js';
import {palette,lightTable} from './finish.js';
import {terrace} from './terrace.js';
import {gallery} from './gallery.js';
import {vines,shade} from './vine.js';
import {cabanas,changing} from './cabana.js';
import {seating,visitors} from './seating.js';
import {gardens} from './garden.js';
import {inscriptions} from './lettering.js';
import {bath} from './bath.js';
import {spray} from './spray.js';
import {fountain,springs} from './spring.js';

export function construct(app){
  const k=new Court(app,palette(app));
  terrace(k);fountain(k);gallery(k);vines(k);cabanas(k);
  seating(k);gardens(k);visitors(k);inscriptions(k);
  return k.commit();
}

export async function lido(app,production=true){
  const table=production?lightTable(app.depot):null;
  const k=construct(app);
  illuminate(k,await table);
  const group=k.out;
  app.scene.add(group);
  const mirror=bath(k),spring=springs(k),droplets=spray(k,mirror.u.jet),cabins=changing(k);
  app.quay.light.decorate(group);
  const O=here(0,2,0);
  for(const {mesh,level} of k.parts)if(!mesh.material.transparent&&level<=1){
    if(mesh.material.userData.lidoLeaf)shade(k,mesh);else app.shadows.add(mesh);
  }
  let quality=app.settings.tier;
  function setQuality(n){quality=n;mirror.setQuality(n)}
  const stats={triangles:0,draws:0};
  function update(camera,dt=0){
    if(!group.visible)return;
    const eye=camera.position,d=eye.distanceTo(O);
    const scale=[.609,.792,1,1.181][quality];
    let triangles=0,draws=0;
    for(const part of k.parts){
      const {mesh,level,near,far,bounds}=part;
      const cut=d>Math.min(119,106*scale);
      const close=bounds.distanceToPoint(eye);
      if(!level)mesh.geometry.index=cut?far:near;
      mesh.visible=d<690&&(!level||!cut&&close<[0,62,26,14][level]*scale);
      mesh.castShadow=mesh.visible&&close<28&&level<3&&!mesh.material.transparent;
      if(mesh.visible){draws++;triangles+=mesh.geometry.index.count/3}
    }
    spring.update(dt,d<58*scale);
    droplets(camera);
    cabins.update(dt);
    mirror.sheet.visible=d<92;
    if(mirror.sheet.visible){
      mirror.advance(spring.impact);
      mirror.render(camera);
    }
    stats.triangles=triangles;stats.draws=draws;
  }
  const {visitors,stops}=k;
  return {group,visitors,stops,spring,cabins,bath:mirror,stats,update,setQuality,
    get flow(){return spring.flow},impact:spring.impact};
}
