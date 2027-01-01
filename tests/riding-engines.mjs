// Cross-engine smoke test for a built release. Supply TEST_BROWSER to use a
// local Playwright launcher. WebKit emulates a touch phone, Firefox a desktop.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {firefox,webkit} from 'playwright-core';
import {preview} from 'vite';
import {trip} from '../src/riding/bell.js';

const engine=process.argv[2]||'webkit',mobile=engine==='webkit';
assert(mobile||engine==='firefox','Use webkit or firefox');
const out=resolve(process.env.OUT||'../private/checks/riding/engines',engine);
await mkdir(out,{recursive:true});
const report={engine,mobile,errors:[],views:[]};
let browser,server;
try{
  browser=await (mobile?webkit:firefox).launch({executablePath:process.env.TEST_BROWSER});
  report.version=browser.version();
  let url=process.env.WORLD_URL;
  if(!url){
    server=await preview({configFile:false,build:{outDir:resolve(process.env.DIST||'dist')},
      preview:{host:'127.0.0.1',port:0,open:false}});
    url='http://127.0.0.1:'+server.httpServer.address().port+'/';
  }
  const page=await browser.newPage(mobile?{isMobile:true,hasTouch:true,
    viewport:{width:390,height:844},deviceScaleFactor:2,
    userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1'}:
    {viewport:{width:1024,height:576}});
  const error=m=>{report.errors.push(m);if(report.errors.length<5)console.error(m.slice(-1500))};
  page.on('console',m=>{if(m.type()==='error')error(m.text())});
  page.on('pageerror',e=>error(e.message));
  page.on('crash',()=>error('Tab terminated'));
  page.on('response',r=>{if(r.status()>=400)error(r.status()+' '+r.url())});
  page.on('requestfailed',r=>error(r.url()+' '+r.failure()?.errorText));
  await page.goto(url,{waitUntil:'domcontentloaded'});
  if(mobile){
    await page.locator('#enter-world').tap();
    await page.locator('#world').waitFor();
  }
  await page.waitForFunction(()=>window.app||document.querySelector('#curtain .problem'),null,{timeout:180000});
  report.ready=await page.evaluate(()=>{
    if(!window.app)throw Error(document.body.innerText.slice(0,400));
    app.time.freeze=true;
    app.time.elapsed=1.625;
    app.user.pose([0,.119,-11.2],0,-.24);
    app.step(.04);
    return {size:[app.canvas.width,app.canvas.height],tier:app.settings.tier,mobile:app.settings.mobile};
  });
  console.log(engine,report.version,report.ready);
  assert.equal(report.ready.mobile,mobile);
  await page.locator('#curtain').waitFor({state:'hidden'});
  const command=(selector,key)=>mobile?page.locator(selector).tap():page.keyboard.press(key);
  const frame=.075;
  const advance=async(n,key)=>{
    if(key)await page.keyboard.down(key);
    try{await page.evaluate(([n,dt])=>{for(let i=0;i<n;i++)app.step(dt)},[n,frame])}
    finally{if(key)await page.keyboard.up(key)}
  };
  async function capture(name){
    const view=await page.evaluate(()=>{
      const {user,bikes,camera,renderer}=app;
      return {speed:bikes.active?.speed,third:bikes.active?.third,strikes:bikes.active?.strikes,xyz:user.p.toArray(),
        eye:camera.position.toArray(),gl:renderer.getContext().getError(),riding:!!bikes.active,
        personal:bikes.personal?.model?.root.visible};
    });
    console.log(name,view.xyz,view.speed);
    report.views.push({name,...view});
    assert.equal(view.gl,0);
    assert.ok(view.personal&&view.eye.every(Number.isFinite));
    await page.screenshot({path:out+'/'+name+'.png',scale:'css'});
    return view;
  }
  await command('[data-click="summon"]','b');
  await page.waitForFunction(()=>!!app.bikes.personal);
  await advance(2);
  assert.match(await page.locator('#approach').innerText(),/ride bicycle/i);
  await command('#approach','e');
  await page.waitForFunction(()=>!!app.bikes.active);
  await advance(9);
  const start=await capture('mounted');
  assert.ok(start.riding&&!start.third);
  await advance(19,'w');
  const moving=await capture('pedalling');
  assert.ok(moving.speed>1.5&&moving.xyz[2]<start.xyz[2]-1);
  await command('[data-click="bell"]','r');
  await advance(Math.ceil(trip/frame)-1);
  assert.equal(await page.evaluate(()=>app.bikes.active.strikes),0);
  await advance(1);
  assert.equal((await capture('ring')).strikes,1);
  await command('[data-click="camera"]','c');
  await advance(10);
  const chase=await capture('chase');
  assert.ok(chase.third&&Math.hypot(...chase.eye.map((x,i)=>x-chase.xyz[i]))>2.3);
  await advance(12,'s');
  assert.ok(await page.evaluate(()=>app.bikes.active.speed<.1),'Brake did not stop the bicycle');
  await command('[data-click="dismount"]','e');
  await advance(11);
  const off=await capture('walking');
  assert.ok(!off.riding);
  // A bike in the station rack must use the same controls as a summoned one.
  await page.evaluate(()=>app.user.pose([-4.9,.119,-30.037],Math.PI/2,-.47));
  await advance(4);
  const index=await page.evaluate(()=>app.bikes.parked.indexOf(app.bikes.near));
  assert.ok(index>=0,'No bicycle at the station rack');
  await command('#approach','e');
  await page.waitForFunction(i=>app.bikes.active===app.bikes.parked[i],index);
  await advance(9);
  await command('[data-click="bell"]','r');
  await advance(11,'w');
  const rack=await capture('rack');
  assert.ok(rack.speed>.5&&rack.riding&&rack.strikes===1);
  assert.deepEqual(report.errors,[]);
  report.passed=true;
}finally{
  await writeFile(out+'/report.json',JSON.stringify(report,null,2));
  await browser?.close();await server?.close();
}
