import {Group,InstancedMesh} from 'three';
import {limits} from '../light/quay.js';
import {seatSites} from './grade.js';
import {timedTap} from './flow.js';
export {civicTap} from './fountain.js';
import {createCycles} from '../cycles/index.js';
import {civicBarrier} from './sites.js';
import {catalogue} from './models.js';
import {civicPlan} from './place.js';
import {makePools,stream} from './batches.js';
export {civicFootprints,civicSeats,civicFrame,civicBarrier} from './sites.js';

// The low sun throws the access posts' shadows across the cycle lane
// beyond the moving close shadow map. Use the installed transforms and
// share the coarsest models with the quay's stationary depth pass.
// A bicycle may leave a rack at any time, so keep those fully dynamic.
function shadeLane(shadows,plan,library){
  const [left,right,near,far]=limits;
  for(const key of ['bollard','recycle']){
    const fixed=[];
    for(const bin of plan.bins)for(const {centre,parts} of bin.items){
      if(centre.x<left||centre.x>right||centre.z<near||centre.z>far)continue;
      for(const part of parts)if(part.key===key)fixed.push(part.mat);
    }
    if(!fixed.length)continue;
    const {geometry,material}=library[key].at(-1);
    const batch=new InstancedMesh(geometry,material,fixed.length);
    fixed.forEach((mat,i)=>batch.instanceMatrix.array.set(mat,i*16));
    batch.computeBoundingSphere();
    shadows.add(batch);
  }
}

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
  if(app.shadows)shadeLane(app.shadows,plan,library);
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
