import fs from 'node:fs';
import {ground,plan,sector,rect,segment,readBarriers} from './site-grid.mjs';
import {R,C,TAU,wrap,clamp} from '../../src/base/space.js';

const barriers=readBarriers(process.argv[2]);
const step=TAU/24;

const bearing=a=>Math.round((a+TAU)/step)%24;
function closest(f,line){
  const m=1-f.h/R,x=wrap(line.x-f.x,C),z=line.z-f.z;
  const t=clamp(-(x*line.dx*m*m+z*line.dz)/Math.max(.0001,(line.dx*m)**2+line.dz**2),0,1);
  const dx=(x+line.dx*t)*m,dz=z+line.dz*t;
  const length=Math.hypot(dx,dz),frac=1-Math.max(.0,line.r-.18)/length;
  return {x:f.x+frac*dx/m,z:f.z+frac*dz,d:length-line.r,tag:line.type};
}

function corridor(zone,f,friend,end,paired){
  const dx=wrap(end.x-f.x,C),dz=end.z-f.z;
  const m=1-f.h/R,d=Math.hypot(dx*m,dz);
  if(d>165)return;
  
  const near=(o,r)=>segment(o.x,o.z,{x:f.x,z:f.z,dx,dz,r:r??0})<22;
  const trees=zone.tree.filter(o=>near(o,o.trunk));
  const obstacles=zone.home.filter(o=>near(o,o.r??Math.hypot(o.a,o.b)));
  const poles=zone.street.filter(o=>o.type>=7&&near(o,.51));
  const axis=Math.atan2(dx*m,dz);
  let best;
  function path(bend){
    const mid={x:f.x+dx*.48+Math.cos(axis)*bend/m,z:f.z+dz*.48-Math.sin(axis)*bend};
    const target=bend?mid:end;
    const az=Math.atan2((target.x-f.x)*m,target.z-f.z);
    const front=(f.r+.21);
    const first={x:f.x+Math.sin(az)*front/m,z:f.z+Math.cos(az)*front};
    const take=bend?[mid,end]:[end];
    let length=0,climb=0,grade=0;
    let prev=first,y=ground(first.x,first.z);
    for(const dest of take){
      const ux=dest.x-prev.x,uz=dest.z-prev.z;
      const run=Math.hypot(ux*m,uz),steps=Math.max(2,Math.ceil(run/.78));
      if(run<.55)return;
      length+=run;
      for(let i=0;i<=steps;i++){
        const x=prev.x+ux*i/steps,z=prev.z+uz*i/steps,h=ground(x,z);
        const slope=Math.abs(y-h)*steps/run;
        if(h< -1.52||slope>.295)return;
        grade=Math.max(grade,slope);climb+=Math.abs(h-y);
        y=h;
        if(!paired&&Math.hypot(wrap(x-friend.x,C)*m,z-friend.z)<friend.r+.91)return;
        for(const t of trees)if(Math.hypot(wrap(x-t.x,C)*m,z-t.z)<t.trunk+1.04)return;
        for(const p of poles)if(Math.hypot(wrap(x-p.x,C)*m,z-p.z)<1.18)return;
        for(const o of obstacles)if(o.low<h+2.47&&o.high>h-.19&&rect(x,z,o)*m<1.14)return;
        for(const o of zone.rail)if(segment(x,z,o)*m<.94)return;
      }
      prev=dest;
    }
    const access=bearing(az);
    const gateY=ground(f.x+Math.sin(access*step)*f.r/m,f.z+Math.cos(access*step)*f.r);
    const ladder=f.level-gateY<3.06?access:f.preferred;
    const walk=f.r*Math.abs(wrap(ladder*step-az,TAU));
    const cost=length+1.91*climb+walk*.43+Math.max(0.,grade-.16)*64+Math.abs(bend)*.23;
    if(!best||cost<best.cost)best={first,ladder,take,cost,length,grade,paired};
  }
  path(0);
  if(!best&&d-f.r>8){
    const max=Math.min(12,(d-f.r)*.42);
    for(let w=1.75;w<=max;w+=2)for(const sign of [-1,1])path(w*sign);
  }
  return best;
}
function direct(zone,f,friend){
  const ends=zone.street.filter(o=>o.type<4||o.type===6).map(o=>closest(f,o)).filter(o=>o.d<164).sort((a,b)=>a.d-b.d);
  let winner;
  for(const e of ends.slice(0,24)){
    if(winner&&winner.cost<e.d-f.r-2)break;
    const route=corridor(zone,f,friend,e,false);
    if(route&&(!winner||route.cost<winner.cost))winner=route;
  }
  return winner;
}
function pairLink(zone,f,friend){
  const m=1-friend.h/R;
  const dx=wrap(f.x-friend.x,C),dz=f.z-friend.z;
  const q=(friend.r+.21)/Math.hypot(dx*m,dz);
  return corridor(zone,f,friend,{x:friend.x+dx*q,z:friend.z+dz*q},true);
}
const paths=[],entries=[];
for(const {s,z,pair,code} of plan){
  const zone=sector(s,z,238,barriers);
  const routes=pair.map((f,i)=>direct(zone,f,pair[1-i]));
  const cheap=routes[0]&&(!routes[1]||routes[0].cost<routes[1].cost)?0:1;
  const j=1-cheap;
  const link=pairLink(zone,pair[j],pair[cheap]);
  if(link&&(!routes[j]||link.cost+11<routes[j].cost))routes[j]=link;
  for(const [i,f] of pair.entries()){
    const o=routes[i];
    if(!o){console.log('Isolated',f.code);entries.push([f.preferred]);continue}
    paths.push(o);
    const coords=[o.ladder];
    for(const pt of [o.first,...o.take]){
      coords.push(+wrap(pt.x-f.x,C).toFixed(2),+(pt.z-f.z).toFixed(2));
    }
    entries.push(coords);
  }
}
const paired=paths.filter(p=>p.paired).length;
console.log({routes:paths.length,direct:paths.length-paired,paired,length:paths.reduce((s,p)=>s+p.length,0),steepest:Math.max(...paths.map(p=>p.grade))});
const body=plan.map(({code},i)=>'  // '+code+'\n  '+JSON.stringify(entries[2*i])+', '+JSON.stringify(entries[2*i+1])+',').join('\n');
const script='// Ladder bearing in 15 degree steps, then the service trail offsets in metres.\n// Rebuild from the occupied ground and lane register with scripts/sky/paths.mjs.\nexport const approaches=[\n'+body+'\n];\n';
if(process.argv[3])fs.writeFileSync(process.argv[3],script);

