import {assemble} from './fixture.mjs';
import {enter} from './stage.mjs';
import {capture} from '../../tests/browser.mjs';
import {mkdir,writeFile} from 'node:fs/promises';
import {strict as assert} from 'node:assert';
const folder=process.argv[2]||'../private/lido/approaches';
await mkdir(folder,{recursive:true});
const {page,browser,errors}=await enter(1424,801);
try{
  const data=await page.evaluate(async trees=>{
    const m=await import('/scripts/lido/approach.js');
    return {...m.inspect(app,trees),views:Object.keys(m.shots)};
  },assemble().kit.trees);
  await writeFile(folder+'/survey.json',JSON.stringify(data,null,2));
  console.log(JSON.stringify(data));
  for(const name of data.views){
    await page.evaluate(async name=>(await import('/scripts/lido/approach.js')).story(app,name),name);
    await capture(page,folder+'/'+name+'.png');
  }
  assert.equal(errors.length,0);
  assert.equal(data.failures.length,0);
  assert.equal(data.travel.errors.length,0);
}finally{await browser.close()}
