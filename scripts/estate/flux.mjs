import {launch} from '../../tests/browser.mjs';
import {writeFile} from 'node:fs/promises';
import {parseArgs} from 'node:util';
const {values:q}=parseArgs({options:{compact:{type:'boolean'},base:{type:'string',default:'http://127.0.0.1:5178/'},output:{type:'string'}}});
const url=new URL('scripts/estate/flux.html',q.base);
if(q.compact)url.search='?compact';
const {page,browser,errors}=await launch({url:url.href,wait:false,debug:true});
try{
  await page.waitForFunction(()=>!!window.checkFlux,null,{timeout:50000});
  const flux=await page.evaluate(()=>window.checkFlux());
  if(q.output)await writeFile(q.output,JSON.stringify(flux,null,2));
  console.log('Radiometry campaign',flux.windows,'windows ×',flux.rows.length,'cases');
  const mean=(set,field)=>set.reduce((v,k)=>v+k[field].mean,0)/set.length;
  for(const h of [21,2,9]){
    const cases=flux.rows.filter(k=>k.hour===h);
    for(const shop of [true,false]){
      const set=cases.filter(k=>k.extent[3]===shop);
      const small=mean(set,'small'),large=mean(set,'large'),goal=mean(set,'exact');
      console.log(h,shop?'arcade':'domestic',goal.toFixed(5),large.toFixed(5),small.toFixed(5),
        'ratio',+(large/goal).toFixed(3),+(small/goal).toFixed(3));
    }
  }
  if(errors.length||flux.error)throw Error('WebGL error '+errors.join(','));
}finally{await browser.close()}

