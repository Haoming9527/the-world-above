import {stations,services} from '../railtime/names.js';

// Each row in the display atlas has one stable ordinal. The generator reads
// this same list. The last two rows work without a location or timetable.
const stops=Object.keys(stations);
export const boardLegend={
  stations:[...Object.values(stations),'Out of service','Aster Rail'],
  prefixes:['NEXT','NOW AT','LAST STOP','STAFF','WELCOME'],
  lines:[services.express,services.rim]
};
export const yard=3*16+14;
export const idle=4*16+15;

export function trainBanner(state){
  if(!state)return idle;
  if(state.phase==='shunt'||state.phase==='reverse')return yard;
  const atStop=state.station&&(state.terminal||(state.phase!=='closing'&&state.phase!=='ready'));
  const key=atStop?state.station:state.next;
  const i=stops.indexOf(key);
  if(i<0)return idle;
  return i+16*(atStop?(state.terminal?2:1):0);
}
