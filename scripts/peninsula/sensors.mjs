import {probes} from './probes.mjs';
import assert from 'node:assert/strict';
import {launch} from '../../tests/browser.mjs';
import {stage} from './stage.mjs';

const url=process.env.WORLD_URL||'http://127.0.0.1:5178/';
const touch=!!process.env.TOUCH;
const {page,browser,errors}=await launch({url:null,width:touch?414:810,height:touch?868:500,touch});
try{
  await stage(page,{limited:touch||!!process.env.LIMITED});
  await page.goto(new URL('?freeze&q='+(touch?0:2),url).href,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!window.app?.peninsula,{},{timeout:80000});
  await probes(page,['district']);
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
