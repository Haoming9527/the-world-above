// Run after npm run build. Repeat with --touch for a phone viewport, the
// opt-in mobile entrance and real touch events. WORLD_URL can point at a server.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {preview} from 'vite';
import {launch} from './browser.mjs';
import {S,HALF,Z,ground} from '../src/fold/route.js';
import {touch as bellTouch,trip,returnAt} from '../src/riding/bell.js';

const touch=process.argv.includes('--touch');
const out=(process.env.OUT||'../private/checks/riding')+(touch?'/touch':'/desktop');
await mkdir(out,{recursive:true});
const server=process.env.WORLD_URL?null:await preview({preview:{port:0,host:'127.0.0.1'}});
const address=new URL(process.env.WORLD_URL||'http://127.0.0.1:'+server.httpServer.address().port+'/');
const width=touch?390:1280,height=touch?844:720;
const {browser,page,errors}=await launch({url:null,width,height,touch,debug:!!process.env.DEBUG})
  .catch(async e=>{await server?.close();throw e});
const client=await page.context().newCDPSession(page);
const shots=[];
const snapshot=()=>page.evaluate(()=>{
  const {bikes:b,user:u,camera:c,world}=app,r=b.active;
  const p=u.p.toArray(),eye=c.position.toArray(),dir=c.getWorldDirection(u.p.clone()).toArray();
  if(![...p,...eye,...dir,c.fov,u.yaw,u.pitch].every(Number.isFinite))throw Error('Invalid camera or user position');
  if(r&&![r.speed,r.yaw,r.steer,r.spin,r.crank,r.lean,r.pitch,...r.p.toArray()].every(Number.isFinite))
    throw Error('Invalid bicycle state');
  const model=(r||b.near)?.model?.root;
  if(model){
    // A backwards contact-pitch calculation can bury an otherwise working
    // vehicle and rider under the road, leaving only the contact decals.
    let upright=false;
    const localUp=u.p.clone().setFromMatrixColumn(model.matrixWorld,1);
    model.traverseVisible(m=>{
      if(m.isSkinnedMesh&&m.material.visible&&u.p.clone().setFromMatrixColumn(m.matrixWorld,1).dot(localUp)>.98)
        upright=true;
    });
    if(!upright)throw Error('Bicycle frame missing or inverted relative to the road');
  }
  return {p,eye,dir,fov:c.fov,yaw:u.yaw,area:world.describe(u).title,flying:u.flight,
    prompt:document.querySelector('#approach')?.textContent,notice:document.querySelector('#toast')?.textContent,
    nearby:!!b.near,personal:b.personal?.p.toArray(),count:b.moved.length,
    ride:r?{personal:b.personal===r,parked:b.parked.indexOf(r),speed:r.speed,grounded:r.grounded,
      yaw:r.yaw,steer:r.steer,spin:r.spin,crank:r.crank,lean:r.lean,third:r.third,bell:r.bell,strikes:r.strikes,
      pitch:r.pitch,speedometer:document.querySelector('#bike-speed')?.textContent}:null};
});
const shot=async name=>{
  const state=await snapshot();
  shots.push({name,...state});
  console.log(name,state.p.map(v=>v.toFixed(2)).join(' '),state.ride?.speed?.toFixed(2)??'walking');
  await page.screenshot({path:out+'/'+name+'.png',scale:'css'});
  return state;
};
const distance=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
// Let the production loop initialize the actual HUD. Then advance the same
// pipeline under a repeatable simulation clock, retaining input and draw calls.
const advance=async(seconds=.04)=>page.evaluate(s=>{
  const count=Math.ceil(s/.08);
  const trace=[];
  for(let i=0;i<count;i++){
    app.step(s/count);
    const r=app.bikes.active;
    if(r)trace.push({p:r.p.toArray(),yaw:r.yaw,grounded:r.grounded,speed:r.speed});
  }
  return trace;
},seconds);
const startAt=async(p,yaw=0,pitch=-.21)=>{
  await page.evaluate(args=>{
    if(app.bikes.active)throw Error('Finish riding before setting the next route');
    app.user.pose(...args);
  },[p,yaw,pitch]);
  await advance();
};
const contact=(type,x=0,y=0)=>client.send('Input.dispatchTouchEvent',{
  type,touchPoints:type==='touchEnd'?[]:[{id:1,force:1,x,y}]
});
async function move(seconds,key,sprint=false){
  if(touch){
    const x=Math.round(width*.21),y=Math.round(height*.69),d=sprint?86:47;
    await contact('touchStart',x,y);
    await contact('touchMove',x+(key==='a'?-d:key==='d'?d:0),y+(key==='w'?-d:key==='s'?d:0));
  }else{
    if(sprint)await page.keyboard.down('Shift');
    await page.keyboard.down(key);
  }
  try{return await advance(seconds)}
  finally{
    if(touch)await contact('touchEnd');
    else{
      await page.keyboard.up(key);
      if(sprint)await page.keyboard.up('Shift');
    }
  }
}
async function command(button,key){
  if(touch)await page.locator(button==='mount'?'#approach':'[data-click="'+button+'"]').tap({timeout:6000});
  else await page.keyboard.press(key);
}
async function expectState(condition){
  await page.waitForFunction(condition,null,{timeout:8000}).catch(async e=>{
    console.error('Transition failed',await snapshot());
    throw e;
  });
}
async function summon(){
  await command('summon','b');
  await expectState(()=>app.bikes.personal);
  await advance();
  const s=await snapshot();
  assert.ok(s.nearby&&/ride bicycle/i.test(s.prompt),JSON.stringify(s));
  assert.ok(distance(s.p,s.personal)<3,'Bicycle is out of reach');
  assert.equal(await page.evaluate(()=>app.bikes.moved.filter(r=>r===app.bikes.personal).length),1);
}
async function mount(){
  await command('mount','e');
  await expectState(()=>!!app.bikes.active);
  await advance(.63);
  return snapshot();
}
async function dismount(){
  await command('dismount','e');
  await advance(.7);
  await expectState(()=>!app.bikes.active);
  assert.equal(await page.locator('#bike-speed').isVisible(),false);
}
async function begin(){
  if(touch){
    await client.send('Emulation.setUserAgentOverride',{
      userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1',
      platform:'iPhone'
    });
    await client.send('Emulation.setDeviceMetricsOverride',{width,height,mobile:true,deviceScaleFactor:1});
  }
  await page.goto(address.href,{waitUntil:'domcontentloaded',timeout:60000});
  if(touch)await page.locator('#enter-world').tap({timeout:20000});
  await page.waitForFunction(()=>!!window.app||document.querySelector('#curtain .problem'),null,{timeout:180000});
  const info=await page.evaluate(()=>{
    if(!window.app)throw Error(document.body.innerText.slice(0,300));
    app.time.freeze=true;
    app.time.elapsed=1.625;
    app.time.rate=0;
    const gl=app.renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
    return {device:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),
      size:[app.canvas.width,app.canvas.height],tier:app.settings.tier,mobile:app.settings.mobile,
      docked:app.bikes.parked.filter(r=>r.docked).length,inventory:app.bikes.parked.length,loaded:app.bikes.parked.filter(r=>r.load).length};
  });
  console.log('Renderer and inventory',info);
  if(touch)assert.equal(info.mobile,true);
  assert.ok(info.docked>=8&&info.inventory>info.docked);
  await page.locator('#curtain').waitFor({state:'hidden'});
  await advance();
  if(!touch){
    await page.keyboard.press('b');
    await advance();
    assert.equal(await page.evaluate(()=>app.bikes.personal==null),true,'Unexpected bicycle inside apartment');
  }
}
async function personalRide(){
  await startAt([0,.119,-11.2]);
  await summon();
  const waiting=await shot('summoned');
  assert.ok(waiting.personal[2]<waiting.p[2]);
  const start=await mount();
  assert.ok(start.ride.personal);
  assert.ok(!start.ride.third);
  await move(1.25,'w');
  const pedalled=await shot('pedalling');
  assert.ok(pedalled.ride.speed>1&&pedalled.ride.crank!==start.ride.crank&&pedalled.ride.spin!==start.ride.spin);
  assert.ok(await page.locator('#bike-speed').isVisible());
  assert.ok(Math.abs(parseFloat(pedalled.ride.speedometer)-pedalled.ride.speed*3.6)<1.5);
  await move(1.25,'w',true);
  const sprint=await snapshot();
  assert.ok(sprint.ride.speed>pedalled.ride.speed+1);
  await advance(.32);
  const coast=await snapshot();
  assert.ok(coast.ride.speed>1&&coast.ride.speed<sprint.ride.speed&&coast.ride.spin!==sprint.ride.spin);
  assert.equal(coast.ride.crank,sprint.ride.crank);
  await command('bell','r');
  assert.equal((await snapshot()).ride.strikes,coast.ride.strikes,'Bell sounded before the rider reached it');
  await command('camera','c');
  await advance(.8);
  const chase=await shot('chase');
  assert.ok(chase.ride.third&&chase.ride.bell>coast.ride.bell);
  assert.equal(chase.ride.strikes,coast.ride.strikes+1,'Camera toggle interrupted or repeated the strike');
  assert.ok(distance(chase.p,chase.eye)>2.3);
  if(touch){
    await contact('touchStart',250,360);await contact('touchMove',340,358);await contact('touchEnd');
  }else{
    await page.mouse.move(710,345);await page.mouse.down();await page.mouse.move(824,344,{steps:3});await page.mouse.up();
  }
  await advance(.16);
  const looking=await snapshot();
  assert.ok(distance(chase.dir,looking.dir)>.05,'Free look did not change the camera');
  assert.ok(Math.abs(chase.ride.yaw-looking.ride.yaw)<.02,'Looking steered the bike');
  await command('hop','Space');
  const hop=await advance(.78);
  assert.ok(hop.some(p=>!p.grounded)&&hop.at(-1).grounded);
  assert.ok(Math.max(...hop.map(s=>s.p[1]))>looking.p[1]+.08);
  await move(.24,'d');
  const turn=await shot('right');
  assert.ok(turn.ride.yaw<looking.ride.yaw&&turn.ride.steer<0&&turn.ride.lean<0);
  await move(.32,'a');
  const counter=await snapshot();
  assert.ok(counter.ride.steer>0&&counter.ride.yaw>turn.ride.yaw);
  await move(1.45,'s');
  const stop=await snapshot();
  assert.ok(stop.ride.speed<.1&&distance(stop.p,counter.p)<5.5,'Emergency stop exceeded the available lane');
  await command('camera','c');await advance(.76);
  assert.equal((await snapshot()).ride.third,false);
  await dismount();
  const off=await shot('parked');
  assert.ok(distance(off.personal,stop.p)<.3&&distance(off.p,off.personal)>.25);
  assert.ok((await mount()).ride.personal,'Could not remount own bicycle');
  await dismount();
  const after=await snapshot();
  await move(.75,'s');
  assert.ok(distance(after.p,(await snapshot()).p)>.3,'Could not walk away');
}
async function bridge(){
  await startAt([S,ground(16),Z(16)]);
  await summon();
  assert.equal((await snapshot()).count,1);
  const start=await mount();
  await move(2.2,'w',true);
  const up=await shot('bridge');
  assert.ok(up.ride.pitch>.035&&up.p[1]>start.p[1]+.15,'Bridge slope did not raise both wheels');
  await move(1.3,'s');await dismount();
  // Deliberately ride directly into the masonry parapet.
  await startAt([S-.72,ground(73,-.72),Z(73)],-Math.PI/2);
  await summon();await mount();
  const hit=await move(2.1,'w',true);
  assert.ok(hit.length>0&&hit.every(v=>v.p[0]<S+HALF-.55),'Front axle crossed bridge rail');
  assert.ok(hit.at(-1).speed<.25&&hit.at(-1).p[0]>S+1.15,'Bicycle did not stop at the parapet');
  await shot('rail');
  await dismount();
}
async function borrow(name,p,yaw,docked){
  await startAt(p,yaw,-.47);
  const index=await page.evaluate(()=>app.bikes.parked.indexOf(app.bikes.near));
  assert.ok(index>=0,'No parked bike at '+name);
  assert.equal(await page.evaluate(i=>app.bikes.parked[i].docked,index),docked);
  const personal=(await snapshot()).personal;
  const r=await mount();
  assert.equal(r.ride.parked,index);
  assert.ok(await page.evaluate(i=>app.bikes.parked[i].taken,index));
  await command('bell','r');
  await move(.85,'w');
  const rolling=await shot(name);
  assert.equal(rolling.ride.strikes,1,'Borrowed bike bell did not strike once');
  assert.ok(distance(rolling.p,r.p)>.2,'Could not ride away at '+name);
  await move(1,'s');await dismount();
  assert.deepEqual((await snapshot()).personal,personal);
  assert.equal((await mount()).ride.parked,index,'Borrowed bicycle lost its identity');
  await dismount();
}
async function returnHome(){
  await startAt([0,.119,-15]);
  await summon();await mount();
  await command('bell','r');
  const pauseAt=(bellTouch+trip)/2;
  await advance(pauseAt);
  await command('options','m');
  const menu=page.locator('#teleport');
  await page.locator('#options').waitFor();
  // The focused settings dialog owns keyboard input, including the bell
  // and home shortcut. Dismissal must not queue a jump or dismount.
  const before=await snapshot();
  for(const key of ['w','a','b','c','r','e'])await page.keyboard.press(key);
  await advance(.24);
  const paused=await snapshot();
  assert.deepEqual(paused.p,before.p);
  assert.equal(paused.ride?.third,before.ride.third);
  assert.equal(paused.ride?.bell,before.ride.bell);
  assert.equal(before.ride.strikes,0);
  assert.equal(paused.ride.strikes,0,'The bell fired in the paused menu');
  assert.equal(paused.count,before.count);
  assert.ok(await page.evaluate(()=>app.ui.busy&&!app.input.pressedKeys.size));
  await page.getByRole('button',{name:'Close settings',exact:true}).click();
  await advance((trip+returnAt)/2-pauseAt);
  assert.equal((await snapshot()).ride.strikes,1,'Opening settings swallowed the bell');
  await command('options','m');
  await page.locator('#options').waitFor();
  if(!await menu.evaluate(d=>d.open))await menu.locator('summary').click();
  await page.locator('[data-place="balcony"]').click();
  await advance(.1);
  const balcony=await snapshot();
  assert.ok(!balcony.ride&&!balcony.flying&&balcony.area==='The balcony');
  if(!touch){
    await page.keyboard.press('r');await advance();
    assert.ok(await page.evaluate(()=>app.user.sitting&&app.user.local&&!app.bikes.active));
  }
}
try{
  await begin();
  await personalRide();
  if(!touch){
    await bridge();
    await borrow('rack',[-4.9,.119,-30.037],Math.PI/2,true);
    await borrow('garden',[56.9,0,-92.9],.27,false);
  }
  await returnHome();
  assert.equal(await page.evaluate(()=>app.renderer.getContext().getError()),0);
  assert.deepEqual(errors,[]);
  console.log('Ride passed',touch?'phone emulation':'desktop');
}catch(e){
  console.error('Last state',await snapshot().catch(()=>null));
  await page.screenshot({path:out+'/failure.png'}).catch(()=>{});
  throw e;
}finally{
  await writeFile(out+'/report.json',JSON.stringify({shots,errors},null,2));
  await browser.close();await server?.close();
}
