import {launch} from '../../tests/browser.mjs';
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';

const url=process.argv[2]??'http://127.0.0.1:5527/';
const {browser,page,errors}=await launch({url:null,width:768,height:512,wait:false});
try{
  await page.goto(url+'scripts/ways/fixture.html?q=2&cuts',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.app,{},{timeout:65000});
  const results=await page.evaluate(async()=>(
    await import('/scripts/ways/receiver.js')).sampleReceiver(window.app));
  if(process.argv[3])await writeFile(process.argv[3],JSON.stringify({results,errors},null,2));
  const pr=x=>x.toFixed(5);
  for(const name of ['general','terrain'])for(const H of [.59,3.64]){
    const rows=results.filter(r=>r.name===name&&r.H===H&&r.cosine>=.028);
    const get=key=>rows.map(r=>r[key]).filter(v=>v!==null);
    console.log(name,H,...['dark','leak','contact','shade'].map(key=>{
      const values=get(key);
      return key+' '+[Math.min(...values),values.reduce((s,v)=>s+v,0)/values.length,Math.max(...values)].map(pr).join('/');
    }));
    assert.equal(rows.length,88);
    assert.ok(rows.every(r=>r.error===0));
    if(name==='terrain'){
      // Some projections span fewer than two texels. Verify that enough
      // fully shaded pixels remain measurable for both blockers.
      assert.ok(get('leak').length>=60&&get('contact').length>=54);
      assert.ok(get('dark').every(v=>v<.002));
      assert.ok(get('leak').every(v=>v<.014));
      assert.ok(get('contact').every(v=>v<.09));
      for(const {shade,quality} of rows){
        const tolerance=H>1 ? .16 : [.40,.40,.24,.17][quality];
        assert.ok(Math.abs(shade-1)<tolerance);
      }
    }
  }
  // Below 1.6° of elevation the narrowest shadow can fit within one
  // whole map texel. Record the separate contact and length limits.
  const low=results.filter(r=>r.name==='terrain'&&r.cosine<.028);
  assert.equal(low.length,128);
  assert.ok(low.every(r=>r.error===0&&r.dark<.007));
  for(const H of [.59,3.64]){
    const rows=low.filter(r=>r.H===H);
    for(const key of ['dark','leak','contact','shade']){
      const values=rows.map(r=>r[key]).filter(v=>v!==null);
      if(values.length)console.log('grazing',H,key,values.length,pr(Math.min(...values)),pr(Math.max(...values)));
    }
    for(const {quality,contact,leak,shade} of rows){
      const tolerance=H>1 ? .16 : [.5,.19,.19,.11][quality];
      if(contact!==null)assert.ok(contact<.125);
      if(leak!==null)assert.ok(leak<(quality===0 ? .14 : .025));
      assert.ok(Math.abs(shade-1)<tolerance);
    }
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
