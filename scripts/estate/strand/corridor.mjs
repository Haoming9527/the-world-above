// Run immediately after watch.mjs --links --inventory. The browser test
// also checks support, height changes and dynamic obstacles. This denser
// survey replays the static subset, sweeping 13 flank positions between
// the three lanes and reducing the stride to 4 cm.
import {district,pathDistance} from '../../../src/land/estate/yards/strand/plan.js';
import {Barriers} from '../../../src/controls/physics.js';
import {itinerary} from './links.mjs';
import {measure} from '../survey.mjs';
import {strict as assert} from 'node:assert';
import {readFileSync} from 'node:fs';
const survey=measure(),plan=district(survey);
const pits=plan.surface.filter(q=>q.kind===4);
const beds=plan.plots.map(({s,z,w,d,angle:a})=>({s,z,w,d,c:Math.cos(a),si:Math.sin(a),r:0}));
const obstructions=[],walls=new Barriers();
const sites=process.env.SITES;
let count=0;
if(sites){
 const {solids}=JSON.parse(readFileSync(sites));
 assert.ok(solids.length>300,'Expected river obstacle register');
 for(const p of solids){
   const r=p.r??Math.hypot(p.a,p.b);
   walls.put(p,r+.327);
 }
}
for(const [name,points] of itinerary(survey)){
 for(let i=1;i<points.length;i++){
  const [x,z]=points[i-1],[u,v]=points[i];
  const span=Math.hypot(x-u,z-v);
  if(span<.001)continue;
  const n=Math.ceil(span/.04),near=[...pits,...beds].filter(p=>Math.hypot(p.s-x,p.z-z)<8+span);
  const hits=new Set();
  let peak=0,at;
  for(let j=0;j<=n;j++){
   const t=j/n,s=x+(u-x)*t,b=z+(v-z)*t;
   if(name.startsWith('allotment'))for(const p of near){
    const limit=p.kind?.341:.594;
    if(pathDistance(p,s,b)<limit)hits.add(p);
   }
   if(!sites)continue;
   for(let k=-6;k<=6;k++){
     const r=.334*k/(6*span);
     const dx=s+(v-z)*r,dz=b-(u-x)*r;
     const p={x:dx,z:dz,y:survey.height(dx,dz)};
     walls.resolve(p);count++;
     const err=Math.hypot(p.x-dx,p.z-dz);
     if(err>peak){peak=err;at=[+dx.toFixed(4),+dz.toFixed(4),k]}
   }
  }
  if(peak>.0001)obstructions.push([name,i,...at,+peak.toFixed(4)]);
  for(const p of hits)obstructions.push([name,i,p.s.toFixed(3),p.z.toFixed(3),p.kind?'tree':'frame']);
 }
}
console.log('static register probes',count);
if(process.argv.includes('--check'))assert.deepEqual(obstructions,[]);
else console.log(obstructions);

