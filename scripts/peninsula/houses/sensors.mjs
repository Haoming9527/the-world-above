import {probes} from '../probes.mjs';
import assert from 'node:assert/strict';
import {launch} from '../../../tests/browser.mjs';
import {stage} from '../stage.mjs';
import {stageHouses} from './stage.mjs';

const url=process.env.WORLD_URL||'http://127.0.0.1:5178/';
const touch=!!process.env.TOUCH;
const {page,browser,errors}=await launch({url:null,width:touch?414:810,height:touch?868:500,touch});
try{
  await stage(page,{limited:touch||!!process.env.LIMITED});
  await stageHouses(page);
  await page.goto(new URL('?freeze&q='+(touch?0:2),url).href,{waitUntil:'domcontentloaded',timeout:60000});
  await page.waitForFunction(()=>window.app,{},{timeout:80000});
  await probes(page,['houses']);
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
