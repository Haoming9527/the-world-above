import {launch} from '../../tests/browser.mjs';
import assert from 'node:assert/strict';

const base=(process.argv[2]||'http://127.0.0.1:5527/')+'scripts/ways/fixture.html?cuts&limited&';
for(const query of ['q=2','q=0&fallback']){
  const compact=query.startsWith('q=0');
  const {browser,page,errors}=await launch({url:null,width:compact?390:1140,height:compact?844:641,touch:compact,wait:false});
  try{
    await page.goto(base+query,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.app,{},{timeout:55000});
    const result=await page.evaluate(async()=>(await import('/scripts/ways/raster.js')).verify(window.app));
    const {elevations:h,plots:a,stone,patches}=result;
    console.log(query,JSON.stringify(result));
    assert.equal(h.shared,true);assert.equal(h.mismatch,0);
    // The full valley is sampled at its original coordinates. The inset
    // may differ by a half-float interpolation step below the 5 cm datum tolerance.
    assert.equal(h.coarseMax,0);
    assert.ok(h.max<.05&&h.riverMax<.01);
    assert.ok(h.avg<.0001&&h.p999<.004);
    assert.equal(a.invalid,0);assert.equal(a.mismatch,0);
    assert.ok(a.minerals>10000&&a.minerals<51000);
    assert.ok(a.headings>=90&&a.planted>.08&&a.planted<.42);
    assert.ok(a.worn>=32&&a.bare>=3200);
    assert.equal(stone.normalErrors,0);assert.ok(stone.wrap<=1);
    assert.ok(stone.heightDrift<=1&&stone.rockSignal>2);
    assert.ok(stone.angular<10&&stone.mean<1);
    assert.equal(stone.reversals,0);assert.equal(stone.edge,0);
    assert.ok(stone.toe>.26&&stone.toe<.55);
    assert.ok(stone.wetDry>.43&&stone.wetDry<.81);
    const power=stone.reflected;
    assert.ok(power[0]>.004&&power[0]<.025);
    assert.ok(power.every((value,i)=>value<.16&&(!i||value>power[i-1])));
    assert.ok(patches.peakProbes>1000&&patches.peakMax<.001);
    assert.ok(patches.max<.001&&patches.p999<.00025);
    assert.ok(patches.rawMax<.5);
    assert.equal(result.glError,0);assert.deepEqual(errors,[]);
  }finally{await browser.close()}
}
