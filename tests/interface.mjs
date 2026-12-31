import {launch} from './browser.mjs';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';

const touch=process.argv.includes('--touch');
const {width,height}=touch?{width:414,height:896}:{width:1480,height:924};
const directory=(process.env.OUT||'../private/checks/interaction')+(touch?'/mobile':'/desktop');
await mkdir(directory,{recursive:true});
const {page,browser,errors,requests,log}=await launch({
  width,height,touch,dpr:touch?2:1,
  url:process.env.WORLD_URL||'http://127.0.0.1:5178/',debug:true,wait:false
});
const shot=name=>page.screenshot({path:directory+'/'+name+'.png',scale:'css'});
const check=async()=>page.evaluate(()=>{
  const a=window.app;
  if(!a)throw Error(document.body.innerText.slice(0,260));
  const dom=document.getElementById('options');
  return {first:a.camera.position.toArray(),width:a.canvas.width,height:a.canvas.height,reduced:a.settings.reduce,tier:a.settings.tier,
    loading:!document.getElementById('curtain').classList.contains('ready'),
    light:a.indirect.hash,stale:!!a.indirect.stale,audio:a.sound.status().state,
    menu:dom.open,menuW:dom.offsetWidth,extra:dom.scrollWidth-dom.clientWidth,hour:a.time.hour,phase:a.user.phase,
    frames:a.renderer.info.render.frame,flight:a.user.flight,zone:a.listen?.area?.zone||'unknown'};
});
async function press(selector){
  const b=page.locator(selector);
  if(touch)await b.tap({timeout:6000});
  else await b.click({timeout:6000});
}
try{
  await page.waitForFunction(()=>document.querySelector('#curtain')?.offsetWidth>0);
  assert.equal(await page.locator('.invitation').count(),0);
  assert(!await page.locator('#lite-link').isVisible());
  assert(!await page.locator('#system-note').isVisible());
  await page.evaluate(()=>document.fonts.ready);
  await shot('cover');
  await page.waitForFunction(()=>window.app||document.querySelector('#curtain .problem'),{},{timeout:70000});
  await page.waitForTimeout(2430);
  const results={};results.first=await check();
  console.log('Arrived',results.first);
  assert.ok(!results.first.stale);
  await shot('arrive');
  await press('[data-click="options"]');
  await page.waitForTimeout(390);results.menu=await check();
  assert.ok(results.menu.menu&&results.menu.extra<4);
  await shot('menu');
  await press('[data-hour="3"]');
  await page.waitForFunction(()=>app.time.hour>21.95&&app.time.hour<22.2,{},{timeout:15000});
  await press('[data-tier="'+(touch?1:0)+'"]');
  await page.waitForFunction(tier=>app.settings.tier===tier,touch?1:0);
  await page.waitForTimeout(850);results.other=await check();
  await press('[data-click="motion"]');
  await press('button.continue');
  await page.waitForTimeout(760);
  await shot('night');
  if(touch){
    await page.setViewportSize({width:height,height:width});
    await page.waitForTimeout(820);await shot('landscape');
    await page.setViewportSize({width,height});await page.waitForTimeout(280);
  }
  await press('[data-click="time"]');await press('[data-hour="0"]');
  await press('[data-tier="'+results.first.tier+'"]');await press('[data-click="motion"]');
  await press('.quick-actions [data-click="fly"]');
  await page.waitForFunction(()=>app.user.flight);
  await page.waitForTimeout(420);results.fly=await check();
  assert.ok(!results.fly.menu&&results.fly.flight);
  await shot('flight');
  if(!touch){
    await page.keyboard.down('Space');await page.waitForTimeout(500);await page.keyboard.up('Space');
    await page.keyboard.press('r');
    await page.keyboard.press('v');
    await page.waitForTimeout(560);
    const fullscreen=await page.evaluate(()=>!!document.fullscreenElement);
    console.log('Fullscreen',fullscreen);results.fullscreen=fullscreen;
    if(fullscreen)await page.keyboard.press('v');
    await page.keyboard.press('h');
    await page.waitForFunction(()=>document.getElementById('options').open);
    await page.keyboard.press('Escape');
  }else{
    await press('#land');
    await press('[data-click="options"]');await press('[data-click="home"]');
  }
  await page.waitForTimeout(470);
  results.done=await check();results.requests=requests.length;results.errors=errors.slice(0,5);
  assert.ok(!results.done.menu&&!results.done.flight);
  await writeFile(directory+'/run.json',JSON.stringify({results,requests,log:log.slice(0,20)},null,2));
  console.log(results);
  assert.deepEqual(errors.slice(0,3),[]);
} catch(e) {
  console.log('status',await check().catch(e=>e.message));
  await shot('interrupted');
  throw e;
} finally{await browser.close()}
