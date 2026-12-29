import {launch} from '../../tests/browser.mjs';
import {join,resolve,basename} from 'node:path';
import {mkdir,writeFile} from 'node:fs/promises';
const out=resolve(process.argv[2]);
const compact=process.argv.includes('--compact');
const shots=process.argv.slice(3).filter(s=>!s.startsWith('-'));
const W=compact?450:1280,H=compact?920:760;
const {browser,page,errors}=await launch({wait:false,url:null,width:W,height:H,touch:compact});
try{
 await page.route(/^https?:\/\/[^/]+\/light\/[^/]+$/,r=>r.fulfill({path:join(out,'cache',basename(r.request().url()))}));
 await page.goto('http://localhost:5178/scripts/bath/fixture.html'+(compact?'?compact':''),{waitUntil:'networkidle'});
 if(errors.length)throw Error(errors.join('\n'));
 await page.waitForFunction(()=>typeof window.draw==='function');
 const views={
   entry:{from:[-.996,1.62,3.47],to:[-3.67,1.,3.65]},
   vanity:{from:[-1.77,1.62,3.06],to:[-1.779,1.06,4.12]},
   mirror:{from:[-2.072,1.62,3.253],to:[-1.789,1.488,4.12]},
   basin:{from:[-2.15,1.62,3.28],to:[-1.75,.887,3.945],fov:39},
   shower:{from:[-2.445,1.62,3.236],to:[-4.13,1.19,3.56]},
   head:{from:[-3.59,1.62,3.331],to:[-4.08,1.89,3.673]},
   shelf:{from:[-3.52,1.62,3.548],to:[-3.63,1.199,4.048]},
   tray:{from:[-3.46,1.62,3.28],to:[-3.982,.01,3.541]},
   loo:{from:[-2.50,1.62,3.122],to:[-2.67,.577,3.84]},
   cloth:{from:[-1.96,1.62,3.464],to:[-2.131,1.163,2.941]},
   reverse:{from:[-3.661,1.62,3.191],to:[-1.938,1.243,3.62]},
   join:{from:[-2.05,1.62,3.365],to:[-1.93,.244,3.747],fov:41},
   lever:{from:[-3.715,1.62,3.439],to:[-4.095,1.068,3.644],fov:31},
   jet:{from:[-3.717,1.62,3.638],to:[-4.086,2.021,3.685],fov:34},
   nozzle:{from:[-1.732,1.62,3.413],to:[-1.824,1.04,3.986],fov:29},
   // Free-flight inspections with a roughly 20 cm working distance.
   brush20:{from:[-2.106,.931,3.813],to:[-2.1,.875,4.036]},
   refill20:{from:[-3.612,1.239,3.846],to:[-3.612,1.218,4.079]},
   soap20:{from:[-1.393,.97,3.745],to:[-1.448,.805,3.867]},
   drain20:{from:[-3.91,.112,3.523],to:[-4.104,.006,3.529]},
   handset20:{from:[-3.79,2.048,3.69],to:[-4.,2.1,3.685]},
   night:{from:[-1.77,1.62,3.06],to:[-1.779,1.06,4.12],hour:22}
 };
 const checks=await page.evaluate(v=>window.verify(v),views);
 console.log('Verified',checks);
 const dir=join(out,compact?'compact':'standard');await mkdir(dir,{recursive:true});
 await writeFile(join(dir,'checks.json'),JSON.stringify(checks,null,2));
 for(const key of shots.length?shots:Object.keys(views)){
   const {image,...stats}=await page.evaluate(view=>window.draw(view),views[key]);
   if(stats.width!==W||stats.height!==H)throw Error('Wrong drawing-buffer dimensions');
   console.log(key,stats);
   await writeFile(join(dir,key+'.png'),Buffer.from(image.split(',')[1],'base64'));
 }
 if(errors.length)throw Error(errors.join('\n'));
}finally{await browser.close()}
