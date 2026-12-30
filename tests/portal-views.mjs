import {schedules} from '../scripts/tracks/geometry.mjs';
import {toSHZ} from '../src/base/space.js';
export function portalViews(){
  const {portals,height}=schedules();
  const views={};
  for(const cut of portals.cuts){
    const t=cut.sign,p=toSHZ(portals.line.point(cut.mouth));
    const {x:s,y:z,z:u,w:v}=cut.axis;
    const yaw=Math.atan2(-u*t,-v*t);
    const tag=cut.id+(t>0?'West':'East');
    views[tag+'Exit']={pose:[[p.x-u*t*21,p.y+1.02,p.z-v*t*21],yaw,.07],hour:8.32};
    views[tag+'High']={pose:[[s+u*cut.curve.x*.5+v*17,height(s,z)+58,z+v*cut.curve.x*.5-u*17],Math.atan2(v,-u),-1.19],hour:12.52};
    views[tag+'Side']={pose:[[p.x+v*10,p.y+cut.crown+5,p.z-u*10],Math.atan2(v+u*t,-u+v*t),-.62],hour:17.51};
    views[tag+'Ramp']={pose:[[p.x-u*t*172,p.y+61,p.z-v*t*172],yaw,-.332],hour:17.63};
  }
  return views;
}
