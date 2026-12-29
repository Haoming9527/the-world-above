// Dev only. Exercise the unlit editing fallback without touching cache files.
import {launch} from '../../../tests/browser.mjs';
import assert from 'node:assert/strict';
const {page,browser,errors}=await launch({url:null,width:896,height:504});
try {
 await page.route('**/light/index.json',async route=>{
   const r=await route.fetch(),index=await r.json();
   index.hash='outdated';
   await route.fulfill({response:r,json:index});
 });
 await page.goto(new URL('?freeze&q=2',process.env.WORLD_URL||'http://127.0.0.1:5178/').href,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.app,null,{timeout:60000});
 const q=await page.evaluate(()=>{
  app.draw(0);
  const gl=app.renderer.getContext();
  return {stale:app.indirect.stale,error:gl.getError()};
 });
 console.log(q);
 assert.equal(q.stale,true);
 assert.equal(q.error,0);
 assert.deepEqual(errors.slice(0,3),[]);
}finally{await browser.close()}
