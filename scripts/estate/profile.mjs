import {estateRoutes} from './routes.mjs';
import {launch} from '../../tests/browser.mjs';
import {mkdir,writeFile} from 'node:fs/promises';
import {parseArgs} from 'node:util';
const {values:opt}=parseArgs({options:{
  base:{type:'string',default:'http://127.0.0.1:5178/'},
  output:{type:'string',default:'../private/estate/qa'},
  width:{type:'string',default:'1920'},
  height:{type:'string',default:'1080'},
  q:{type:'string',default:'2'},
  roads:{type:'boolean'},trees:{type:'boolean'},draft:{type:'boolean'},plan:{type:'string'},override:{type:'string'},
  count:{type:'string',default:'45'},views:{type:'string',default:'dawn,upper,stone,tower,flight,night'},
  bench:{type:'boolean'},pair:{type:'boolean'},verbose:{type:'boolean'}
}});
const url=new URL('/scripts/estate/test.html',opt.base);
if(opt.roads)url.searchParams.set('roads','1');
if(opt.trees)url.searchParams.set('trees','1');

url.searchParams.set('q',opt.q);
const {page,browser,errors,log}=await launch({url:null,width:+opt.width,height:+opt.height,wait:false,debug:!!opt.verbose});
try{
 await estateRoutes(page,opt);
 await page.goto(url.href,{waitUntil:'domcontentloaded'});
 await mkdir(opt.output,{recursive:true});
 await page.waitForFunction(()=>window.block!==undefined,undefined,{timeout:95000});
 const result={stats:await page.evaluate(()=>block.stats)};
 console.log(result.stats);
 if(opt.plan&&!result.stats.city.courts)throw Error('Court plan missing');
 const shots=opt.views.startsWith('{')?JSON.parse(opt.views):Object.fromEntries(opt.views.split(',').map(k=>[k,k]));
 for(const [key,pose] of Object.entries(shots)){
   const {url,info}=await page.evaluate(k=>block.sample(k),pose);
   await writeFile(opt.output+'/'+key+'.png',Buffer.from(url.split(',')[1],'base64'));
   result[key]={...info};console.log(key,info);
   if(opt.bench||opt.pair){
     const values=await page.evaluate(args=>block.measure(...args),[pose,+opt.count,!!opt.pair]);
     result[key].timing=values;
     console.log('periods',values);
     if(values.error)errors.push('GL '+values.error);
   }
   if(info.error)errors.push('GL '+info.error);
 }
 await writeFile(opt.output+'/report.json',JSON.stringify(result,null,2));
 if(errors.length||log.some(s=>s.includes('INVALID_OPERATION')))throw Error('WebGL error '+errors.join(','));
}finally{await browser.close()}

