import {touchComputer} from './touch-computer.mjs';
// Break selected requests in a fresh browser context. Leave the document,
// JS, loaders, resource timing buffer and WebGL implementation untouched.
import {chromium} from 'playwright-core';
import {preview} from 'vite';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';

const server=await preview({configFile:false,build:{outDir:resolve(process.env.DIST||'dist')},
  preview:{host:'127.0.0.1',port:Number(process.env.PORT||0),strictPort:true,open:false}});
const base='http://127.0.0.1:'+server.httpServer.address().port+'/';
let browser;
try{
  browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome',
    args:['--enable-gpu','--ignore-gpu-blocklist','--use-angle=gl','--disable-dev-shm-usage','--mute-audio']});
  for(const touch of [true,false])await visit(touch);
  for(const [path,status,tries] of [
    ['/bed/sleep-compact.glb',503,3],
    ['/forest/plots.bin',404,1],
    ['/network/express.json',200,1],
    ['/geography/ground.bin',200,1],
    ['/visitor/plumage.webp',404,1],
    ['/windows/court/compact/light.webp',200,1]
  ])await terminal(path,status,tries);
}finally{
  await browser?.close();
  await server.close();
}

async function session(touch,run){
  const page=await browser.newPage({
    userAgent:touch?touchComputer:undefined,
    hasTouch:touch,deviceScaleFactor:touch?2:1,
    viewport:touch?{width:390,height:844}:{width:1920,height:1080}});
  const counts={},errors=[];
  let loads=0;
  page.on('pageerror',error=>errors.push(error.message));
  page.on('request',request=>{
    if(request.isNavigationRequest())loads++;
    const key=new URL(request.url()).pathname;
    counts[key]=(counts[key]||0)+1;
  });
  try{
    await run(page,counts);
    assert.equal(loads,1,'unexpected reload');
    assert.deepEqual(errors,[],'unhandled errors');
  }finally{await page.close()}
}

async function open(page,touch){
  await page.goto(base+'?adaptive=0&q='+(touch?0:2),{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.app||document.querySelector('#curtain .problem'),null,{timeout:150000});
}

async function visit(touch){
  await session(touch,async(page,counts)=>{
    const interrupted=[
      '/network/express.json','/visitor/flight.bin','/windows/court/rooms.bin',
      '/visitor/plumage.webp','/geography/ground.bin','/clouds/banks.bin',
      '/estate/plots.bin','/forest/plots.bin','/residents/quay.bin',
      '/flotilla/letters.webp','/cabinets/lanterns.bin','/intake/radiance.webp','/audio/room.mp3',
      '/soundings/irradiance2.bin',touch?'/sky/shelter-small.webp':'/sky/shelter.webp',
      touch?'/windows/court/compact/light.webp':'/windows/court/light.webp',
      touch?'/peninsula/houses/compact/sun.bin':'/peninsula/houses/full/sun.bin',
      ...(touch?[]:['/geography/land-10.webp'])
    ];
    const glb=touch?'/bed/sleep-compact.glb':'/bed/sleep.glb';
    const unexpected=[],intentional=new WeakSet();
    page.on('requestfailed',r=>{
      if(!intentional.has(r))unexpected.push(r.url()+' '+r.failure()?.errorText);
    });
    page.on('response',r=>{
      if(r.status()>=400&&!intentional.has(r.request()))unexpected.push(r.url()+' '+r.status());
    });
    page.on('console',m=>{
      const text=m.text();
      if(m.type()==='error'&&!text.startsWith('Failed to load resource')||
        /Rebuilding sparrow|Using district light|Running with base terrain|Keeping the long-range|Pipit uses/.test(text))
        unexpected.push(text);
    });
    for(const path of interrupted)
      await page.route(base+path.slice(1),route=>{
        intentional.add(route.request());
        return route.abort('connectionreset');
      },{times:1});
    await page.route(base+glb.slice(1),route=>{
      intentional.add(route.request());
      return route.fulfill({status:503,body:'busy'});
    },{times:2});
    await open(page,touch);
    if(await page.locator('.problem').count())console.error({unexpected,counts:Object.fromEntries(interrupted.map(p=>[p,counts[p]]))});
    const start=await page.evaluate(async()=>{
      if(!window.app)throw Error(document.querySelector('#curtain').innerText);
      app.time.freeze=true;
      const {land,houses,visitor,windows,indirect,renderer,settings,canvas}=app;
      await land.ground.pendingDetail;
      return {tier:settings.tier,compact:settings.compact,size:[canvas.width,canvas.height],
        hash:indirect.hash,stale:!!indirect.stale,positions:land.network.express.points.length,
        rooms:windows.uDwLayout.value.image.data.length,paint:windows.uDwLight.value.image.width,
        courts:land.city.stats.courts.padCount,houses:houses.stats.attached,
        bones:visitor.mesh.skeleton.bones.length,
        tiles:land.ground.parts.filter(p=>p.u.uTile.value.image.width===4096).length,
        draws:renderer.info.render.calls,gl:renderer.getContext().getError()};
    });
    assert.equal(start.tier,touch?0:2);
    assert.equal(start.compact,touch);
    assert.equal(start.gl,0);
    assert.ok(start.hash&&!start.stale&&start.draws&&start.positions&&start.bones&&start.courts&&start.houses);
    assert.equal(start.rooms,298*16*4);
    assert.equal(start.paint,touch?960:2048);
    assert.equal(start.tiles,touch?0:4);
    await page.keyboard.down('w');
    const travel=await page.evaluate(()=>{
      const before=app.user.p.z;
      for(let i=0;i<40;i++)app.step(1/30);
      return before-app.user.p.z;
    });
    await page.keyboard.up('w');
    assert.ok(travel>.25);
    await page.waitForFunction(()=>app.sound.status().decoded>=5);
    const flight=await page.evaluate(async()=>{
      const {user,draw,sounding,land}=app;
      user.pose([222.59,229,-583],0,0);draw(0);
      await sounding.ready();draw(0);
      const lod=sounding.stats().lod;
      const shaded=sounding.mesh.geometry.attributes.irradiance.array.some(v=>v!==255);
      user.pose([0,248,-2630],0,.1);draw(0);draw(0);
      const n=land.ceiling.supports.plan.find(n=>n.code==='A03');
      user.pose([n.s+24,n.elevation+41,n.z+29],.7,-.5);draw(0);
      return {lod,shaded};
    });
    assert.deepEqual(flight,{lod:2,shaded:true});
    await page.waitForFunction(()=>{
      app.draw(0);
      return app.land.ceiling.supports.group.children[0].material.uniforms.sReady?.value===1;
    },null,{polling:120,timeout:30000});
    const end=await page.evaluate(()=>{
      app.user.reset();app.user.align(0,true);app.draw(0);
      const gl=app.renderer.getContext();
      return {missing:app.sound.status().missing,failures:app.depot.failures,gl:gl.getError(),lost:gl.isContextLost()};
    });
    console.log({start,flight,travel,end,attempts:Object.fromEntries([...interrupted,glb].map(p=>[p,counts[p]])),unexpected});
    assert.deepEqual(end,{missing:[],failures:[],gl:0,lost:false});
    assert.deepEqual(unexpected,[]);
    assert.equal(counts[glb],3);
    for(const path of interrupted)assert.equal(counts[path],2,path);
  });
}

async function terminal(path,status,tries){
  await session(true,async(page,counts)=>{
    await page.route(base+path.slice(1),r=>r.fulfill({status,body:'bad bytes',
      contentType:path.endsWith('.webp')?'image/webp':'application/octet-stream'}));
    await open(page,true);
    assert.equal(await page.locator('.problem h2').innerText(),'Unable to enter');
    await page.waitForTimeout(1200);
    assert.equal(counts[path],tries,path);
    assert.ok(await page.locator('.problem button').isVisible());
    assert.equal(await page.evaluate(()=>!!window.app||!!history.state?.tamarindRecovery),false);
    console.log({path,status,tries});
  });
}
