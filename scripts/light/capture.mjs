import {launch} from '../../tests/browser.mjs';
import {mkdir,writeFile,open} from 'node:fs/promises';
import {resolve} from 'node:path';

const directory=resolve(process.argv[2]||'../private/light');
await mkdir(directory,{recursive:true});
const {browser,page,errors}=await launch({wait:false,url:(process.env.WORLD_URL||'http://127.0.0.1:5178/')+'scripts/light/capture.html?section='+(process.argv[4]||'home'),width:640,height:360});
try{
 await page.waitForFunction(()=>window.collect!==undefined);
 const meta=await page.evaluate(density=>window.collect(density),Number(process.argv[3]||52));
 const {charts,...summary}=meta;
 console.log({...summary,charts:charts.length});
 await writeFile(directory+'/meta.json',JSON.stringify(meta));
 for(const key of ['tri','pts']){
   const size=await page.evaluate(key=>window.baked[key].byteLength,key);
   const file=await open(directory+'/'+key+'.bin','w');
   try{
     for(let offset=0;offset<size;offset+=1048576){
       const base64=await page.evaluate(([key,start])=>{
         const buf=window.baked[key].buffer;
         const block=new Uint8Array(buf,start,Math.min(buf.byteLength-start,1048576));
         let text='';
         for(let i=0;i<block.length;i+=0x4000)text+=String.fromCharCode(...block.subarray(i,i+0x4000));
         return btoa(text);
       },[key,offset]);
       await file.write(Buffer.from(base64,'base64'));
     }
   }finally{await file.close()}
 }
 if(errors.length)console.warn(errors);
}finally{await browser.close()}
