// Aggregate independent WebGL samples by route, image format and update
// mode. Do not combine real traversals with all-face reflection refreshes.
import {readFileSync,writeFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';
const input=process.argv[2]||'../private/estate/strand/perf/paired.json';
const data=JSON.parse(readFileSync(input));
const report=[];
const fixed=n=>+n.toFixed(3);
const avg=items=>items.reduce((a,b)=>a+b,0)/items.length;
function summarize(items){
 const a=items.slice().sort((a,b)=>a-b);
 if(!a.length)return null;
 return {average:fixed(avg(a)),median:fixed(a[a.length>>1]),p95:fixed(a[Math.floor(a.length*.95)])};
}
for(const mode of new Set(data.map(d=>d.mode||'refresh'))){
 for(const tier of new Set(data.map(d=>d.q))){
   const blocks=data.filter(d=>(d.mode||'refresh')===mode&&d.q===tier);
   const trials=blocks.flatMap(b=>b.results);
   for(const view of new Set(trials.map(t=>t.key))){
     const views=trials.filter(r=>r.key===view);
     const totals={};
     for(const k of ['A','B']){
       const p=views.map(t=>t[k]);
       assert.ok(p.every(q=>q.glError===0));
       totals[k]={gpu:summarize(p.flatMap(item=>item.gpu)),cpu:summarize(p.flatMap(item=>item.cpu)),
         wall:fixed(avg(p.map(item=>item.wall))),calls:Math.round(avg(p.map(t=>t.calls))),
         triangles:Math.round(avg(p.map(t=>t.triangles)))};
     }
     const d=blocks[0].stats[0],a=totals.A.gpu?.median??totals.A.wall,b=totals.B.gpu?.median??totals.B.wall;
     const result={view,tier,mode,width:d.width,height:d.height,samples:views.reduce((n,r)=>n+r.B.cpu.length,0),
       ...totals,delta:fixed(b-a),increase:fixed(100*(b/a-1))};
     report.push(result);
     console.log(mode,tier,view,'ms',a,b,result.delta,'p95',totals.B.gpu?.p95,
       'additional submissions',totals.B.calls-totals.A.calls,'triangles',totals.B.triangles-totals.A.triangles);
   }
 }
}
if(process.env.OUT)writeFileSync(process.env.OUT,JSON.stringify(report,null,2));

