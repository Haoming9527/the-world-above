import {launch} from '../../tests/browser.mjs';
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';

const url=process.argv[2]??'http://127.0.0.1:5527/';
const {browser,page,errors}=await launch({url:null,width:640,height:360,wait:false});
try{
  await page.goto(url+'scripts/ways/fixture.html?q=2&cuts',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.app,{},{timeout:65000});
  const rows=await page.evaluate(async()=>(
    await import('/scripts/ways/folds.js')).sampleFolds(window.app));
  if(process.argv[3])await writeFile(process.argv[3],JSON.stringify({rows,errors},null,2));
  assert.deepEqual(errors,[]);
  assert.ok(rows.every(r=>r.error===0));
  for(const bearing of [0,25,-45,55]){
    console.log('Bearing',bearing);
    const baseline=rows.filter(r=>r.bearing===bearing&&!r.encoded);
    const revised=rows.filter(r=>r.bearing===bearing&&r.encoded);
    assert.equal(baseline.length,144);
    assert.equal(revised.length,144);
    for(const [name,samples] of [['depth',baseline],['depth and slope',revised]]){
      const measure=(kind,key)=>{
        const data=samples.filter(r=>r.type===kind&&r[key]!==null).map(r=>r[key]);
        const mean=data.reduce((s,v)=>s+v,0)/data.length;
        console.log(name,kind,key,data.length,...[Math.min(...data),mean,Math.max(...data)].map(v=>v.toFixed(6)));
        return data;
      };
      const dark=measure('open','dark');
      const ratio=measure('fold','shade');
      const leak=measure('fold','core');
      assert.equal(dark.length,36);
      assert.ok(leak.length>=88&&ratio.length>=96);
      if(samples===revised){
        assert.ok(dark.every(v=>v<.012));
        assert.ok(leak.every(v=>v<.045));
        assert.ok(ratio.every(v=>v>.6&&v<1.4));
      }
    }
    for(let i=0;i<baseline.length;i++){
      const a=baseline[i],b=revised[i];
      // The correction must preserve the shadow cast by each ridge.
      assert.equal(a.quality,b.quality);
      assert.equal(a.pitch,b.pitch);
      assert.equal(a.incidence,b.incidence);
      assert.equal(a.bearing,b.bearing);
      if(b.type==='open'){
        assert.equal(b.leak,null);
        assert.ok(b.dark<=a.dark+.00001);
      }else if(b.leak!==null){
        assert.ok(b.leak<=a.leak+.005);
      }
    }
  }
}finally{await browser.close()}
