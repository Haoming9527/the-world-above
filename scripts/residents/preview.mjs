import {mkdir,writeFile} from 'node:fs/promises';
import {launch} from '../../tests/browser.mjs';
import {join} from 'node:path';
const {width=900,height=1000,quality=2,views={},source='',directory='../private/residents/first',debug=false,open=false,cycles=false}=JSON.parse(process.argv[2]||'{}');
await mkdir(directory,{recursive:true});
const url='http://127.0.0.1:5178/scripts/residents/preview.html?manual&quality='+quality+(open?'&open':'')+(cycles?'&cycles':'');
const {browser,page,errors}=await launch({width,height,debug,url:null,wait:false});
try{
  if(source){
    for(const file of ['quay.bin','cloth.webp','weave.webp']){
      await page.route('**/residents/'+file,route=>route.fulfill({path:join(source,file)}));
    }
  }
  await page.goto(url,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.study,null,{timeout:30000});
  console.log(await page.evaluate(()=>study.name));
  for(const [name,config] of Object.entries(views)){
    const {img,info}=await page.evaluate(cfg=>study.shot(cfg),config);
    await writeFile(join(directory,name+'.png'),Buffer.from(img.split(',')[1],'base64'));
    console.log(name,info);
  }
}finally{await browser.close()}
if(errors.length)process.exitCode=1;

