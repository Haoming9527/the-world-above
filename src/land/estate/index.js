import {diffuse} from './diffuse.js';
import * as T from 'three';
import {R,rng} from '../../base/space.js';
import {trees,species} from './trees.js';
import {nursery} from './crowns.js';
import {gardensAtTheBend} from './yards/bend.js';
import {trainedStock} from '../../grove/avenue.js';
import {horizons} from './horizon.js';
import {corePlans} from './cores.js';
import {Blocks} from './blocks.js';
import {lots,attachAprons} from './lots.js';
import {near} from './near.js';
import {palette} from './shade.js';
import {estate} from './plans.js';
import {lowRise,highRise} from './landmarks.js';
export {estate} from './plans.js';

// Walking sweeps use intrinsic coordinates. Project the two tangent axes
// back to the unrolled chart, then include the outer lining of each bay.
function fence(barriers,a){
  if(!barriers)return;
  const c=Math.cos(a.yaw),s=Math.sin(a.yaw),k=R/(R-a.level)-1;
  const W=a.sw+.356,D=a.sd+.356;
  const dw=W*(1+c*c*k)+D*Math.abs(s*c*k),dd=D*(1+s*s*k)+W*Math.abs(s*c*k);
  barriers.box(a.x,a.z,dw,dd,a.level-a.stone,a.level+a.h,a.yaw);
}

export function settlements(scene,survey,ground,quality,barriers,exclude=null){
  const group=new T.Group(),parts=new Blocks();
  group.name='Thirty-six thousand leases';scene.add(group);
  const stats={built:0,towers:0,flats:0,gardens:0,connected:0};
  const high=[],courts=[],sites=lots(survey.homeCount);
  for(let i=0;i<survey.homeCount;i++){
    if(exclude?.has(i))continue;
    const a=estate(survey,i);
    parts.site(a.x,a.level,a.z,a.yaw,a.seed);
    if(a.higher){
      stats.towers++;high.push(a);
      highRise(parts,a);
    }else{
      lowRise(parts,a);
      if(a.orchard?.length)courts.push(a);
      if(a.floors>3)stats.flats++;
    }
    if(a.path)stats.connected++;
    sites.add(a);fence(barriers,a);
    stats.built++;
  }
  const cores=corePlans(parts,high,survey.homeCount);
  const parcel=sites.finish(cores.data);
  stats.reflectedCores=cores.sections;
  parcel.horizon=horizons(parcel);
  stats.indexBytes=parcel.bytes;
  stats.horizonBytes=parcel.horizon.byteLength;stats.maxCell=parcel.max;
  attachAprons(ground,parcel);
  const transfer=diffuse(ground,parcel,trees,species,stats,quality);
  const uniforms={...ground.uniforms,...parcel.u};
  const coatings=palette(uniforms);
  let close,installed;
  const roofline={residents:[]};
  const pool=parts.finish(coatings,group,parcel.horizon);
  return {group,high,pool,stats,parcel,roofline,lightGround:transfer.refresh,
    bind(depot,windows){
      coatings.bind?.(depot,windows);
      if(!close&&depot?.field&&windows){
        close=near(survey,parcel,group,uniforms,depot,windows,stats);
        roofline.residents=close.rank;
      }
    },
    plant(woods){
      if(!woods?.plant||installed===woods)return;
      installed=woods;
      const random=rng(754317);
      stats.gardens=0;
      for(let j=0;j<trees.byteLength;j+=6){
        const s=trees.getInt16(j,true)/3,z=trees.getInt16(j+2,true)/3;
        const family=species[trees.getUint8(j+4)],size=trees.getUint8(j+5)/159;
        if(parcel.clearance(s,z)<.19){transfer.reject(j);continue;}
        woods.plant(family,s,z,{size,theta:random(-Math.PI,Math.PI),shade:random(.72,1.027),variant:trainedStock(family,s,z,size)});
        stats.gardens++;
      }
      stats.roofPlantings=nursery(high,woods)+nursery(courts,woods);
      stats.banks=gardensAtTheBend(woods);
    },
    setQuality(n){quality=n},
    update(camera){pool.update(camera.position,quality,camera);close?.update(camera.position,quality)}
  };
}

