// Circular keep-outs for orchard.py. Keep the original planting reservation from
// the forest schedule, including every sapling and every avenue tree.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {plot,readPlan,species} from '../../src/forest/plan.js';
import {GROVE} from '../../src/grove/index.js';
import {supportPlan} from '../../src/sky/anchors.js';
import {serviceTrails} from '../../src/sky/access.js';
import {measure} from './survey.mjs';

const trees=readPlan(gunzipSync(readFileSync(new URL('../../public/forest/plots.bin',import.meta.url))));
const row={},data=[];
for(let i=0;i<trees.length;i++)if(trees[i]){
  plot(i,trees[i],row);
  data.push(row.s,row.z,row.w*GROVE[species[row.kind]].radius);
}
const supports=supportPlan(measure());
for(const {pair} of supports)for(const {x,z,r} of pair)data.push(x,z,r+18);
for(const [x,z,u,v,width] of serviceTrails(supports)){
  const n=Math.ceil(Math.hypot(u-x,v-z)*.5);
  for(let i=0;i<n;i++)data.push(x+(u-x)*i/n,z+(v-z)*i/n,width*.05+1.5);
}
process.stdout.write(new Uint8Array(new Float32Array(data).buffer));
