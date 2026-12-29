// Match the rendered road strokes, public bridges and 95,000 fitted
// objects. Keep closed routes only. Service trikes require wider streets.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {routeSurvey} from '../estate/routes/survey.mjs';
import {createWaysGraph,vehicleTypes} from '../../src/land/estate/routes/index.js';
import {C,L,rng} from '../../src/base/space.js';

const dir=process.argv[2]||'../private/commute';
const out=process.argv[3]||'public/citylife';
const start=performance.now(),app=routeSurvey();
const bounds=readFileSync(dir+'/bounds.bin');
const data=new Float32Array(bounds.buffer,bounds.byteOffset,bounds.byteLength/4);
for(let i=0;i<data.length;i+=8){
  const x=data[i],z=data[i+1],a=data[i+2],b=data[i+3],c=data[i+4],s=data[i+5],low=data[i+6],high=data[i+7];
  if(a<0)app.barriers.post(x,z,-a,low,high);
  else app.barriers.put({x,z,a,b,c,s,low,high},.4+Math.hypot(a,b));
}
const g=await createWaysGraph(app);
const rand=rng(634121);
const kinds=['walk','cycle','trike'];
const log=[],imported=[];
const globalUsage=new Set();
const statistics={nodes:g.nodeCount,edges:g.edgeCount,obstacles:data.length/8,uniqueDistance:0};
for(const mode of ['cycle','trike','walk']){
  const jobs=[],usage=new Set(),skips=new Set();
  const walk=mode==='walk',cart=mode==='trike';
  // Place the busier hubs first. Each loop has its own phase.
  const tiles=[];
  for(let i=-8;i<=8;i++)for(let j=-10;j<=10;j++){
    tiles.push([i*940,j*964,(i*i+j*j)+rand(0,.061)]);
  }
  tiles.sort((a,b)=>a[2]-b[2]);
  let count=0,checks=0,length=0,knots=0;
  for(const [s,z,d2] of tiles){
    const near=d2<4.2,mid=d2<23;
    const pool=g.nearby(s,z,near?1064:723,mode);
    if(pool.length<4)continue;
    const max=near?(walk?28:cart?6:13):mid?(walk?15:cart?3:8):(walk?8:cart?2:5);
    const attempts=Math.min(pool.length,near?213:mid?100:53);
    let n=0,created=0;
    for(let i=0;i<pool.length&&n<attempts&&created<max;i++){
      const j=Math.floor(rand(i,pool.length));
      const id=pool[j];pool[j]=pool[i];pool[i]=id;
      if(usage.has(id)||skips.has(id)||g.edge(id).length<(walk?.436:1.4))continue;
      skips.add(id);n++;checks++;
      const seed=Math.floor(rand(1,2147483646)),distance=walk?rand(185,388):rand(410,939);
      let shape,span;
      const route=g.tour(id,mode,{seed,distance,loop:true,attempts:2,limit:near?721:531,
        record(chain,shots,margin){
          let a=Infinity,b=-Infinity,c=Infinity,d=-Infinity,bridge=0,bad=false;
          const coords=[];
          for(const row of chain)coords.push(row.node.s,row.node.z,row.r,row.scale);
          for(const p of shots){
            a=Math.min(a,p.s);b=Math.max(b,p.s);c=Math.min(c,p.z);d=Math.max(d,p.z);
            if(p.bridge)bridge|=1<<app.ways.routes.indexOf(p.bridge);
            if(p.s> -231&&p.s<181&&p.z> -149&&p.z<156)bad=true;
          }
          span=[a,b,c,d];
          shape=bad?null:[chain.length,kinds.indexOf(mode),bridge,margin.spare,a,b,c,d,...coords];
        }});
      if(!shape||!route||route.length<(walk?49:129))continue;
      let repeated=0;
      for(const edge of route.edges)if(usage.has(edge))repeated+=g.edge(edge).length;
      if(repeated/route.length>(walk?.157:.115))continue;
      for(const edge of route.edges){
        usage.add(edge);
        if(!globalUsage.has(edge))statistics.uniqueDistance+=g.edge(edge).length;
        globalUsage.add(edge);
      }
      const request={id,mode,seed,distance,loop:true,attempts:2,limit:near?721:531};
      count++;created++;length+=route.length;knots+=shape[0];
      log.push({request,span,spare:route.maxOffset,grade:route.maxGrade,radius:route.minRadius,length:route.length,knots:shape[0]});
      imported.push(...shape);
    }
  }
  statistics[mode]={count,length,checks,knots,occupied:usage.size};
  console.log(mode,statistics[mode],'seconds',Math.round((performance.now()-start)/1000));
}
statistics.routes=log.length;
const packet=new Float32Array([2,log.length,...imported]);
statistics.bytes=packet.byteLength;
statistics.travelledEdges=globalUsage.size;
console.log('data',statistics.bytes,log.length,'unique km',statistics.uniqueDistance/1000);
mkdirSync(out,{recursive:true});
writeFileSync(out+'/courses.bin',new Uint8Array(packet.buffer));
writeFileSync(dir+'/survey.json',JSON.stringify({statistics,log}));
