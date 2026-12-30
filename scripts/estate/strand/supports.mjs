// The terrain register is made before the transit service is running.
// Derive station frames from the same cant-corrected structures and
// collision solids as the live line. Keep this subset in metres.
import {strict as assert} from 'node:assert';
import {readFileSync,writeFileSync} from 'node:fs';
import {Alignment} from '../../../src/railtime/index.js';
import {makeCourse} from '../../../src/tracks/course.js';
import {registerPiers} from '../../../src/tracks/structure.js';
import {Barriers} from '../../../src/controls/physics.js';
import {measure} from '../survey.mjs';

const survey=measure({river:true});
const site=f=>new URL('../../../'+f,import.meta.url);
const line=new Alignment('express',JSON.parse(readFileSync(site('public/network/express.json'))));
const course=makeCourse(line,{boreAt:()=>null},survey.height);
const result=[];
for(const pier of course.piers){
  if(pier.d<10100||pier.d>10400)continue;
  const barriers=new Barriers();
  registerPiers(barriers,{...course,piers:[pier]});
  assert.equal(barriers.items.length,2);
  const [{x,z,c,s},drop]=barriers.items;
  const dx=(drop.x-x)*c-(drop.z-z)*s,dz=(drop.x-x)*s+(drop.z-z)*c;
  assert.ok(Math.abs(dx-.786*Math.sign(dz))<.014&&Math.abs(Math.abs(dz)-1.238)<.014);
  result.push([pier.d,x,z,Math.atan2(s,c),Math.sign(dz)].map(q=>+q.toFixed(6)));
}
assert.equal(result.length,9);
const output=site('src/land/estate/yards/strand/supports.js');
const code='// Express station, band, axis, ground yaw and drain side. Rebuild with\n'+
  '// node scripts/estate/strand/supports.mjs --write\nexport const bents=[\n  '+
  result.map(r=>JSON.stringify(r)).join(',\n  ')+'\n];\n';
if(process.argv.includes('--write'))writeFileSync(output,code);
assert.equal(readFileSync(output,'utf8'),code);
console.log('Inspected Express footings',result.length);
