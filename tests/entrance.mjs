// Exercise the real entry module, preflight and fallback UI on a built copy.
// For stall tests only, hold the main scene at zero and advance the clock.
import {strict as assert} from 'node:assert';
import {mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {preview} from 'vite';
import {chromium,webkit,firefox} from 'playwright-core';

const engine=process.argv[2]||'chromium';
const out=resolve(process.env.OUT||'../private/checks/entrance',engine);
await mkdir(out,{recursive:true});
const server=await preview({configFile:false,build:{outDir:resolve(process.env.DIST||'dist')},
  preview:{host:'127.0.0.1',port:0,open:false}});
const url='http://127.0.0.1:'+server.httpServer.address().port+'/';
let browser;
try{
  browser=await ({chromium,webkit,firefox})[engine].launch({
    executablePath:process.env.TEST_BROWSER||(engine==='chromium'?'/usr/bin/google-chrome':undefined)
  });
  for(const test of ['delayed','limited','lite','interrupted','prior-lite','stale','denied','blocked','trailer','no-script']){
    const page=await browser.newPage({viewport:{width:1440,height:900},javaScriptEnabled:test!=='no-script'});
    const errors=[],requests=[];
    page.on('pageerror',err=>errors.push(err.message));
    page.on('request',r=>{if(r.url().startsWith('http'))requests.push(new URL(r.url()).pathname)});
    const shot=async name=>{
      await page.evaluate(()=>document.fonts.ready);
      await page.screenshot({path:out+'/'+name+'.png',animations:'disabled'});
    };
    await page.addInitScript(reason=>{
      if(reason==='limited')Object.defineProperty(navigator,'deviceMemory',{value:2});
      if(['interrupted','prior-lite','stale'].includes(reason)){
        history.replaceState({asterOpening:{at:Date.now()-(reason==='stale'?200000:0),
          label:'Opening the garden',lite:reason==='prior-lite'}},'');
      }
      window.contexts=[];
      const native=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(kind,...args){
        contexts.push(kind);
        if(reason==='denied'&&kind==='webgl2')return null;
        return native.call(this,kind,...args);
      };
    },test);
    page.setDefaultTimeout(10000);
    if(['blocked','delayed','limited','stale','lite'].includes(test)){
      await page.clock.install();
      const blocked=test==='blocked';
      if(blocked)await page.route('**/assets/index-*.js',r=>r.abort());
      else await page.route('**/assets/main-*.js',r=>r.fulfill({contentType:'text/javascript',
        body:'export async function enter(){document.body.dataset.scene="requested"}'}));
      await page.goto(url+(test==='lite'?'?ride=lite':''));
      if(!blocked){
        await page.locator('#curtain[data-starting]').waitFor();
        await page.locator('body[data-scene="requested"]').waitFor();
        assert.deepEqual(await page.evaluate(()=>contexts),['webgl2']);
        assert(!requests.some(p=>p.includes('invitation')||p.includes('sunrise.webp')));
      }
      assert.equal(await page.locator('.invitation').count(),0);
      assert(!await page.locator('#system-note').isVisible());
      assert(!await page.locator('#lite-link').isVisible());
      if(test==='delayed')await shot('opening');
      const help=page.locator(blocked?'#boot-help':'#delayed');
      await page.clock.fastForward(50000);
      assert(!await help.isVisible());
      if(test==='limited'){
        await page.evaluate(()=>document.querySelector('progress').value=.2);
        await page.clock.fastForward(2000);
        await page.clock.fastForward(30000);
        assert(!await help.isVisible());
        await page.clock.fastForward(20000);
      }
      await page.clock.fastForward(12000);
      await help.waitFor();
      assert(!await page.getByText('Reload the world').count());
      const link=page.locator('#lite-link');
      assert.equal(await link.isVisible(),!blocked&&test!=='lite');
      if(blocked)assert.equal(await help.locator('a').getAttribute('href'),'/film/the-world-above.mp4');
      else{
        assert.match(await page.locator('#system-note').innerText(),/WebGL 2.*\s+.*8 GB/);
        assert.equal(await link.getAttribute('href'),'/?ride=lite');
      }
      await shot(test);
      if(!blocked){
        await page.evaluate(()=>document.querySelector('progress').value=.42);
        await page.clock.fastForward(2000);
        assert(!await help.isVisible());
      }
    }else if(test==='trailer'){
      await page.route('**/film/*.mp4',r=>r.abort());
      await page.goto(url+'?trailer=play');
      await page.locator('dialog [role=status]').filter({hasText:'couldn’t play'}).waitFor();
      await page.locator('dialog .leave').click();
      assert.deepEqual(await page.evaluate(()=>contexts),[]);
    }else if(test==='no-script'){
      await page.goto(url);
      assert(await page.locator('noscript a').isVisible());
    }else{
      await page.goto(url);
      await page.locator('.problem').waitFor();
      const denied=test==='denied';
      assert.deepEqual(await page.evaluate(()=>contexts),denied?['webgl2']:[]);
      assert(!requests.some(p=>p.startsWith('/assets/main-')));
      assert.match(await page.locator('.problem').innerText(),denied?/WebGL 2 is unavailable/:/Opening the garden/);
      assert.equal(await page.locator('.problem button').innerText(),test==='interrupted'?'Start in Lite':'Try again');
      assert(await page.locator('#system-note').isVisible());
      await shot(test);
      if(test==='interrupted'){
        await page.setViewportSize({width:390,height:844});
        await shot('phone');
      }
    }
    assert.deepEqual(errors,[]);
    console.log(engine,test,'OK');
    await page.close();
  }
}finally{await browser?.close();await server.close()}
