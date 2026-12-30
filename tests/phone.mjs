import {installLedger} from "./memory-gl.mjs";
import {writeFile} from "node:fs/promises";
// Real WebKit on the host with an iPhone viewport and user agent.
// Optionally seed the history entry as if the web process was terminated.
import {webkit} from 'playwright-core';
import {preview} from 'vite';
import assert from 'node:assert/strict';
const browser=await webkit.launch({executablePath:process.env.TEST_BROWSER});
const server=process.env.WORLD_URL?null:await preview({preview:{port:0,host:'127.0.0.1'}});
try{
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:2,
    userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1'});
  const errors=[],plates=[];
  page.on('request',r=>{
    if(/\/light\/(cafe|workshop|archive|grafts)\/compact\/.*\.webp/.test(r.url()))plates.push(r.url());
  });
  page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>console.log(m.text().slice(0,140)));
  if(process.env.INTERRUPTED)await page.addInitScript(()=>{
    history.replaceState({asterOpening:{at:Date.now(),label:'First light'}},'');
  });
  const url=new URL(process.env.WORLD_URL||'http://127.0.0.1:'+server.httpServer.address().port+'/');
  if(!process.env.NORMAL)url.searchParams.set('safe','1');
  if(process.env.LEDGER)await page.addInitScript(installLedger,{});
  await page.goto(url.href);
  if(process.env.INTERRUPTED){
    await page.getByText('Loading was interrupted').waitFor();
    await page.getByRole('button',{name:'Try again'}).tap();
  }
  await page.waitForFunction(()=>(window.app&&document.querySelector('#curtain.ready'))||document.querySelector('.problem'),null,{timeout:180000});
  const state=await page.evaluate(()=>({
    problem:document.querySelector('.problem')?.innerText,compact:window.app?.settings.compact,
    tier:window.app?.settings.tier,gl:window.app?.renderer.getContext().getError(),
    stream:window.app?.settings.stream,programs:window.app?.renderer.info.programs.length
  }));
  console.log(state);
  if(process.env.LEDGER)await writeFile(process.env.LEDGER,JSON.stringify(await page.evaluate(()=>__worldBudget.finish())));
  assert.equal(state.gl,0);assert.equal(state.compact,true);assert.equal(state.tier,0);
  assert.equal(state.stream,true);assert.equal(plates.length,0);
  await page.keyboard.down('w');
  await page.waitForFunction(()=>app.user.p.z< -6.16,null,{timeout:60000});
  await page.keyboard.up('w');
  const rail=await page.evaluate(()=>[app.user.p.z,app.home.state.slide,app.renderer.getContext().getError()]);
  console.log(rail);assert.ok(rail[1]>.99);assert.equal(rail[2],0);
  if(process.env.ROOMS){
    await page.evaluate(()=>{app.home.state.door=true});
    await page.waitForFunction(()=>[app.ward.cafe,...['archive','grafts','workshop'].map(n=>app.ward.market[n])]
      .every(b=>b.transfer.u.mapSky.value?.image?.width),null,{timeout:100000});
    console.log('shop plates loaded',plates.length);
    assert.equal(plates.length,16);
    await page.setViewportSize({width:844,height:390});
    await page.waitForFunction(()=>app.camera.aspect>1);
    assert.equal(await page.evaluate(()=>app.renderer.getContext().getError()),0);
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close();await server?.close()}
