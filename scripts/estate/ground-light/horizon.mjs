// A narrow desktop renderer with the full aerial survey enabled. Compare
// the decoder against the native texture in the same graphics context.
import assert from 'node:assert/strict';
import {launch} from '../../../tests/browser.mjs';

const {browser,page,errors,log}=await launch({url:null,width:1440,height:810});
const base=process.env.WORLD_URL||'http://127.0.0.1:5178/';
try{
  await page.addInitScript(()=>{
    const p=WebGL2RenderingContext.prototype,get=p.getParameter;
    p.getParameter=function(id) {
      const n=get.call(this,id);
      if(id===this.MAX_TEXTURE_IMAGE_UNITS||id===this.MAX_VERTEX_TEXTURE_IMAGE_UNITS)return Math.min(16,n);
      if(id===this.MAX_COMBINED_TEXTURE_IMAGE_UNITS)return Math.min(32,n);
      return n;
    };
  });
  await page.goto(new URL('?q=2&freeze',base).href,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.app,null,{timeout:95000});
  const result=await page.evaluate(async()=>{
    const {check}=await import('/scripts/estate/ground-light/horizon.js');
    return check(app);
  });
  console.log(JSON.stringify(result,null,2));
  assert.equal(result.total,1025**2*5);
  assert.equal(result.cover,0,'Cover channels were modified');
  assert.equal(result.centres,0,'Missing or transposed solar samples');
  assert.ok(result.worst<=1,'Filtered difference exceeds one UNORM8 step');
  assert.ok(result.rms<.025);
  assert.equal(result.width,4096);
  assert.equal(result.gl,0);
  assert.equal(log.filter(s=>/Trying to use .*texture units/i.test(s)).length,0);
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
