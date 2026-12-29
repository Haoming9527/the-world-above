// Compare two independent GPU contexts using the same poses, film and
// geometry. Both contexts remain hot. Render one view at a time in ABBA
// order. The measured query encloses the lease draw only.
import {estateRoutes} from './routes.mjs';
import {waterfront} from './stations.mjs';
import {launch} from '../../tests/browser.mjs';
import {mkdir,writeFile} from 'node:fs/promises';
import {parseArgs} from 'node:util';
const {values:opt}=parseArgs({options:{
  base:{type:'string',default:'http://127.0.0.1:5178/'},tiers:{type:'string',default:'2,3,0'},
  output:{type:'string',default:'../private/estate/AB'},width:{type:'string',default:'1920'},
  height:{type:'string',default:'1080'},views:{type:'string',default:'dawn,upper,stone,tower,flight,night'},
  cut:{type:'boolean'},plan:{type:'string'},override:{type:'string'},control:{type:'string'},prior:{type:'string'},
  count:{type:'string',default:'28'},limit:{type:'string',default:'360'}
}});
const views=opt.views==='waterfront'?waterfront:
  opt.views.startsWith('{')?JSON.parse(opt.views):Object.fromEntries(opt.views.split(',').map(k=>[k,k]));
const keys=Object.keys(views),start=Date.now(),spent=()=>(Date.now()-start)*.001;
const mean=a=>a.reduce((s,x)=>s+x/a.length,0);
await mkdir(opt.output,{recursive:true});
for(const q of opt.tiers.split(',').map(Number)){
  const jobs=[];
  const count=+opt.count,width=q?+opt.width:832,height=q?+opt.height:482;
  const url=new URL('/scripts/estate/test.html?roads=1&trees=1&q='+q,opt.base);
  if(opt.cut)url.searchParams.set('cut','1');
  try{
    if(spent()>+opt.limit-14)break;
    const report={q,width,height,count,cut:!!opt.cut,poses:views,stats:{},values:{A:{},B:{}}};
    const cases=await Promise.all(['A','B'].map(async key=>{
      const {page,browser,errors}=await launch({url:null,width,height,wait:false,unlimited:true});
      jobs.push(browser);
      await estateRoutes(page,key==='B'?opt:{base:opt.base,override:opt.control,plan:opt.prior});
      await page.goto(url.href,{waitUntil:'domcontentloaded'});
      await page.waitForFunction(()=>window.block!==undefined,undefined,{timeout:57000});
      report.stats[key]=await page.evaluate(()=>block.stats);
      await page.evaluate(shot=>block.draw(shot),views[keys[0]]);
      return {page,key,errors};
    }));
    console.log('Loaded',q,spent().toFixed(1));
    for(let j=0;j<keys.length;j++){
      if(spent()>+opt.limit-3)break;
      const name=keys[j],shot=views[name];
      for(let k=0;k<2;k++){
        const {page,key,errors}=cases[(j+k)%2];
        const r=await page.evaluate(([shot,n])=>block.measure(shot,n),[shot,count]);
        if(errors.length||r.error||r.disjoint)throw Error('GPU '+JSON.stringify(r)+' '+errors[0]);
        report.values[key][name]=r;
      }
      const {A,B}=report.values;
      console.log(q,name,A[name].gpu[0],B[name].gpu[0],(B[name].gpu[0]-A[name].gpu[0]).toFixed(4),spent().toFixed(1));
    }
    report.mean=Object.fromEntries(Object.entries(report.values).map(([k,v])=>[k,mean(Object.values(v).map(m=>m.gpu[0]))]));
    report.elapsed=spent();
    console.log('Finished',q,report.mean);
    await writeFile(opt.output+'/'+q+'.json',JSON.stringify(report,null,2));
  }finally{await Promise.all(jobs.map(b=>b.close()))}
}
