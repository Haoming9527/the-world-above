import { makeDetail,sizeOf } from '../../src/tracks/pages.js';
import { schedules } from './geometry.mjs';
const {courses}=schedules();
const pages=courses.flatMap(c=>c.pages);
for(const i of [2,1]) {
  for(let n=0;n<8;n++)makeDetail(pages[n],i);
  let bytes=0,vertices=0,triangles=0,max=0,wide=0;
  const times=[];
  for(const p of pages) {
    const start=performance.now();
    const g=makeDetail(p,i);
    times.push(performance.now()-start);
    bytes+=sizeOf(g);vertices+=g.attributes.position.count;triangles+=g.index.count/3;
    max=Math.max(max,g.attributes.position.count);
    if(g.index.array.BYTES_PER_ELEMENT>2)wide++;
  }
  times.sort((a,b)=>a-b);
  const t=q=>times[Math.floor(q*(times.length-1))];
  console.log({tier:i,pages:pages.length,vertices,max,wide,triangles,bytes,ms:{
    mean:times.reduce((s,v)=>s+v,0)/times.length,
    p50:t(.5),p90:t(.9),p95:t(.95),p99:t(.99),peak:t(1)
  }});
}
