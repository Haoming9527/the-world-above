// Use the same contracted ground storeys, door choice, age and planting
// schedule as the occupied city. No roof or façade randomness is advanced.
import {measure} from '../survey.mjs';
import {estate} from '../../../src/land/estate/plans.js';
import {trees,species} from '../../../src/land/estate/trees.js';
import {GROVE} from '../../../src/grove/index.js';
import {supportPlan} from '../../../src/sky/anchors.js';

const survey=measure({river:true}),homes=[],beds=[];
const nearby=(x,z)=>x>=-1390&&x<=1326&&z>=-1806&&z<=-210;
for(let i=0;i<survey.homeCount;i++){
  if(survey.excludes.has(i))continue;
  const p=survey.home(i);
  if(!nearby(p.x,p.z))continue;
  const a=estate(survey,i);
  const {x,z,sw,sd,yaw,w,d,kind,level,door,path,seed,use,h,higher,major,cluster,floors}=a;
  homes.push({i,x,z,sw,sd,yaw,w,d,kind,level,door,path,seed,use,h,higher,major,cluster,floors});
}
for(let j=0;j<trees.byteLength;j+=6){
  const x=trees.getInt16(j,true)/3,z=trees.getInt16(j+2,true)/3;
  if(!nearby(x,z))continue;
  const family=species[trees.getUint8(j+4)],size=trees.getUint8(j+5)/159;
  // Leave the whole shrub in soil. For a high canopy leave a tree pit
  // around the trunk. Mature planes can overhang the edge of the court.
  const crown=GROVE[family].radius*size;
  beds.push([x,z,family==='shrub'?crown+.32:.89+.124*crown]);
}
for(const {pair} of supportPlan(survey))for(const {x,z,r} of pair){
  if(nearby(x,z))beds.push([x,z,r+18]);
}
process.stdout.write(JSON.stringify({homes,beds}));
