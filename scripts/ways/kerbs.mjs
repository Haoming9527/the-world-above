// Exhaustively visit the possible raised stones, including those that may
// be dropped later to fit steep terrain. Check their outer edges against
// the current entrances, public rights of way and parcel reservations.
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {C,L,clamp,wrap} from '../../src/base/space.js';
import {measure} from '../estate/survey.mjs';
import {estate} from '../../src/land/estate/plans.js';
import {lots} from '../../src/land/estate/lots.js';
import {indexStreets,apronEdges,cols,rows} from '../../src/ways/survey.js';
import {alignments} from '../../src/ways/alignment.js';
import {serviceTrails} from '../../src/sky/access.js';
import {supportPlan} from '../../src/sky/anchors.js';
import {vergeSites} from '../../src/ways/verges.js';
import {kerbRuns} from '../../src/ways/kerbs.js';

const survey=measure({river:true});
const occupied=lots(survey.homeCount);
for(let i=0;i<survey.homeCount;i++)if(!survey.excludes.has(i))occupied.add(estate(survey,i));
const parcel=occupied.finish();
const root=process.argv[2]??'public/estate';
const entry=key=>Uint8Array.from(readFileSync(resolve(root,key+'.bin'))).buffer;
if(existsSync(resolve(root,'plots.bin'))){
  const {readSites}=await import('../../src/land/estate/yards/grid.js');
  readSites(entry('plots'),survey,parcel,null,[]);
}
const file=path=>readFileSync(new URL('../../public/'+path,import.meta.url));
const bridges=JSON.parse(file('network/bridges.json'));
const aprons=apronEdges(alignments({bridges},survey.height)).concat(serviceTrails(supportPlan(survey)));
const raw=path=>Uint8Array.from(file(path)).buffer;
const map=indexStreets(raw('network/streets.bin'),aprons,entry('steps'),vergeSites);
const {clearance}=parcel;
const visit=kerbRuns(map,clearance);
const {xy,addresses}=map;
function offset(s,z,self){
  const i=Math.floor((s/C+.5)*cols)&511;
  const j=clamp(Math.floor((z/L+.5)*rows),0,rows-1);
  const h=addresses[j*cols+i],a=h&0xffffff,b=a+(h>>>24);
  let closest=Infinity;
  for(let k=a;k<b;k++){
    const rec=addresses[k],other=rec&1048575;
    if(other===self||(rec>>>28)>6)continue;
    const s0=wrap(s-xy[other*4],C),z0=z-xy[other*4+1];
    const ds=xy[other*4+2],dz=xy[other*4+3];
    const u=clamp((ds*s0+dz*z0)/(ds*ds+dz*dz),0,1);
    closest=Math.min(closest,Math.sqrt((s0-u*ds)**2+(z0-u*dz)**2)-.05*((rec>>>20)&255));
  }
  return closest;
}

let total=0,tapers=0,apron=Infinity,link=Infinity,probes=0;
const examples=[];
const affected=new Set();
const span=108;
for(let t=-Math.floor(L/2/span);t<=Math.ceil(L/2/span);t++)
  for(let s=-Math.floor(C/2/span);s<=Math.ceil(C/2/span);s++){
    visit(s*span,t*span,span*.765,(x,z,tx,tz,lo,hi,index)=>{
      if(Math.round(x/span)!==s||Math.round(z/span)!==t)return;
      assert.ok(x< -224||x>174||z< -132||z>152);
      total++;tapers+=lo||hi?1:0;
      affected.add(index);
      for(let j=-4;j<=4;j++)for(let k=-1;k<=1;k+=2){
        const a=x+j*tx*.1083-k*tz*.068,b=z+j*tz*.1083+k*tx*.068;
        const wall=clearance(a,b);
        const path=offset(a,b,index);
        probes++;
        apron=Math.min(apron,wall);
        link=Math.min(link,path);
        if((wall<.23||path<.39999)&&examples.length<6)examples.push({a,b,index,wall,path});
      }
    });
  }
console.log({total,tapers,apron,link,probes,segments:affected.size,examples});
assert.ok(total>120000&&tapers>3000);
assert.ok(apron>=.23&&link>.39999);

