// Extract the two garden walks from their existing third-metre survey.
// Committed tables are small enough to preload with the building plans.
import {readFileSync,writeFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';
const at=file=>new URL('../../../'+file,import.meta.url);
const source=readFileSync(at('public/estate/steps.bin'));
const cuts=readFileSync(at('public/estate/plots.bin'));
const tables={
  marina:[0,30],mill:[31,35],green:[36,42],grove:[43,58],training:[59,70],
  bridgeW:[71,78],bridgeE:[79,93],avenue:[94,105],yards:[106,114],elms:[115,119],
  slot:[120,126],bend:[127,148],workshop:[156,163],school:[164,173]
};
const pick=[3041,3042,3043,8750,8751,8752,8753,8754,11418,11419,11420,11421,11422,11423,
  14440,14441,14442,14941,14942,19204,19205,26227,26228,26229,34245,34246,
  30754,25074,25078,13917,16109,22292,30534,12180,14443,18055,30531,30535,18864,19206,19207,19208,22834,27685];
const list=[];
for(const [name,[start,end]] of Object.entries(tables)){
  const path=[];
  for(let i=start;i<=end;i++){
    const j=10*(38695+i),a=[source.readInt16LE(j+2),source.readInt16LE(j+4)];
    const b=[source.readInt16LE(j+6),source.readInt16LE(j+8)];
    assert.ok(source[j]===5||source[j]===6);
    if(i===start)path.push(a);
    else assert.deepEqual(path.at(-1),a);
    path.push(b);
  }
  list.push('  '+name+':'+JSON.stringify(path));
}
const lines=pick.map(id=>{
  const i=16+12*id;
  return '  '+id+':'+JSON.stringify(Array.from({length:4},(_,k)=>cuts.readInt16LE(i+2*k)));
});
const text='// Coordinates in thirds of metres along Aster’s band and axis.\n'+
  '// Survey ©swisstopo. Regenerate with scripts/estate/strand/survey.mjs.\n'+
  'export const trails={\n'+list.join(',\n')+'\n};\n'+
  'export const leases={\n'+lines.join(',\n')+'\n};\n';
const path=at('src/land/estate/yards/strand/traces.js');
if(process.argv.includes('--check'))assert.equal(text,readFileSync(path,'utf8'));
else writeFileSync(path,text);
console.log('walks',list.length,'wall sections',lines.length);
