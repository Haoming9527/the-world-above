import {launch} from './browser.mjs';
import {writeFile,mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
const dir=process.argv[2]||'../private/optics/pixel';
const {n=8,split=.221,quality=3,width=1920,height=1080,save=true,
   variants={live:{},tight:{spread:.367},medium:{spread:.397,fringe:.055}},only}=JSON.parse(process.argv[3]||'{}');
const {page,browser,errors}=await launch({url:(process.env.WORLD_URL||'http://127.0.0.1:5178/')+'?freeze&q='+quality,width,height});
const subjects={
  bed:{},rail:{pose:[[.245,54,-4.866],-.031,.145],elapsed:17},
  detail:{pose:[[-2.324,54,-1.627],.747,-.824]},
  inward:{pose:[[.7,54,-2.6],2.89,-.13]}
};
const values={settings:{n,split,quality,width,height,variants}};
try{
  for(const [id,pose] of Object.entries(subjects)){
    if(only&&!only.includes(id))continue;
    const root=dir+'/'+id;
    await mkdir(root,{recursive:true});
    const {results,images,glError}=await page.evaluate(async opts=>{
      const {pixelStudy}=await import('/scripts/optics/footprint.js');
      return pixelStudy(app,opts);
    },{n,split,variants,save,...pose});
    for(const [key,image] of Object.entries(images))await writeFile(root+'/'+key+'.png',Buffer.from(image,'base64'));
    assert.equal(glError,0);
    if(n===1)assert.ok(results.raw.max<=1,JSON.stringify(results.raw));
    values[id]=results;console.log(id,results);
    await writeFile(dir+'/measurements.json',JSON.stringify(values,null,2));
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close()}

