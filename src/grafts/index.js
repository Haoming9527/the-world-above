import {farGrafts} from './distance.js';
import {group} from '../base/form.js';
import {palette,clearSections} from './common.js';
import {timberHall} from './shell.js';
import {workbench,bench} from './island.js';
import {desk,lectern} from './ledger.js';
import {service,wash} from './basin.js';
import {backArchive,store} from './storage.js';
import {espalier} from './trellis.js';
import {arrivals,trolley,sill} from './front.js';

export async function createGrafts(depot,m){
  const room=group(null,'The Grafting Room');
  const p=palette(depot,m);
  timberHall(room,p);
  workbench(room,p);
  desk(room,p,depot);
  service(room,p);
  backArchive(room,p);store(room,p);
  const stock=arrivals(room,p);
  espalier(room,p,stock);
  clearSections();
  const distant=farGrafts(p);
  const blocks=[
    [0,-5.238,5.998,.124],[0,-4.847,5.797,.657],
    ...[-1,1].flatMap(s=>[[s*2.915,-2.617,.168,5.118],[s*2.723,-.183,.36,.25]]),
    bench,lectern,wash,[2.397,-3.927,.831,1.038],trolley,sill
  ].map(a=>a.slice());
  function focus(id,label,target,eye,vertical,horizontal,radius,reach,sound='paper'){
    return {id:'grafts-'+id,label,point:target.slice(),radius,reach,sound,
      inspect:{target,eye,vertical,horizontal,back:'Step back'}};
  }
  const inspections=[
    focus('bench','Examine the pear cutting',[.207,.936,-2.143],[.232,1.493,-1.827],30,51,.253,1.65),
    focus('register','Read the roll of trees',[2.301,1.008,-2.266],[1.93,1.622,-2.266],26,39,.288,1.64)
  ];
  // Run after lighting and batching. Bring the benches forward in the
  // opaque depth order so a costly plaster or tile sample behind them
  // can be discarded before its surface and irradiance lookups.
  function order(){
    room.traverse(o=>{
      if(!o.isMesh||o.userData.depthOnly||o.material.transparent)return;
      const key=o.material.name;
      o.renderOrder=/plaster|soffit|terrazzo|limestone/.test(key)?2:
        /fumed|oak|walnut/.test(key)?1:0;
    });
  }
  return {room,distant,blocks,inspections,order,staff:[[-.66,0,-3.17,.10]],guest:[-1.33,0,-1.19,-.91]};
}
