// Read the same surveyed bank, parcels, courtyards, shoulders, trees and
// bridge approach lines used by the public walk. Only this side of the
// Library and Garden bridges is relevant to the planting reservation.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {measure} from '../survey.mjs';
import {lots} from '../../../src/land/estate/lots.js';
import {readSites} from '../../../src/land/estate/yards/grid.js';
import {estate} from '../../../src/land/estate/plans.js';
import {trees,species} from '../../../src/land/estate/trees.js';
import {indexStreets,streetAt} from '../../../src/ways/survey.js';
import {vergeSites} from '../../../src/ways/verges.js';
import {GROVE} from '../../../src/grove/index.js';
import {readPlan,plot,NX,DX,DZ,NZ} from '../../../src/forest/plan.js';
import {alignments,bearings} from '../../../src/ways/alignment.js';
import {WATER} from '../../../src/base/space.js';

const file=p=>readFileSync(new URL('../../../public/'+p,import.meta.url));
const raw=p=>new Uint8Array(file(p)).buffer;
export const clip=(s,z)=>s>=-640&&s< -80&&z>=-1530&&z<=-401;
export function reach(){
  const survey=measure({river:true});
  const lotsTable=lots(survey.homeCount);
  for(let i=0;i<survey.homeCount;i++)if(!survey.excludes.has(i))lotsTable.add(estate(survey,i));
  const parcel=lotsTable.finish();
  const courts=readSites(raw('estate/plots.bin'),survey,parcel,null,[]);
  const stems=[],fixed=[];
  for(let j=0;j<trees.byteLength;j+=6){
    const s=trees.getInt16(j,true)/3,z=trees.getInt16(j+2,true)/3;
    if(!clip(s,z)||parcel.clearance(s,z)<.19)continue;
    const name=species[trees.getUint8(j+4)],size=trees.getUint8(j+5)/159;
    const g=GROVE[name];
    stems.push({s,z,name,r:g.radius*size,trunk:g.trunk*size});
  }
  const roots=readPlan(gunzipSync(file('forest/plots.bin')));
  for(let x=(NX*.5-650/DX)|0;x<NX*.5;x++){
    for(let y=(NZ*.5-1560/DZ)|0;y<NZ*.5-392/DZ;y++){
      const i=x+NX*y;
      if(!roots[i])continue;
      const p=plot(i,roots[i]);
      if(clip(p.s,p.z))stems.push({s:p.s,z:p.z,name:'wood',r:p.radius,trunk:.5});
    }
  }
  for(let j=0;j<vergeSites.length;j+=4){
    const s=vergeSites[j]*.25,z=vergeSites[j+1]*.25,id=vergeSites[j+3];
    if(!clip(s,z))continue;
    const tree=id>=3;
    (tree?stems:fixed).push({s,z,r:tree?6.25:.38,trunk:tree?.4:.38,name:tree?'avenue':'lamp'});
  }
  const streets=raw('network/streets.bin'),steps=raw('estate/steps.bin');
  const roads=indexStreets(streets,[],steps);
  const bridges=JSON.parse(file('network/bridges.json')).filter(b=>b.id==='library'||b.id==='gardens');
  const routes=alignments({bridges},survey.height);
  const columns=routes.flatMap(r=>bearings(r).map(u=>({s:r.S(u),z:r.Z(u),r:r.radius})));
  const {height}=survey;
  function edge(z,level=WATER){
    let a=-604,b=-34;
    // The channel turns back on itself. Find the first wet sample
    // to stay on the west face as the reach narrows under the bridge.
    for(let s=a;s<b;s+=24)if(height(s,z)<level){b=s;break;}
    if(b===-34)throw Error('Missing waterline at '+z);
    a=b-24;
    for(let i=0;i<22;i++){
      const m=(a+b)*.5;
      if(height(m,z)>level)a=m;else b=m;
    }
    return (a+b)*.5;
  }
  return {survey,parcel,courts,roots,stems,fixed,roads,routes,columns,height,edge,street:(s,z,r)=>streetAt(roads,s,z,r)};
}
