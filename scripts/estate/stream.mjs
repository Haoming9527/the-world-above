// Measure CPU-side building and landscape LOD updates separately from
// drawing. Camera tracks span ground, street, roof and fast flight ranges.
import {parseArgs} from 'node:util';
import {writeFile} from 'node:fs/promises';
import {launch} from '../../tests/browser.mjs';
import {estateRoutes} from './routes.mjs';

const {values:q}=parseArgs({options:{
  base:{type:'string',default:'http://127.0.0.1:5178/'},
  report:{type:'string',default:'../private/estate/stream.json'},
  q:{type:'string',default:'2'},override:{type:'string'},frames:{type:'string',default:'1728'},
  plan:{type:'string'}
}});
const {browser,page,errors}=await launch({url:null,width:1920,height:1080});
try{
  q.measure=true;
  await estateRoutes(page,q);
  const url=new URL('/scripts/estate/test.html?roads&trees&q='+q.q,q.base);
  await page.goto(url.href,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.block!==undefined,undefined,{timeout:98000});
  const result=await page.evaluate(async frames=>{
    const {toXYZ}=await import('/src/base/space.js');
    const {camera,city,stats,survey}=block;
    const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
    const records={};
    const windowStats=xs=>{
      const N=xs.length;
      if(!N)return {};
      const ys=xs.slice().sort((a,b)=>a-b);
      const base=ys.reduce((x,y)=>x+y,0);
      const f=t=>Number(t.toFixed(3));
      const p=d=>f(ys[Math.floor((N-1)*d)]);
      return {n:N,mean:f(base/N),p50:p(.5),p95:p(.95),p99:p(.99),max:f(ys[N-1]),over1:ys.filter(x=>x>1).length,over4:ys.filter(x=>x>4).length};
    };
    for(const [name,s0,z0,h,ds,dz] of [
      ['walk',-150,-372,1.62,.027,.0041],
      ['run',-144,-376,1.62,.0825,-.022],
      ['street',-192,-668,1.62,.731,.211],
      ['roof',-332,-507,62.8,.811,-.1123],
      ['flight',-210,-447,215.4,2.113,-1.801],
      ['return',1777,-2611,128,-1.711,1.765],
      ['far',-683,-1749,1206.4,2.716,1.74]
    ]){
      let missed=0,fittingsMissed=0,shellsMissed=0,maxPlots=0,maxHeld=0,maxCount=0,maxTips=0,maxDetail=0;
      const set=i=>{
        const s=s0+i*ds,z=z0+i*dz+.45*Math.sin(i*.0261);
        toXYZ(s,survey.height(s,z)+h,z,camera.position);
      };
      set(0);
      const tStart=performance.now();city.update(camera);
      const prime=performance.now()-tStart;
      await frame();
      const times={total:[],shells:[],housing:[],tools:[],grounds:[]};
      for(let i=1;i<=frames;i++){
        set(i);
        const b=window.benchEstate={housing:0,shells:0,tools:0,grounds:0};
        const t=performance.now();city.update(camera);b.total=performance.now()-t;
        for(const k in times)times[k].push(b[k]);
        const {landscape:g,fittings:f,millwork:m}=city.stats;
        missed=Math.max(missed,g.excess);
        fittingsMissed=Math.max(fittingsMissed,f.excess);
        shellsMissed=Math.max(shellsMissed,city.stats.shells?.skipped??0);
        maxPlots=Math.max(maxPlots,g.sites);
        maxHeld=Math.max(maxHeld,g.held);
        maxCount=Math.max(maxCount,f.count);
        maxTips=Math.max(maxTips,g.shootCandidates);
        maxDetail=Math.max(maxDetail,m['Views through rooms']);
        if(i%180===0)await frame();
      }
      records[name]={prime,samples:Object.fromEntries(Object.entries(times).map(([k,x])=>[k,windowStats(x)])),
        missed,fittingsMissed,shellsMissed,maxPlots,maxHeld,maxCount,maxTips,maxDetail};
    }
    const switches=[];
    for(const tier of [0,1,3,2,0,stats.quality]){
      city.setQuality(tier);
      block.draw('door');
      const {fittings,landscape,shells}=city.stats;
      switches.push({tier,gl:block.renderer.getContext().getError(),excess:fittings.excess+landscape.excess+(shells?.skipped??0)});
    }
    return {quality:stats.quality,gpu:stats.gpu,records,switches};
  },+q.frames);
  for(const [k,r] of Object.entries(result.records)){
    console.log(k,'events',r.samples.total.over1,'over budget',r.missed,r.fittingsMissed,'samples',JSON.stringify(r.samples));
  }
  await writeFile(q.report,JSON.stringify(result,null,2));
  if(errors.length)throw Error(errors.join('; '));
  if(Object.values(result.records).some(r=>r.missed||r.fittingsMissed||r.shellsMissed))throw Error('Packet overflow');
  if(result.switches.some(r=>r.gl||r.excess))throw Error('Quality switch failed');
}finally{await browser.close()}
