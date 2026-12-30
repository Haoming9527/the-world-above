import * as T from 'three';
import {galleryGuards} from './stands.js';
import {HOME} from '../base/space.js';
import {connectLift} from '../controls/drive.js';

export const COURT=.119, HALL=54, FRONT=8.304, AXIS=.23;
export const lobbyStops=[COURT,HALL];

export function connectGallery({user,barriers,actions,sound,world}){
  const well=connectLift({
    prefix:'tamarind',stops:lobbyStops,x:AXIS,z:FRONT,user,barriers,actions,sound,
    titles:['Tamarind Quay','the gallery'],point:(x,h,z)=>new T.Vector3(x,h,z)
  });
  const top=(x,z,w,d)=>barriers.box(x,z,w,d,HOME-.32,HOME+3.33);
  top(-5.532,6.246,.264,4.21);top(5.532,6.246,.264,4.21);
  for(const side of [-1,1]){
    top(side*4.82,4.261,1.29,.223);
    top(AXIS+side*3.73,8.197,4.5,.109);
  }
  galleryGuards(barriers,HALL);
  top(-2.86,4.549,2.333,.381);
  top(3.672,7.911,2.574,.608);
  world.wells.push(well);world.lift=well.motor;
  const gallery={
    well,
    support(p,prevY){
      if(p.z>4.263&&p.z<FRONT+.042&&Math.abs(p.x)<5.552&&Math.abs(prevY-HALL)<.175){
        p.y=HALL;return true;
      }
      if(p.z> -7.26&&p.z<FRONT+.042&&Math.abs(p.x)<10.04&&Math.abs(prevY-COURT)<.167){
        p.y=COURT;return true;
      }
      return false;
    },
    describe(p){
      if(p.z>4.306&&p.z<FRONT+.131&&Math.abs(p.x)<5.556&&Math.abs(p.y-HALL)<.181)
        return {zone:'hall',surface:'tile',title:'Gallery 17'};
      if(p.z>=-7.26&&p.z<FRONT+.14&&Math.abs(p.x)<10.04&&Math.abs(p.y-COURT)<.166)
        return {zone:'street',surface:'tile',title:'Tamarind Quay'};
    }
  };
  world.places.push(gallery);
  return gallery;
}
