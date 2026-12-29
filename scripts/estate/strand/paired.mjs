// Load hot independent builds, then alternate A and B at each camera.
// The WebGL2 timestamp brackets the complete app.draw, including film.
// This test does not attempt to simulate a phone's thermal envelope.
import {launch,capture} from '../../../tests/browser.mjs';
import {mkdir,writeFile} from 'node:fs/promises';
import {strict as assert} from 'node:assert';
const out=process.env.OUT||'../private/estate/strand/perf';
const start=Date.now(),spent=()=>((Date.now()-start)*.001).toFixed(2);
const views=(process.env.VIEWS||'loggia,bridge,market,veranda,landing').split(',');
const tiers=(process.env.Q||'2,0').split(',').map(Number);
const count=+(process.env.COUNT||47),runs=+(process.env.RUNS||2);
const modes=(process.env.MODES||'refresh').split(',');
const stride=+(process.env.WALK||96);
const travel={
 loggia:[0,0,.127],bridge:[.005,-2.51,.036],market:[-2.413,-.382,-.051],
 veranda:[-2.326,.224,.063],landing:[-.942,-2.274,-.048],
 charge:[1.664,.238,.121],millrack:[-.861,-1.621,-.132],
 slipFull:[1.651,.252,.107],trade:[-1.37,.124,-.093],
 wicketCross:[-1.213,.166,-.181],pavilion:[1.622,-.399,.174]
};
const cameras={
 charge:[[149.132,0,-343.35],Math.atan2(-3.238,-6.701),-.096,8.722],
 millrack:[[-211.483,0,-370.615],Math.atan2(-.257,6.195),-.096,8.105],
 slipFull:[[248.214,0,-305.382],Math.atan2(-3.165,3.658),-.103,9.137],
 trade:[[238.083,0,-320.965],Math.atan2(5.297,3.722),-.085,7.46],
 wicketCross:[[-148.796,0,-344.024],Math.atan2(2.581,5.635),.044,16.356],
 pavilion:[[189.362,0,-332.536],Math.atan2(-4.41,3.798),.061,8.038],
 loggia:[[-.19952,53.9905,-4.72858],-.07403146,.17561771,6.30142],
 bridge:[[82.65,.119,-331],Math.atan2(-10.35,16),-.023,7.95],
 market:[[208,0,-324],Math.atan2(7,19),-.092,8.5],
 veranda:[[-179.52,0,-341.985],Math.atan2(6.48,12.015),-.015,6.523],
 landing:[[-248.29,0,-387.571],Math.atan2(6.6,15.076),.005,8.377],
};
const verified={
 amber:[[208.628,0,-325.606],Math.atan2(6.628,9.394),-.041,19.97],
 winter:[[179.236,0,-355.2],Math.atan2(-8.764,3.8),-.135,9.67],
 glass:[[-128.87,0,-363.628],Math.atan2(1.835,4.893),-.058,7.691],
 potting:[[275.659,0,-311.115],Math.atan2(-.079,5.612),-.113,8.65],
 glasslot:[[-127,18,-339],Math.atan2(3.7,29.53),-.612,7.451]
};
const builds={A:process.env.BEFORE_URL,B:process.env.WORLD_URL};
if(!builds.A||!builds.B)throw Error('Set BEFORE_URL and WORLD_URL to two running sites');
const pages=[];
await mkdir(out,{recursive:true});
async function visit(q,k){
  const touch=q===0;
  const setup=await launch({url:null,width:touch?390:1920,height:touch?844:1080,touch,dpr:touch?2:1,unlimited:true});
  pages.push(setup);
  const {page,errors}=setup;
  await page.goto(builds[k]+'?freeze&q='+q,{waitUntil:'domcontentloaded',timeout:96000});
  await page.waitForFunction(()=>window.app||document.getElementById('curtain')?.innerText?.includes('Unable'),{},{timeout:180000});
  const stats=await page.evaluate(()=>{
   const {time,settings,renderer,land,home}=app;
   time.freeze=true;time.meter=true;time.snap=true;home.state.slide=1;settings.adaptive=false;
   return {
     district:land.city.riverFront?.stats,
     device:renderer.getContext().getParameter(renderer.getContext().RENDERER),
     width:renderer.domElement.width,height:renderer.domElement.height
   };
  });
  assert.deepEqual(errors,[]);
  console.log('ready',spent(),q,k,stats.width,stats.height);
  if(k==='B'&&process.env.VERIFY){
    const {inspect}=await import('./links.mjs');
    const report=await inspect(page);
    await mkdir(out+'/'+q,{recursive:true});
    await writeFile(out+'/'+q+'/routes.json',JSON.stringify(report,null,2));
    console.log('routes',q,report.count,report.hits.length);
    const solids=await page.evaluate(()=>app.barriers.items.filter(o=>o.x>-285&&o.x<353&&o.z<-188&&o.z>-465&&!o.active));
    await writeFile(out+'/'+q+'/input.json',JSON.stringify({solids}));
    for(const key of process.env.VERIFY.split(',')){
      const [[s,y,z],a,b,h]=cameras[key]??verified[key];
      const height=await page.evaluate(([s,z])=>app.land.height(s,z),[s,z]);
      const config={pose:[[s,y||height,z],a,b],time:{hour:h,elapsed:6.74167},fov:57.79119};
      await capture(page,out+'/'+q+'/'+key+'.png',config);
    }
  }
  return {q,k,page,errors,stats};
}
async function bracket(test,view,samples,mode='refresh'){
 const r=await test.page.evaluate(async ([shot,n,travel])=>{
   const {user,renderer,camera,time,land}=app;
   const [[x,y,z],a,b,h]=shot;
   user.pose([x,y||land.height(x,z),z],a,b);
   Object.assign(time,{hour:h,elapsed:6.74167});
   camera.fov=57.79119;camera.updateProjectionMatrix();
   const gl=renderer.getContext();
   const timer=gl.getExtension('EXT_disjoint_timer_query_webgl2');
   const pixel=new Uint8Array(4);
   const drain=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
   time.snap=true;
   for(let i=0;i<2;i++)app.draw(0);
   // A frozen test page never advances itself. Use the moving probe
   // scheduler on a deterministic 60 Hz path, with no repeated six-face
   // probe capture. The separate refresh mode stresses that worst case.
   time.snap=!travel;
   const draw=(frame=0)=>{
     if(!travel)return app.draw(0);
     const [sx,sz,turn]=travel;
     const u=frame/n;
     const s=x+sx*u,t=z+sz*u;
     user.pose([s,y||land.height(s,t),t],a+turn*u,b);
     time.elapsed=6.74167+frame/60;
     app.draw(1/60);
   };
   for(let i=0;i<7;i++)draw();
   drain();
   const gpu=[],cpu=[],queries=[];
   const t0=performance.now();
   for(let i=0;i<n;i++){
     if(timer){
       const q=gl.createQuery();queries.push(q);
       gl.beginQuery(timer.TIME_ELAPSED_EXT,q);
     }
     const start=performance.now();
     draw(i+1);
     cpu.push(performance.now()-start);
     if(timer)gl.endQuery(timer.TIME_ELAPSED_EXT);
   }
   drain();
   const wall=(performance.now()-t0)/n;
   if(timer){
     const last=queries.at(-1);
     for(let i=0;i<96&&!gl.getQueryParameter(last,gl.QUERY_RESULT_AVAILABLE);i++)
       await new Promise(resolve=>setTimeout(resolve,3));
     if(gl.getParameter(timer.GPU_DISJOINT_EXT))throw Error('Disjoint clock');
     for(const item of queries){
       if(!gl.getQueryParameter(item,gl.QUERY_RESULT_AVAILABLE))throw Error('Pending query');
       gpu.push(gl.getQueryParameter(item,gl.QUERY_RESULT)*1e-6);
       gl.deleteQuery(item);
     }
   }
   const {calls,triangles}=renderer.info.render;
   return {gpu,cpu,wall,calls,triangles,glError:gl.getError()};
 },[cameras[view],samples,mode==='walk'?travel[view]:null]);
 assert.equal(r.glError,0);
 assert.deepEqual(test.errors,[]);
 return r;
}
const median=arr=>arr.slice().sort((a,b)=>a-b)[arr.length>>1];
const metric=result=>result.gpu.length?median(result.gpu):result.wall;
try{
 const ready=await Promise.all(tiers.map(q=>Promise.all(['A','B'].map(k=>visit(q,k)))));
 if(process.env.AT_UTC){
   const time=new Date().toISOString().slice(0,11)+process.env.AT_UTC+'Z';
   const delay=Date.parse(time)-Date.now();
   if(delay>0)await new Promise(resolve=>setTimeout(resolve,delay));
 }
 const stop=process.env.UNTIL_UTC?Date.parse(new Date().toISOString().slice(0,11)+process.env.UNTIL_UTC+'Z'):Infinity;
 const records=[];
 for(let j=0;j<runs;j++)for(const mode of modes)for(const [a,b] of ready){
   const n=mode==='walk'?stride:count;
   const report={q:a.q,run:j,mode,count:n,stats:[a.stats,b.stats],results:[]};
   records.push(report);
   for(let i=0;i<views.length;i++){
     if(Date.now()>stop-6000)break;
     const key=views[i],result={key};
     for(const test of ((j+i)%2?[b,a]:[a,b]))result[test.k]=await bracket(test,key,n,mode);
     report.results.push(result);
     const x=metric(result.A),y=metric(result.B);
     console.log(spent(),a.q,j,mode,key,x.toFixed(3),y.toFixed(3),(y-x).toFixed(3),result.B.calls-result.A.calls,result.B.triangles-result.A.triangles);
   }
   await writeFile(out+'/paired.json',JSON.stringify(records,null,2));
 }
}finally{
 await Promise.all(pages.map(({browser})=>browser.close()));
}

