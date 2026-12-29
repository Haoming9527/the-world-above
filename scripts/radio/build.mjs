import {chromium} from 'playwright-core';
import {mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {traceContacts} from './contact.mjs';

const directory=process.argv[2]||'public/radio';
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome',headless:true});
try{
 const page=await browser.newPage();
 await page.addScriptTag({path:'scripts/radio/art.js'});
 const urls=await page.evaluate(()=>[makeInks(),...makeGrille()]);
 const contact=traceContacts();
 urls.push(await page.evaluate(({w,h,data})=>{
   const canvas=document.createElement('canvas');
   canvas.width=w;canvas.height=h;
   const g=canvas.getContext('2d');
   const buf=g.createImageData(w,h),raw=atob(data);
   for(let i=0;i<raw.length;i++){
     const v=raw.charCodeAt(i);
     buf.data.set([v,v,v,255],i*4);
   }
   g.putImageData(buf,0,0);
   return canvas.toDataURL('image/webp',1);
 },contact));
 await mkdir(directory,{recursive:true});
 let i=0,total=0;
 for(const name of ['press','wool','wool-n','contact']){
   const data=Buffer.from(urls[i++].split(',')[1],'base64');
   if(data.toString('ascii',8,12)!=='WEBP')throw new Error('WebP encoder is required');
   await writeFile(path.join(directory,name+'.webp'),data);
   console.log(name,data.length); total+=data.length;
 }
 if(total>400000)throw Error('Art exceeds bedside texture budget');
}finally{await browser.close()}
