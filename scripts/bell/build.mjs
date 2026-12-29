import {chromium} from 'playwright-core';
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';

const dir=process.argv[2]||'public/bell';
const browser=await chromium.launch({
  executablePath:process.env.CHROME||'/usr/bin/google-chrome',headless:true
});
try{
  const page=await browser.newPage();
  await page.addScriptTag({path:'scripts/bell/ink.js'});
  await mkdir(dir,{recursive:true});
  const data=await page.evaluate(()=>({'shinseiki':painting(),'sand-n':sand()}));
  let total=0;
  for(const [name,url] of Object.entries(data)){
    const bytes=Buffer.from(url.split(',')[1],'base64');
    if(bytes.toString('ascii',8,12)!=='WEBP')throw Error('No WebP encoder');
    total+=bytes.length;
    console.log(name,bytes.length);
    await writeFile(join(dir,name+'.webp'),bytes);
  }
  if(total>140000)throw Error('Bell textures exceed 140KB');
}finally{await browser.close()}
