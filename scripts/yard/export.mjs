import {launch} from '../../tests/browser.mjs';
import {mkdir,writeFile,open} from 'node:fs/promises';
import {resolve} from 'node:path';

const directory=resolve(process.argv[2]||'../private/yard/phase1');
await mkdir(directory,{recursive:true});
const {browser,page,errors}=await launch({url:'http://127.0.0.1:5178/?freeze&q=2&trace=1',width:800,height:450});
try{
 const meta=await page.evaluate(async()=> (await import('/scripts/yard/collect.js')).collect(app));
 console.log(meta);
 await writeFile(directory+'/world.json',JSON.stringify(meta));
 const file=await open(directory+'/tri.bin','w');
 try{
    const size=meta.count*60;
    for(let offset=0;offset<size;offset+=1048576){
      const base64=await page.evaluate(start=>{
        const buf=window.yard.buffer;
        const block=new Uint8Array(buf,start,Math.min(buf.byteLength-start,1048576));
        let text='';
        for(let i=0;i<block.length;i+=0x4000)text+=String.fromCharCode(...block.subarray(i,i+0x4000));
        return btoa(text);
      },offset);
      await file.write(Buffer.from(base64,'base64'));
    }
 }finally{await file.close()}
 if(errors.length)throw Error(errors.join('\n'));
}finally{await browser.close()}

