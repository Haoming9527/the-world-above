import {district,pathDistance} from '../../../src/land/estate/yards/strand/plan.js';
import {placeCourts} from '../../../src/land/estate/yards/strand/courts.js';
import {civicFrame,civicFootprints} from '../../../src/civic/sites.js';
import {footing} from '../../../src/civic/grade.js';
import {measure} from '../survey.mjs';
import {itinerary} from './links.mjs';
import {strict as assert} from 'node:assert';

export function samples(survey=measure(),plan=district(survey)){
 const court=placeCourts(survey,plan),{places,parasols}=court;
 const bed=plan.surface.filter(q=>q.kind===4),run=plan.surface.filter(q=>q.kind<=3);
 const walk=[];
 for(const [name,points] of itinerary(survey)){
  for(let i=1;i<points.length;i++){
   const [x,z]=points[i-1],[s,v]=points[i];
   const n=Math.max(1,Math.ceil(Math.hypot(x-s,z-v)/.143));
   for(let j=0;j<=n;j++)walk.push([x+(s-x)*j/n,z+(v-z)*j/n]);
  }
 }
 function read(x,z,p){p[0]=survey.height(x,z)}
 function frame(site){
  const {w=0,d=0}=site;
  const [width,depth]=civicFootprints[site.kind]??[w,d];
  return {...site,w:width,d:depth,r:0,c:Math.cos(site.yaw),si:Math.sin(site.yaw)};
 }
 const boxes=places.map(frame);
 const figures=plan.figures.map(q=>frame({s:q.x,z:q.z,w:q.w,d:q.d+.19,yaw:q.a,open:q.door}));
 function fit(site,i){
  const p=civicFrame(site),dimensions=frame(site);
  const {s,z,w,d}=dimensions;
  const top=footing(site,p,read),gradient=Math.hypot(top.slopeX,top.slopeZ);
  let holes=1e4,wall=1e4,edge=-1e4,shoulder=1e3,shade=1e4;
  const around=q=>Math.abs(q.s-s)<16+q.w*.57&&Math.abs(q.z-z)<16+q.d*.57;
  const near=[...figures.filter(q=>!q.open),...boxes.filter((q,j)=>j!==i)].filter(around);
  const stones=run.filter(around),roots=bed.filter(around);
  for(const x of [-.5,0,.5])for(const b of [-.5,0,.5]){
   const {x:u,z:v}=p.intrinsic(x*w,0,b*d);
   let seal=1e3;
   for(const q of stones)seal=Math.min(seal,pathDistance(q,u,v));
   edge=Math.max(edge,seal);
   for(const q of roots)holes=Math.min(holes,pathDistance(q,u,v));
   for(const q of near)wall=Math.min(wall,pathDistance(q,u,v));
  }
  for(const [x,z] of walk){
    if(Math.abs(x-s)>5||Math.abs(z-site.z)>5)continue;
    shoulder=Math.min(shoulder,pathDistance(dimensions,x,z));
  }
  for(const q of parasols)shade=Math.min(shade,pathDistance(dimensions,q.s,q.z)-.292);
  return {gradient,shim:top.shim,holes,wall,edge,shoulder,shade};
 }
 return {plan,places,parasols,fit};
}
const run=import.meta.url.endsWith('/clearance.mjs')&&process.argv[1].endsWith('/clearance.mjs');
if(run){
 const {fit,places}=samples(),strict=process.argv.includes('--check');
 for(let i=0;i<places.length;i++){
  const o=places[i],q=fit(o,i);
  if(strict){
    assert.ok(q.gradient<.035&&q.shim<.013,'grade '+i+' '+JSON.stringify(q));
    assert.ok(q.wall>.1&&q.holes>.08&&q.edge<-.078&&q.shade>.025,'beam '+i+' '+JSON.stringify(q));
    assert.ok(q.shoulder>.624,'path '+i+' '+JSON.stringify(q));
  }else console.log(i,o.kind,Object.values(q).map(v=>v.toFixed(3)).join(' '));
 }
}
