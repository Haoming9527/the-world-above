// On the real production scene, compare worker and fallback topology, then
// walk the generated itineraries against the active obstacle database.
import {launch} from '../../../tests/browser.mjs';
import {parseArgs} from 'node:util';
import {writeFile,mkdir} from 'node:fs/promises';

const {values:args}=parseArgs({options:{
 base:{type:'string',default:'http://127.0.0.1:5178/'},
 output:{type:'string',default:'../private/estate/circuits'},
 width:{type:'string',default:'1280'},height:{type:'string',default:'720'},
 q:{type:'string',default:'2'},touch:{type:'boolean'},tries:{type:'string',default:'72'}
}});
await mkdir(args.output,{recursive:true});
const {page,browser,errors}=await launch({
 url:args.base+'?freeze&adaptive=0&q='+args.q,width:+args.width,height:+args.height,touch:!!args.touch
});
try{
 const report=await page.evaluate(async tries=>{
   const app=window.app;
   if(!app?.ways?.roads?.map)throw Error('Missing real world streets');
   const {createWaysGraph,vehicleTypes}=await import('/src/land/estate/routes/index.js');
   const {toXYZ}=await import('/src/base/space.js');
   const before=performance.now();
   const g=await createWaysGraph(app);
   const joined=performance.now();
   const local=await createWaysGraph(app,{worker:false});
   const complete=performance.now();
   let byteDifferences=0;
   for(const key of Object.keys(g.data)){
     if(key==='stats')continue;
     const a=new Uint8Array(g.data[key].buffer),b=new Uint8Array(local.data[key].buffer);
     if(a.length!==b.length)throw Error('Inconsistent '+key);
     for(let i=0;i<a.length;i++)byteDifferences+=a[i]!==b[i]?1:0;
   }
   const info={stats:g.stats,mainMs:local.stats.mainMs,readyMs:joined-before,fallbackMs:complete-joined,byteDifferences,
     obstacles:app.barriers.items.length,broad:app.barriers.huge.length,trials:{},examples:[]};
   window.rehearsalGraph=g;
   const bench=()=>performance.now();
   const q=(x,n=4)=>Math.round(x*10**n)*10**-n;
   const angle=x=>Math.atan2(Math.sin(x),Math.cos(x));
   const sample=(r,mode)=>{
     let dError=0,overlap=0,cMax=0,pMax=0,spikes=0;
     const start=r.sample(0),last=r.sample(r.length);
     const seam=r.loop?Math.hypot(start.s-last.s,start.z-last.z,start.h-last.h):null;
     const step=.314;
     let prev=null,prior=null;
     const point={};
     for(let i=0;i<r.length;i+=step){
       const {s,z,h,yaw,pitch,curvature}=r.sample(i);
       if(!Number.isFinite(h+yaw+pitch+curvature))throw Error('Nonfinite pose');
       Object.assign(point,{x:s,z,y:h});
       app.barriers.resolve(point);
       if(Math.hypot(point.x-s,point.z-z)>.0012)overlap++;
       const now=toXYZ(s,h,z);
       if(prev){
         dError=Math.max(dError,Math.abs(now.distanceTo(prev)-step));
         const change=Math.abs(angle(yaw-prior))/step;
         if(change>1.13/vehicleTypes[mode].radius+.031)spikes++;
       }
       cMax=Math.max(cMax,Math.abs(curvature));
       pMax=Math.max(pMax,Math.abs(pitch));
       prev=now;prior=yaw;
     }
     return {seam:seam===null?null:q(seam),distanceError:q(dError),overlap,spikes,
       peakCurvature:q(cMax),pitch:q(pMax)};
   };
   for(const mode of ['walk','cycle','trike','bus']){
     const loop=mode!=='bus';
     const edges=g.nearby(0,0,1250,mode);
     const diagnostics={},list=[],runs=[];
     let fail=0;
     const begin=bench();
     for(let j=0;j<Math.min(tries,edges.length);j++){
       const id=edges[(j*223+203)%edges.length];
       const options={loop,seed:j,distance:mode==='walk'?265:820,diagnostics};
       const start=bench();
       const r=g.tour(id,mode,options);
       runs.push(bench()-start);
       if(!r){fail++;continue}
       if(!(r.length>21.3))continue;
       const pose=r.sample(0);
       const candidate={id,seed:j,mode,loop,distance:options.distance,length:q(r.length),edges:r.edges.length,
         maxGrade:q(r.maxGrade),minRadius:q(r.minRadius),offset:q(r.maxOffset),bytes:r.bytes,
         start:[q(pose.s,3),q(pose.z,3),q(pose.h,3)]};
       const step=r.sample(r.length*.473);
       candidate.range=Math.hypot(step.s-pose.s,step.z-pose.z);
       list.push({r,candidate});
     }
     runs.sort((a,b)=>a-b);
     info.trials[mode]={eligible:edges.length,attempts:runs.length,fail,successful:list.length,ms:q(bench()-begin,2),
       p50:q(runs[Math.floor(.5*runs.length)],2),p95:q(runs[Math.floor(.95*runs.length)],2),diagnostics};
     list.sort((a,b)=>b.candidate.range-a.candidate.range);
     const kept=[];
     for(const {candidate:c,r} of list){
       if(kept.length>=7)break;
       if(kept.some(k=>Math.abs(k.length-c.length)<4.1))continue;
       kept.push(c);
       c.check=sample(r,mode);delete c.range;
       info.examples.push(c);
     }
     console.info('Checked routes',mode,list.length);
   }
   return info;
 },+args.tries);
 report.errors=errors;
 await writeFile(args.output+'/report.json',JSON.stringify(report,null,2));
 console.log(report.stats,report.trials,'examples',report.examples.length,'obstacles',report.obstacles,'broad',report.broad);
 if(report.byteDifferences||errors.length)throw Error('Graph output inconsistent');
 const failed=report.examples.filter(e=>e.check.overlap||e.check.spikes||e.check.seam>.003||e.check.distanceError>.029);
 if(failed.length)throw Error('Contact or motion problem '+JSON.stringify(failed.map(e=>[e.mode,e.id,e.check])));
}finally{await browser.close()}

