import {Group} from 'three';
import {seatSites} from './grade.js';
import {timedTap} from './flow.js';
export {civicTap} from './fountain.js';
import {createCycles} from '../cycles/index.js';
import {civicBarrier} from './sites.js';
import {catalogue} from './models.js';
import {civicPlan} from './place.js';
import {makePools,stream} from './batches.js';
export {civicFootprints,civicSeats,civicFrame,civicBarrier} from './sites.js';

export async function createCivic(app,{sites=app.land?.city?.amenities??[],cycles=app.ward?.garden?.cycles}={}){
  const points=Array.from(sites);
  await seatSites(app.land,points);
  const plan=civicPlan(points),needs=new Set();
  let fleet=false;
  for(const name of plan.names){
    if(name.startsWith('bike')){
      needs.add(Number(name.slice(4))%2?'courier':'market');fleet=true;
    }else if(name==='charger'){needs.add('dock');fleet=true;}
    else needs.add(name);
  }
  const [library,bikes]=await Promise.all([
    catalogue(app.depot,needs),
    fleet&&!cycles?createCycles(app.depot,app.quay?.m):cycles
  ]);
  const group=new Group();
  group.name='Aster Works · street furniture';
  group.userData.skipBake=true;
  const pools=makePools(plan,library,bikes,group,app.depot);
  const manager=stream(group,plan,pools,app.settings?.tier??(app.depot.compact?1:2));
  const {pour,step}=timedTap(plan,group,app.quay?.light?.u?.uMews),refresh=manager.update;
  manager.pour=pour;
  manager.parking=plan.parking;
  manager.cycleStand=library.stand;
  manager.cycleLoad=library.load;
  manager.update=(camera,dt)=>refresh(camera,step(dt));
  app.quay?.light?.decorate(group);
  app.scene?.add(group);
  for(const site of points){
    const obstacle=civicBarrier(app.barriers,site);
    const bay=plan.parking.get(site);
    if(bay)bay.barrier=obstacle??site.parkingBarrier;
  }
  if(app.camera)manager.update(app.camera);
  return manager;
}
