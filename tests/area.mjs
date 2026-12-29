// Run with the project's Vite development server.
import {launch} from './browser.mjs';
import assert from 'node:assert/strict';
const site=new URL('/scripts/optics/field-gate.html',process.env.WORLD_URL||'http://127.0.0.1:5178/');
const {browser,page,errors}=await launch({url:null});
try{
  await page.goto(site.href);
  const data=await page.evaluate(async()=>{
    const {measureArea}=await import('/scripts/optics/area-chart.js');
    return measureArea();
  });
  console.log(data);
  assert.deepEqual(errors,[]);
  assert.equal(data.error,0);
  for(const r of data.result){
    assert.equal(r.count,9*6*3);
    assert.ok(r.minimum>=0);
    // Tolerances include the storage rounding of 16 half-floats.
    assert.ok(r.energy<.003);
    assert.ok(r.centre<.0025);
    assert.ok(r.width<.003);
  }
}finally{await browser.close()}
