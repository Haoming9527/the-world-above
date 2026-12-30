// Run on the release build with the normal animation loop and real menu events.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {preview} from 'vite';
import {launch} from './browser.mjs';
import {places} from '../src/visitor/places.js';

const out=process.argv[2]||'../private/checks/teleport';
await mkdir(out,{recursive:true});
const server=process.env.WORLD_URL?null:await preview({preview:{port:0,host:'127.0.0.1'}});
const url=process.env.WORLD_URL||'http://127.0.0.1:'+server.httpServer.address().port+'/';
const {browser,page,errors}=await launch({url,width:1440,height:900,debug:true});
const shot=name=>page.screenshot({path:out+'/'+name+'.jpg',quality:91});
const menu=page.locator('#options'),picker=page.locator('#teleport');
try{
  await page.waitForSelector('#curtain.ready',{state:'attached'});
  await page.locator('#curtain').waitFor({state:'hidden'});
  await shot('first');
  const info=await page.evaluate(()=>{
    const {time,land,settings}=app;
    time.rate=0;
    return {hour:time.hour,tier:settings.tier,texture:land.survey.land.map.isDataTexture};
  });
  assert.ok(info.texture,'Elevation must be in a 2D texture');
  assert.equal(new Set(places.map(p=>p.id)).size,places.length);
  async function choose(place,initial=false){
    await page.keyboard.press('m');
    await menu.waitFor();
    if(!await picker.evaluate(d=>d.open))await picker.locator('summary').click();
    if(initial){
      await page.waitForTimeout(380);
      await shot('destinations');
      assert.equal(await picker.locator('[data-place]').count(),places.length);
    }
    assert.ok(await menu.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    const button=picker.locator('[data-place="'+place.id+'"]');
    if(initial){await button.focus();await page.keyboard.press('Enter')}
    else await button.click();
    await menu.waitFor({state:'hidden'});
    await page.waitForFunction(()=>app.view.emulsion.age>=2||!app.view.emulsion.enabled);
    const state=await page.evaluate(()=>{
      const {user,world,trip,actions,input,renderer,settings,time}=app;
      const p=user.p.clone();
      const supported=world.support(p,p.x,p.y,p.z);
      return {pos:user.p.toArray(),supported,y:p.y,speed:user.speed,gl:renderer.getContext().getError(),
        active:!!(user.flight||world.aboard||trip.active||actions.focus||input.pressedKeys.size),
        focus:document.activeElement.id,hour:time.hour,tier:settings.tier};
    });
    console.log(place.id,state.pos,state.supported,state.gl);
    assert.ok(state.supported&&!state.active&&state.speed<.001,place.id);
    assert.ok(Math.abs(state.y-state.pos[1])<.002);
    assert.ok(Math.hypot(...state.pos.map((v,i)=>v-place.pose[0][i]))<.1,place.id);
    assert.equal(state.gl,0);assert.equal(state.focus,'world');
    assert.equal(state.tier,info.tier);assert.equal(state.hour,info.hour);
    if(initial||['ridge','station','market','pier','wheat'].includes(place.id))await shot(place.id);
    await page.keyboard.down('w');
    try{
      await page.waitForFunction(([x,,z])=>Math.hypot(app.user.p.x-x,app.user.p.z-z)>.19,state.pos,{timeout:5000});
    }finally{await page.keyboard.up('w')}
  }
  const balcony=places.find(p=>p.id==='balcony');
  await choose(balcony,true);
  await page.keyboard.press('f');
  await page.waitForFunction(()=>app.user.flight);
  for(const place of places)if(place!==balcony){
    await choose(place);
    if(place.id==='apartment'){
      await page.evaluate(()=>app.actions.inspect({eye:app.camera.position.clone(),target:app.camera.position.clone().add(app.user.forward)}));
      await page.waitForFunction(()=>!!app.actions.focus);
    }
    if(place.id==='pier'){
      assert.ok(await page.evaluate(()=>app.trip.embark()));
      await page.waitForFunction(()=>app.trip.active);
    }
  }
  await page.keyboard.press('r');
  await page.waitForFunction(()=>app.user.sitting&&app.user.local&&!app.trip.active);
  await page.setViewportSize({width:390,height:730});
  await page.locator('[data-click="options"]').click();
  if(!await picker.evaluate(d=>d.open))await picker.locator('summary').click();
  assert.ok(await menu.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  await picker.locator('[data-place="balcony"]').click();
  await page.waitForFunction(()=>app.listen.area.zone==='balcony');
  assert.deepEqual(errors,[]);
  console.log(places.length+' walkable destinations. Flight, focus, ferry, keyboard, home and narrow menu passed.');
}finally{await browser.close();await server?.close()}
