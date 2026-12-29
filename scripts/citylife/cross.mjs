import {lanes,walks} from '../../src/citylife/lines.js';
import {quayWalks} from '../../src/citylife/index.js';
import {course} from '../../src/citylife/course.js';
import {circuit} from '../../src/citylife/route.js';

const streams=[...lanes,...walks,...quayWalks.map((k,i)=>['Arcade '+i,null,null,k])].map(([name,type,,,],i)=>{
 const bike=i<lanes.length,record=bike?lanes[i]:walks[i-lanes.length];
 const path=bike?course(record[4]):circuit(record?record[3]:quayWalks[i-lanes.length-walks.length]);
 const width=bike?(type===2?.456:.319):.246;
 const points=[];
 for(let d=0;d<path.length;d+=.155)points.push(path.at(d));
 return {name,bike,width,points};
});
for(let i=0;i<streams.length;i++){
 const a=streams[i];
 const m=new Map();
 const key=(x,z)=>Math.floor(x/4)*65536+Math.floor(z/4);
 for(const p of a.points){
   const k=key(p.x,p.z);
   if(!m.has(k))m.set(k,[]);
   m.get(k).push(p);
 }
 for(let j=i+1;j<streams.length;j++){
  const b=streams[j],zones=[];
  let z;
  for(const p of b.points){
    let best=a.width+b.width+.17,cd=0;
    for(let u=-1;u<2;u++)for(let v=-1;v<2;v++){
      const hits=m.get(key(p.x+4*u,p.z+4*v));
      if(!hits)continue;
      for(const q of hits){
        const d=Math.hypot(q.x-p.x,q.z-p.z);
        if(d>=best)continue;
        best=d;cd=p.tx*q.tx+p.tz*q.tz;
      }
    }
    if(best<a.width+b.width+.17){
      if(!z)zones.push(z={start:p,min:2,dot:0,point:p,n:0});
      z.end=p;z.n++;
      if(best<z.min){z.min=best;z.dot=cd;z.point=p}
    }else z=null;
  }
  const pos=p=>[Math.round(p.x),Math.round(p.z)].join(',');
  for(const z of zones)console.log(a.name,b.name,pos(z.start),pos(z.end),Math.round(z.n*.155),+z.min.toFixed(2),+z.dot.toFixed(2));
 }
}
