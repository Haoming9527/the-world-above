import {launch} from './browser.mjs';
import assert from 'node:assert/strict';
const q=Number(process.env.Q||0),touch=q===0;
const {page,browser,errors}=await launch({width:touch?390:1440,height:touch?844:810,touch,dpr:touch?2:1,
    url:(process.env.WORLD_URL||'http://127.0.0.1:5178/')+'?freeze&q='+q});
try{
  const data=await page.evaluate(async args=>{
    const {sampleLanding}=await import('/scripts/harbour/receiver.js');
    return sampleLanding(app,args);
  },JSON.parse(process.argv[2]||'{}'));
  console.log(JSON.stringify(data,null,2));
  assert.deepEqual(errors,[]);
  assert.equal(data.error,0);
  const result=data.results[0];
  assert.ok(result.triangles>10000);
  assert.ok(result.predictedShadow>.08);
  assert.ok(result.berth.rms<result.city.rms);
  assert.ok(result.berth.mae<result.city.mae);
  assert.ok(result.berth.inverse<result.city.inverse);
}finally{await browser.close()}

