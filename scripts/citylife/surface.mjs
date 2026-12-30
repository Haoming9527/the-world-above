// Local rig for the offline crowd sweep. Use the same variable grades
// as the live crossing, including the straight chord of the ferry ramp.
import {ground,station,S,HALF,SOUTH,LENGTH} from '../../src/fold/route.js';
import {apronWidth,landingHeight} from '../../src/fold/landing.js';
import {measure} from '../estate/survey.mjs';
import {ramp,FLOOR,INBOARD,FLOAT,A,B,stair,descent} from '../../src/harbour/plan.js';
import {brow} from '../../src/harbour/ramp.js';
import {COURT} from '../../src/quay/address.js';
const {cross}=brow();
let land;
export function deckHeight(x,z){
  const t=station(z);
  if(z<SOUTH&&t<=LENGTH&&Math.abs(x-S)<HALF+.04)return ground(t,x-S);
  if(z<FLOAT){
    land??=measure({river:true});
    if(t>LENGTH&&t<=218&&Math.abs(x-S)<=apronWidth(t))return landingHeight(land.height,t,x-S);
    return land.height(x,z);
  }
  if(z<=INBOARD&&x>=A&&x<=B)return FLOOR;
  if(z>=ramp.c&&z<=ramp.d&&x>=ramp.f&&x<ramp.b)return x<ramp.a?FLOOR:cross(x);
  if(x>=stair.a&&x<=stair.b&&z<stair.z0&&z>=INBOARD)return descent(x,z);
  return COURT;
}
