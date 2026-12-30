import * as T from 'three';
import {homeTransfers} from './return.js';
import {HOME} from '../base/space.js';
import {terrainView} from '../land/visible.js';
import {apartmentView} from './apertures.js';
import {roomMask} from './room-mask.js';

// The opaque shell of 17D has exactly two openings. Cull the exterior
// only for the visitor's own view. The mirror and sky probes use their own
// visibility tests and have already captured their own perspective.
export function threshold(app){
  const {camera,home,land,sun,time,renderer}=app;
  const maskRoom=roomMask(app);
  const sight=apartmentView(app);
  const transfer=homeTransfers(app);
  const hills=terrainView(land,camera,app.view.target,renderer.capabilities.reversedDepthBuffer);
  const updateOrder=(g,n=20)=>g.traverse(o=>{
    if(o.isGroup)o.renderOrder=n;
    if(o.isMesh&&!o.material.transparent)o.renderOrder=Math.max(n,o.renderOrder);
  });
  updateOrder(land.city.group,24);
  updateOrder(land.ground.group,27);
  updateOrder(land.ceiling.sky,30);
  const stats={enclosed:false,windows:true,entry:false,apartment:true};
  let last=-100,snapshot=-100,hour=-100;
  const previous=new T.Vector3();
  function residency(){
    const p=camera.position;
    const close=Math.max(Math.abs(p.x),Math.abs(p.z),Math.abs(p.y-HOME));
    // When seen from the public gallery the apartment is reachable only
    // through the entrance. A narrow shell remains visible to aerial views.
    home.room.visible=close<221;
    transfer?.(close);
    sight.track();
    stats.apartment=home.room.visible;
    stats.enclosed=false;
    return stats;
  }
  function predraw(){
    maskRoom.restrict(stats);
    if(!stats.enclosed)hills.apply(sight.begin());
    const mask=renderer.shadowMap;
    mask.autoUpdate=false;
    const s=home.state;
    const dt=time.elapsed-last;
    const turning=app.settings.freeze||dt<0||Math.abs(time.hour-hour)>.0009;
    const dark=app.rig.uniforms.uFlux.value.r<.0003;
    const change=s.slide+2*s.bath+3*s.front+5*s.gather;
    const moving=previous.distanceToSquared(sun.key.target.position)>1e-7;
    const rate=app.settings.tier>1?1/27:1/20;
    if(!sun.key.shadow.map||turning||!dark&&(moving||dt>=rate||Math.abs(snapshot-change)>.00001)){
      mask.needsUpdate=true;last=time.elapsed;hour=time.hour;snapshot=change;
      previous.copy(sun.key.target.position);
    }
  }
  function restore(){
    sight.restore();hills.restore();maskRoom.restore();renderer.shadowMap.autoUpdate=true;
  }
  return {residency,predraw,restore,stats,hills,sight};
}
