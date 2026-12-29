import {launch} from '../../tests/browser.mjs';
import assert from 'node:assert/strict';

const local=process.env.LOCAL_URL||'http://127.0.0.1:5178/';
const {browser,page,errors}=await launch({url:null,wait:false});
try {
  // Run the optical chart by itself. Each context gets a real depth buffer.
  await page.route('**/river-optics-check',r=>r.fulfill({
    status:200,contentType:'text/html',body:'<!doctype html><meta charset=utf-8>'
  }));
  await page.goto(new URL('river-optics-check',local).href);
  const rows=await page.evaluate(async()=>{
    const {verify}=await import('/scripts/river/refraction.js');
    const results=[];
    for(const reverse of [true,false]){
      for(const quality of [0,1,2,3])results.push(verify(reverse,quality));
    }
    return results;
  });
  assert.deepEqual(errors,[]);
  for(const [i,r] of rows.entries()){
    if(!r&&i<4){console.log('Reversed depth extension unavailable');continue}
    console.log(r);
    assert.equal(r.error,0);
    assert.equal(r.samples,162);
    const tolerance=.003;
    assert.ok(r.travel<tolerance&&r.run<tolerance);
    assert.equal(r.stems,15);
    assert.ok(r.stemTravel<tolerance&&r.stemRun<.0002);
    assert.ok(r.fresnel<.000001);
    assert.equal(r.leak,0);
  }
} finally {
  await browser.close();
}
