import {Vector3} from 'three';
import {toXYZ,WATER} from '../base/space.js';
import {createRailTime} from '../railtime/index.js';
import {createWays} from '../ways/index.js';
import {createTracks} from '../tracks/index.js';
import {createTransit} from '../transit/index.js';
import {createFlotilla} from '../flotilla/index.js';

// A single clock drives the public timetable, the passenger vehicles, their
// shadows, wakes and sound sources. Every source stays in world metres.
export async function connectRoutes(app){
  const {scene,depot,rig,land,clouds,shadows,renderer,view,time,world,ward}=app;
  const landMap=land.ground.uniforms.uLand.value;
  const quality=app.settings.tier;
  const railtime=app.railtime=createRailTime(land.network);
  // Track cuts alter the altitude shader for both the solar map and camera.
  // Wait for that vertex program before the street decals copy its uniforms.
  const tracks=await createTracks(app,railtime);
  const [ways,transit,fleet]=await Promise.all([
    createWays(app,ward.access),
    createTransit(depot,{uniforms:rig.uniforms,quality,shadows,landMap,clouds}),
    createFlotilla({scene,rig,renderer,survey:land.survey,river:view.river,clouds,shadows,landMap,quality,civic:app.quay.light.u})
  ]);
  scene.add(tracks.group,transit.group);
  Object.assign(app,{tracks,transit,fleet,ways});
  app.display.engines.push(ways,tracks,transit,fleet);
  const sources=[],hulls=fleet.vessels.map(v=>({kind:'boat',id:v.name,position:new Vector3(),speed:0}));
  const traffic=world.traffic={sources,update,pinned:null};
  for(const r of railtime.states)r.kind='rail';
  function update(camera){
    const size=[26,50,81,96][app.settings.tier];
    const cars=railtime.update(time.elapsed,camera,{maxCars:size,pinned:traffic.pinned});
    fleet.update(time.elapsed,camera);
    tracks.shade(cars);
    traffic.placeRider?.();
    tracks.update(camera);
    rig.inBore=tracks.stats.inBore||0;
    transit.update(camera,cars,railtime.states);
    sources.length=0;
    for(const state of railtime.states)if(camera.position.distanceToSquared(state.position)<620*620)sources.push(state);
    for(let i=0;i<hulls.length;i++){
      const r=hulls[i],v=fleet.vessels[i];
      toXYZ(v.s,WATER+1.775,v.z,r.position);
      r.speed=v.speed;
      if(camera.position.distanceToSquared(r.position)<210*210)sources.push(r);
    }
  }
  return traffic;
}

