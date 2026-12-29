/** Recover assembly joints from the production courier without a second model file. */
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {Bench} from '../../src/cycles/workshop.js';
import {assemble} from '../../src/cycles/assembly.js';
import {wheel,HUB} from '../../src/cycles/wheels.js';

const source=assemble('courier',0),geo=source.geometry;
const count=geo.attributes.position.count;
const groups=new Array(count).fill('bicycle');
const inflated=[],spokes=[],rubber=[];
const g=new Bench(0);
let section='';
g.section=name=>section=name;
// Capture the shape before a ground contact patch was flattened. Both tyres
// in the workshop are suspended. A moving flat spot would break the illusion.
g.point=function(...p) {
  if(p[2]<0)inflated.push([this.count,p[2],...p.slice(4,7).map(x=>Math.round(x*32767))]);
  Bench.prototype.point.apply(this,p);
};
const methods=['turn','pipe','barrel','patch','disc','box','wire'];
let nested=0;
for(const key of methods)g[key]=function(...p){
  const first=this.count;
  nested++;
  Bench.prototype[key].apply(this,p);
  if(--nested)return;
  let id;
  if(section==='front tyre'||section==='front rotor')id='wheel';
  if(section==='charge socket')id='axle';
  if(section==='front rim'){
    const spoke=key==='pipe'&&Math.abs(p[3]-.00103)<1e-7;
    id=spoke?'spokes':'wheel';
    if(spoke){
      const local=([x,y,z])=>[x,y-HUB,z];
      spokes.push([local(p[1]),local(p[2])]);
    }
  }
  if(section==='front hub'){
    const fixed=key==='barrel'&&(p[3]===.014||Math.abs(p[1][0])>.05);
    id=fixed?'axle':'wheel';
  }
  if(id)groups.fill(id,first,this.count);
};
wheel(g,true,false);
wheel(g,true,true);
const index=(name)=>source.ranges.find(([part])=>part===name)[1];
assert.equal(g.count,index('step and head'));
assert.equal(spokes.length,32);
assert.ok(inflated.length>10);
groups.fill('luggage',index('waxed pannier'));
for(const v of inflated)assert.equal(geo.attributes.position.getY(v[0]),0);

for(const pair of [['front tyre','front rim'],['rear tyre','rear rim']]){
  const end=index(pair[1]);
  for(let a=index(pair[0]);a<end;){
    const color=source.tint.slice(3*a,3*a+3);
    let b=a+1;
    while(b<end&&source.coating[a]===source.coating[b]&&color.every((v,k)=>source.tint[b*3+k]===v))b++;
    rubber.push([a,b,source.coating[a],...color]);
    a=b;
  }
}

// Runs contain vertex and index offsets. Keep the 32 individual spoke
// tubes separate from nipples, rim shoulders and the valve.
const spans={};
let idx=0;
for(let a=0;a<count;){
  const id=groups[a],i=idx;
  let b=a+1;
  while(b<count&&groups[b]===id)b++;
  while(idx<geo.index.count&&geo.index.array[idx]<b){
    assert.ok(geo.index.array[idx]>=a);
    idx++;
  }
  assert.equal(idx%3,0);
  (spans[id]??=[]).push([a,b,i,idx]);
  a=b;
}
assert.equal(idx,geo.index.count);
assert.equal(Object.keys(spans).length,5);
const js=(k,v)=>'export const '+k+'='+JSON.stringify(v,(_,x)=>typeof x==='number'&&!Number.isInteger(x)?+x.toFixed(9):x)+';\n';
const out='// Derived from the courier by scripts/workshop/cuts.mjs.\n'+
  Object.entries({count,spans,inflated,rubber,spokes}).map(([k,v])=>js(k,v)).join('');
await writeFile(process.argv[2]||new URL('../../src/workshop/joints.js',import.meta.url),out);
console.log(count,'vertices,',inflated.length,'contact samples,',spokes.length,'spokes,',out.length,'source bytes');
