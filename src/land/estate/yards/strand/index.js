import {placeCourts,regulars} from './courts.js';
import {arcades} from './houses.js';
import {district,gateways,pathDistance} from './plan.js';
import {layStones} from './field.js';

export function makeStrand(survey,ground){
  const plan=district(survey);
  const courts=placeCourts(survey,plan);
  const atlas=layStones(ground,plan);
  const stats={shapes:plan.surface.length,refs:atlas.refs,peak:atlas.max,
    cells:atlas.count,bytes:atlas.memory*4,shadowReferences:atlas.shadows};
  let shop;
  const exclude=[];
  function strand(app){
    if(shop)return exclude;
    atlas.stone.bind(app.depot);
    const {access}=app.ward;
    for(const row of plan.surface){
      const {s,z,w,d,c,si,kind,yaw}=row;
      if(kind>5)continue;
      const a=.5*(w*Math.abs(c)+d*Math.abs(si)),b=.5*(w*Math.abs(si)+d*Math.abs(c));
      const floor=(x,z)=>pathDistance(row,x,z)<0?survey.height(x,z):-Infinity;
      if(kind<=3)access.register(s-a,s+a,z-b,z+b,floor,s<0?'Mill garden':'The long walk',kind===2.5?'gravel':kind===3?'concrete':'tile',0);
      exclude.push({s,z,width:w,depth:d,angle:yaw,pad:.051});
    }
    regulars(app,courts);
    shop=arcades(app,plan,courts,atlas.pump);
    atlas.pump=null;
    exclude.push(...shop.conduit.exclude);
    app.land.city.conduit=shop.conduit;
    stats.parts=shop.count+shop.plant.count;
    stats.calls=shop.parts.length+shop.plant.parts.length;
    stats.fixtures=shop.lightCount+shop.plant.lightCount;
    app.land.city.riverFront={stats,plan,courts};
    return exclude;
  }
  const update=(camera,n)=>{shop?.setQuality(n);shop?.update(camera);shop?.detailUpdate(camera,n)};
  return {strand,atlas,gateways,update,places:courts.places};
}
