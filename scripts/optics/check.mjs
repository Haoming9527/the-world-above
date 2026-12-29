// Run with the Vite development server active. The chart is served only to
// this local Playwright page and excluded from the public build.
import assert from 'node:assert/strict';
import {launch} from '../../tests/browser.mjs';

const base=process.env.WORLD_URL||'http://127.0.0.1:5178/';
const {browser,page,errors}=await launch({url:null,wait:false});
try{
  await page.route('**/optical-chart.html*',route=>route.fulfill({
    contentType:'text/html',
    body:'<!doctype html><link rel="icon" href="data:,"><script type="module" src="/scripts/optics/chart.js"></script>'
  }));
  for(const options of [{},{log:1},{mid:5},{mid:2.5},{fov:16,radius:21},{w:1241,h:793,log:1,q:1}]){
    const url=new URL('optical-chart.html',base);
    url.search=new URLSearchParams(options).toString();
    await page.goto(url.href);
    await page.waitForFunction(()=>window.measure!==undefined,{},{timeout:10000});
    const result=await page.evaluate(()=>window.measure());
    assert.ok(result.supported,'The floating-point render targets needed by this check are unavailable');
    const {reverse,spots,radius,edge,soft,hidden,error}=result;
    assert.equal(error,0);
    if(options.log)assert.equal(reverse,false);
    for(const {measured,sampled} of spots){
      assert.ok(Math.abs(measured.radius-radius)<.85);
      assert.ok(Math.abs(measured.energy/sampled.energy-1)<.12);
      assert.ok(Math.hypot(measured.dx,measured.dy)<.68);
    }
    assert.ok(edge.peak<=2);
    assert.ok(soft.rms<2.8);
    console.log({
      depth:reverse?'reversed':'logarithmic',radius,
      inferred:spots.map(s=>+s.measured.radius.toFixed(2)),
      focusedEdgePeak:edge.peak,softEdgeRMS:+soft.rms.toFixed(2),hiddenRMS:+hidden.rms.toFixed(2)
    });
  }
  assert.deepEqual(errors,[]);
}finally{
  await browser.close();
}
