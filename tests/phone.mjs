// On phones, even old recovery bookmarks must wait for an explicit opt-in.
import {chromium,webkit} from 'playwright-core';
import {preview} from 'vite';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';

const engine=process.argv[2]||'webkit';
const out=process.env.OUT||'../private/checks/film';
await mkdir(out,{recursive:true});
const browser=await ({webkit,chromium})[engine].launch({
  executablePath:process.env.TEST_BROWSER||(engine==='chromium'?process.env.CHROME||'/usr/bin/google-chrome':undefined)
});
const server=process.env.WORLD_URL?null:await preview({preview:{port:0,host:'127.0.0.1'}});
const url=process.env.WORLD_URL||'http://127.0.0.1:'+server.httpServer.address().port+'/';
try{
  for(const [model,ua,suffix,width,height] of [
    ['iPhone 14','iPhone; CPU iPhone OS 18_5 like Mac OS X','',390,844],
    ['iPhone recovery','iPhone; CPU iPhone OS 18_5 like Mac OS X','?safe=1',844,390],
    ['Android','Linux; Android 14; Pixel 8','?full=1&q=3',360,780],
    ['iPad desktop','Macintosh; Intel Mac OS X 10_15_7','?phone=1',1024,1366],
  ]){
    const problems=[],requests=[];
    const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true,deviceScaleFactor:3,
      userAgent:'Mozilla/5.0 ('+ua+') AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 '+(model.startsWith('iPad')?'':'Mobile/15E148 ')+'Safari/604.1'});
    page.on('pageerror',e=>problems.push(e.message));
    page.on('request',r=>{
      if(!r.url().startsWith('http'))return;
      const {origin,pathname}=new URL(r.url());
      // The hosted HTML adds its own same-origin traffic check.
      if(origin===new URL(url).origin&&pathname.startsWith('/cdn-cgi/challenge-platform/'))return;
      requests.push(pathname);
    });
    page.on('response',r=>{if(r.status()>=400)problems.push(r.status()+' '+r.url())});
    const nativeCopy=engine==='chromium'&&!suffix;
    if(nativeCopy)await page.context().grantPermissions(['clipboard-read','clipboard-write'],{origin:new URL(url).origin});
    await page.addInitScript(nativeCopy=>{
      const original=HTMLCanvasElement.prototype.getContext;
      window.contexts=[];
      HTMLCanvasElement.prototype.getContext=function(kind,...args){
        window.contexts.push(kind);
        return original.call(this,kind,...args);
      };
      if(/Macintosh/.test(navigator.userAgent))Object.defineProperty(navigator,'maxTouchPoints',{value:5});
      if(innerWidth===360)Object.defineProperty(navigator,'clipboard',{value:undefined});
      else if(!nativeCopy)Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{window.copied=text}}});
    },nativeCopy);
    await page.goto(url+suffix,{timeout:60000});
    await page.locator('#watch').waitFor();
    const enter=page.locator('#enter-world');
    assert.ok(await enter.isVisible());
    assert.equal((await enter.innerText()).trim(),'Enter the world');
    assert(!await page.getByText(/Lite|Device requirements/).count());
    assert.equal(await enter.getAttribute('href'),'/?ride=1');
    if(model==='iPhone recovery')assert.equal(page.url(),new URL('/',url).href);
    await page.evaluate(()=>document.fonts.ready);
    const info=await page.evaluate(()=>({contexts,scene:!!window.app,world:!!document.querySelector('#world'),
      fits:document.querySelector('.invitation').scrollWidth<=innerWidth,
      bytes:performance.getEntriesByType('resource').reduce((n,v)=>n+v.encodedBodySize,0)}));
    assert.deepEqual(info.contexts,[]);
    assert(info.fits&&!info.scene&&!info.world);
    assert(requests.every(path=>/^\/(?:$|orbit.svg$|assets\/(?:index-|invitation-|manrope-|newsreader-)|film\/sunrise.webp$)/.test(path)),requests);
    await page.screenshot({path:out+'/'+engine+'-'+width+'.png',scale:'css'});
    await page.locator('#copy').tap();
    const copied=nativeCopy?await page.evaluate(()=>navigator.clipboard.readText()):
      await page.evaluate(()=>window.copied||document.querySelector('input').value);
    assert.equal(copied,new URL('/',url).href);
    console.log(model,requests.length,info.bytes,'bytes, no game requests or canvas contexts');
    if(!suffix){
      await page.locator('#watch').tap();
      await page.waitForFunction(()=>document.querySelector('video').readyState>=1&&!document.querySelector('video').error||
        document.querySelector('dialog [role=status]').textContent.includes('couldn’t play'),null,{timeout:90000});
      if(await page.locator('#start-film').isVisible())await page.locator('#start-film').tap();
      if(await page.locator('video').evaluate(v=>v.paused))await page.locator('video').evaluate(v=>v.play());
      await page.waitForFunction(()=>document.querySelector('video').currentTime>.85);
      await page.setViewportSize({width:844,height:390});
      await page.waitForFunction(()=>innerWidth>innerHeight&&document.querySelector('video').currentTime>2);
      const metadata=await page.locator('video').evaluate(v=>[v.videoWidth,v.videoHeight,v.duration]);
      console.log('Trailer',metadata);assert.deepEqual(metadata.slice(0,2),[1920,1080]);assert(Math.abs(metadata[2]-82)<.1);
      await page.locator('video').evaluate(v=>v.currentTime=76);
      await page.waitForFunction(()=>{const v=document.querySelector('video');return !v.seeking&&v.currentTime>76.2});
      await page.locator('.leave').tap();
      await page.waitForFunction(()=>!document.querySelector('video').getAttribute('src'));
      assert.equal(await page.evaluate(()=>!!window.app||!!document.querySelector('dialog[open]')),false);
      await page.locator('#watch').tap();
      await page.locator('.leave').tap();
      await page.waitForFunction(()=>!document.querySelector('video').getAttribute('src'));
    }
    assert.deepEqual(problems,[]);await page.close();
  }
}finally{await browser.close();await server?.close()}
