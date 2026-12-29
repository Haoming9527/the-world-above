// With Vite running, pass a comma-separated list of inspections. Set
// OUTPUT to save PNGs and BENCH to request paired GPU timer queries.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {launch} from '../../tests/browser.mjs';

const {WORLD_URL='http://127.0.0.1:5178/',WIDTH='1280',HEIGHT='720',QUALITY='2',
  SAMPLES='227',BENCH='0',OUTPUT='',ZOOM='1'}=process.env;
const samples=Number(SAMPLES);
assert.ok(Number.isInteger(samples)&&samples>0);
const ids=(process.argv[2]||'first-pear,tree-47,pear-cluster,tree-38,old-graft,orchard-index,archive-book').split(',');
const {browser,page,errors}=await launch({
  url:WORLD_URL+'?freeze&q='+QUALITY,width:+WIDTH,height:+HEIGHT
});
try{
  if(OUTPUT)await mkdir(OUTPUT,{recursive:true});
  const log=[];
  for(const id of ids){
    assert.match(id,/^[a-z0-9-]+$/);
    const result=await page.evaluate(async opts=>{
      const {measure}=await import('/scripts/optics/pupil.js');
      return measure(window.app,opts);
    },{id,samples,save:!!OUTPUT,zoom:+ZOOM,bench:+BENCH});
    for(const [name,base64] of Object.entries(result.images)){
      await writeFile(join(OUTPUT,id+'-'+name+'.png'),Buffer.from(base64,'base64'));
    }
    delete result.images;
    assert.equal(result.error,0);
    assert.ok(result.maxShiftPx<1e-6);
    if(samples===1)assert.ok(result.pinhole.peak<=1);
    console.log(JSON.stringify(result));
    log.push(result);
  }
  assert.deepEqual(errors,[]);
  if(OUTPUT)await writeFile(join(OUTPUT,'metrics.json'),JSON.stringify(log,null,2));
}finally{await browser.close()}
