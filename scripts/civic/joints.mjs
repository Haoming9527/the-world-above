/** Rebuild the articulation tables directly from the unmodified cycle builders. */
import {writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {Bench} from '../../src/cycles/workshop.js';
import {wheel} from '../../src/cycles/wheels.js';
import {frameParts} from '../../src/cycles/frame.js';
import {drivetrain,BB} from '../../src/cycles/drive.js';
import {saddle} from '../../src/cycles/saddle.js';
import {cargoParts} from '../../src/cycles/cargo.js';
import {assemble} from '../../src/cycles/assembly.js';

const groups={
  front:['front tyre','front rim','front rotor','front hub'],
  rear:['rear tyre','rear rim','rear rotor','rear hub'],
  fork:['front fork','front caliper','front fender','charge socket','headlight','front carrier'],
  steer:['handlebars','bell and reader'],
  frame:['rear caliper','rear fender','step and head','rear triangle','crank shell','rear carrier','waxed pannier'],
  seat:['leather sling'],post:['saddle post and rails'],omit:['wheel lock'],
  pulley:['sprockets'],crank:['pedals'],belt:['drive belt']
};
const replace=/^rear (tyre|rim|rotor|caliper|fender|carrier)$|^waxed pannier$/;
class Layout extends Bench {
  constructor(level,utility){
    super(level);
    this.utility=utility;this.stays=[];
    this.mapping=[];this.remove=[];
  }
  next(kind){
    if(this.mapping.at(-1)?.[1]!==kind)this.mapping.push([this.count,kind]);
  }
  section(name){
    super.section(name);this.part=name;
    const role=Object.keys(groups).find(key=>groups[key].includes(name));
    assert.ok(role,'No articulation assigned to '+name);
    this.next(name==='headlight'&&this.utility?'frame':role);
  }
  pipe(s,a,b,...args){
    if(this.part==='pedals'&&a[1]===BB[1]&&a[2]===BB[2])this.next('crank');
    const first=this.count;
    super.pipe(s,a,b,...args);
    if(this.part==='front carrier'&&b[1]===.811){
      this.stays.push([first,this.count,a,b,[Math.sign(a[0])*.045,.719,.159]]);
    }
  }
  barrel(s,p,...args){
    if(this.part==='pedals'&&Math.abs(Math.abs(p[0])-.145)<1e-5)this.next(p[0]>0?'right':'left');
    super.barrel(s,p,...args);
  }
  box(s,p,...args){
    if(this.part==='pedals'&&this.far)this.next(p[0]>0?'right':'left');
    if(this.part==='drive belt')this.next(p[1]>.33?'beltTop':'beltReturn');
    const first=this.count;
    super.box(s,p,...args);
    if(this.part==='headlight'&&this.utility)this.bracket=[first,this.count];
  }
  patch(...args){
    if(this.part==='drive belt')this.next('belt');
    super.patch(...args);
  }
}
const patterns={};
for(const design of ['courier','market'])for(let level=0;level<3;level++){
  const utility=design==='courier',g=new Layout(level,utility);
  wheel(g,utility,false);wheel(g,utility,true);
  for(const build of [...frameParts,drivetrain,saddle,...cargoParts])build(g,utility);
  const source=assemble(design,level);
  assert.equal(g.count,source.geometry.attributes.position.count);
  assert.deepEqual(g.faces.subarray(0,g.corners),source.geometry.index.array);
  const skip=[],lenses=[];
  g.ranges.forEach(([name,start],i)=>{
    const end=g.ranges[i+1]?.[1]??g.count;
    if(replace.test(name))skip.push([start,end]);
    const tile=name==='headlight'?10:name==='rear carrier'?13:0;
    if(tile)for(let j=start;j<end;j++){
      if(source.coating[j]!==tile)continue;
      const first=j;
      while(j+1<end&&source.coating[j+1]===tile)j++;
      lenses.push([first,j+1,tile===10?1:2]);
    }
  });
  const name=design+level;
  for(const foot of ['left','right'])assert.equal(g.mapping.filter(a=>a[1]===foot).length,1,name);
  assert.equal(g.stays.length,utility?0:2);
  assert.deepEqual(lenses.map(a=>a[2]),[1,2],name+' lighting');
  assert.equal(!!g.bracket,utility);
  patterns[name]={n:g.count,parts:g.mapping,skip,stays:g.stays,lenses,bracket:g.bracket??null};
}
const entries=Object.entries(patterns).map(([name,data])=>'  '+name+':'+JSON.stringify(data)).join(',\n');
const code='// Generated from src/cycles by node scripts/civic/joints.mjs\nexport const patterns={\n'+entries+'\n};\n';
if(process.argv.includes('--check')){
  const {patterns:old}=await import('../../src/civic/patterns.js');
  assert.deepEqual(patterns,old,'Regenerate cycle joints');
}else await writeFile(new URL('../../src/civic/patterns.js',import.meta.url),code);

