import {queueBinary} from '../../../base/binary.js';
import {unpack} from '../../../base/unpack.js';
import {attachBasin} from './strand/basin.js';
import {servicePath as cutting} from './service.js';
import {makeStrand} from './strand/index.js';
import {settlements as town} from '../index.js';
import {register} from './show.js';
import {envelope} from './course.js';
import {readSites} from './grid.js';
import {courtyards} from './ground.js';
export {estate} from '../plans.js';

export function settlements(scene,survey,ground,quality,barriers,excluded){
  const base=town(scene,survey,ground,quality,barriers,excluded);
  const {parcel,group,stats}=base;
  const attach=courtyards(ground);
  const river=makeStrand(survey,ground);
  const amenities=[];
  const gardens=register(group,survey,ground,stats);
  let bound=false;
  return {...base,amenities,strand:river.strand,
    servicePath:cutting,
    bind(depot,windows){
      base.bind(depot,windows);
      if(bound||!depot?.manager)return;
      bound=true;
      let data,light;
      const finish=()=>{
        if(!data||!light)return;
        const field=attachBasin(river.atlas,light);
        const grid=readSites(river.gateways(data),survey,parcel,barriers,amenities,field);
        data=null;light=null;
        // The local inventory ends with the 24 amenities on the North
        // Strand. Preserve true site identity for seats and shadows.
        for(const p of [...amenities.slice(3400),...river.places]){
          if(p.z< -278&&p.kind!=='fountain'&&p.kind!=='cart')p.sightline=573;
        }
        amenities.push(...river.places);
        attach(grid);gardens.init(grid,depot);
        stats.courts=grid.stats;
        parcel.court=id=>id<0||id>=grid.stats.padCount?null:
          envelope(grid,grid.stats.edgeCount+id,survey);
      };
      queueBinary(depot.manager,'/estate/plots.bin',bytes=>{data=bytes;finish()});
      queueBinary(depot.manager,'/estate/basin.bin',async bytes=>{light=await unpack(bytes);finish()});
    },
    setQuality(n){quality=n;base.setQuality(n)},
    update(camera){
      base.update(camera);river.update(camera,quality);
      gardens.update(camera.position,quality,base.roofline.residents);
    }
  };
}
