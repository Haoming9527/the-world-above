// Sweep the actual cycle boxes against the public foot routes. Store the
// distances along each route for which two occupants can share an area,
// including positions on the return spur of a hairpin and wrapped loops.
import {walks,lanes} from '../../src/citylife/lines.js';
import {quayWalks} from '../../src/citylife/index.js';
import {circuit} from '../../src/citylife/route.js';
import {Rider} from '../../src/citylife/rider.js';
import {course} from '../../src/citylife/course.js';
import {writeFileSync,readFileSync} from 'node:fs';
const interval=.049;
const key=(x,z)=>Math.floor(x/4)*65536+Math.floor(z/4);
const grid=new Map();
const paths={};
for(const [name,,,k] of [...walks,...quayWalks.map((points,i)=>['Arcade '+i,null,null,points])]){
 const p=paths[name]=circuit(k);
 for(let d=0;d<p.length;d+=interval){
   const q=p.pos(d,{}),id=key(q.x,q.z);
   if(!grid.has(id))grid.set(id,[]);
   grid.get(id).push([name,q.x,q.z,d]);
 }
}
function intervals(seq,length,spacing){
  const sorted=Array.from(seq).sort((a,b)=>a-b);
  const range=[];
  for(const d of sorted){
    const last=range.at(-1);
    if(!last||d-last[1]>spacing)range.push([d,d]);else last[1]=d;
  }
  if(range.length>1&&range[0][0]+length-range.at(-1)[1]<spacing){
    const last=range.pop();
    range[0][0]=last[0]-length;
  }
  return range;
}
const table={};
const num=x=>+x.toFixed(3);
const expand=([a,b])=>[num(a-.15),num(b+.15)];
for(const [name,type,speed,,knots] of lanes){
  const path=course(knots,()=>0);
  const vehicle=new Rider(1,path,0,type,0,speed);
  const rows=table[name]=[],pairs=new Map();
  for(let d=0;d<path.length;d+=interval){
    vehicle.actual=d;vehicle.place();
    const {x,z,c,s,a,b}=vehicle.body;
    for(let u=-1;u<=1;u++)for(let j=-1;j<=1;j++){
      const people=grid.get(key(x+4*u,z+4*j));
      if(!people)continue;
      for(const [label,X,Z,t] of people){
        const side=(X-x)*c-(Z-z)*s,forward=(X-x)*s+(Z-z)*c;
        if(Math.abs(side)>a+.449||Math.abs(forward)>b+.49)continue;
        if(!pairs.has(d))pairs.set(d,[]);
        pairs.get(d).push([label,t]);
      }
    }
  }
  for(const span of intervals(pairs.keys(),path.length,2.72)){
    const hits=new Map(),[a,b]=span;
    for(const [d,people] of pairs){
      if(!(d>=a&&d<=b||a<0&&d>=a+path.length))continue;
      for(const [label,t] of people){
        if(!hits.has(label))hits.set(label,new Set());
        hits.get(label).add(t);
      }
    }
    const others={};
    for(const [id,h] of hits)others[id]=intervals(h,paths[id].length,1.47).map(expand);
    rows.push([...expand(span),others]);
  }
}
const text='// Generated route stations in metres. See scripts/citylife/crossings.mjs.\nexport const gates='+JSON.stringify(table).replaceAll('],["','],\n["').replaceAll('],\\n','],\n').replaceAll('],[','],\n[')+';\n';
const file='src/citylife/crossings.js';
if(process.argv.includes('--check')){
 if(readFileSync(file,'utf8')!==text)throw Error('Stale junction survey');
}else writeFileSync(file,text);
console.log(Object.values(table).flat().length,'cycle crossings',text.length,'bytes');
