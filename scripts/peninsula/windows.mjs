import assert from 'node:assert/strict';
import {launch} from '../../tests/browser.mjs';

const base=process.env.WORLD_URL||'http://127.0.0.1:5178/';
const {browser,page,errors}=await launch({url:new URL('?freeze&q=2',base).href,width:960,height:540});
try{
  const results=await page.evaluate(async()=>{
    const {windowEmission}=await import('/scripts/peninsula/windows.js');
    const values=[];
    for(const samples of [2048,32768,65536,32768]){
      const start=performance.now();
      const {rows,stats}=windowEmission(app,{samples});
      values.push({stats,ms:performance.now()-start,data:rows.map(r=>r.luminance)});
    }
    return values;
  });
  const [preview,primary,check,repeat]=results;
  console.log('Integrated windows',primary.stats);
  console.log('Timing in ms',results.map(r=>Math.round(r.ms)));
  for(const data of [preview,primary]){
    const error=data.data.map((v,i)=>v-check.data[i]);
    const rms=Math.sqrt(error.reduce((s,v)=>s+v*v,0)/error.length);
    const diff=Math.abs(1-data.stats.energy/check.stats.energy);
    console.log(data.stats.samples,'RMS lamp difference',rms,'integrated difference',diff);
    if(data===primary)assert.ok(diff<.015&&rms<.003);
  }
  assert.ok(primary.stats.litSide>0);
  assert.deepEqual(primary.data,repeat.data);
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
