import {launch} from './browser.mjs';
import {strict as assert} from 'node:assert';
const base=process.env.WORLD_URL||'http://127.0.0.1:5178/';
const tests=process.argv.length>2?process.argv.slice(2):['missing','asset','boot','play'];
for(const id of tests){
  const {page,browser,requests}=await launch({width:390,height:844,dpr:2,touch:true,url:null});
  try{
    let loads=0;
    console.log('checking',id);
    page.on('response',r=>{if(r.request().isNavigationRequest()&&r.frame()===page.mainFrame())loads++});
    const unhandled=[];
    page.on('pageerror',e=>unhandled.push(e.message));
    await page.addInitScript(caseID=>{
      // Force even a saved Ultra preference and a disabled adaptive setting
      // out of the recovery path, without changing stored preferences.
      if(!localStorage.getItem('aster.prefs'))localStorage.setItem('aster.prefs',JSON.stringify({tier:3,adaptive:false}));
      const get=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(type,options){
        if(type==='webgl2'&&this.id==='world'){
          if(caseID==='missing')return null;
          const ctx=get.call(this,type,options);
          if(caseID==='boot'&&!sessionStorage.getItem('fault')){
            sessionStorage.setItem('fault','boot');
            const ext=ctx.getExtension('WEBGL_lose_context');
            window.restoreGraphics=()=>ext.restoreContext();
            setTimeout(()=>ext.loseContext(),230);
          }
          return ctx;
        }
        return get.call(this,type,options);
      };
    },id);
    if(id==='asset')await page.route('**/bed/sleep-compact.glb',r=>r.fulfill({status:404,body:'test'}),{times:1});
    await page.goto(base+'?freeze&q=2',{waitUntil:'domcontentloaded'});
    const title=page.locator('.problem h2');
    async function restored(){
      await title.waitFor({timeout:50000});
      assert.equal(await title.innerText(),'The view was interrupted');
      await page.evaluate(()=>restoreGraphics());
      await page.waitForTimeout(1100);
      assert.equal(loads,1);
      assert(await title.isVisible());
      await page.keyboard.press('m');
      assert.equal(await page.locator('dialog[open]').count(),0);
      await page.getByRole('button',{name:'Start in Lite'}).tap();
      await wait();
    }
    const wait=async()=>page.waitForFunction(()=>window.app&&document.querySelector('#curtain.ready'),null,{timeout:120000});
    if(id==='asset'||id==='missing'){
      await title.waitFor({timeout:60000});
      assert.equal(await title.innerText(),id==='missing'?'WebGL 2 is unavailable':'Unable to enter');
      const label=await page.locator('.problem p').innerText();
      assert.ok(label.includes(id==='missing'?'graphics acceleration':'connection'));
      assert.match(await page.locator('.problem #system-note').innerText(),/8 GB/);
      if(id==='missing'){
        assert(!requests.some(url=>/\/(?:assets\/main-|src\/main\.js)/.test(url)));
        assert.equal(await page.locator('.problem button').innerText(),'Try again');
        console.log(id,label);continue;
      }
      await page.locator('.problem button').tap();
      await wait();
    }else if(id==='play'){
      await wait();
      await page.evaluate(()=>{
        const ext=app.renderer.getContext().getExtension('WEBGL_lose_context');
        document.querySelector('dialog')?.showModal();
        window.restoreGraphics=()=>ext.restoreContext();
        ext.loseContext();
      });
      await restored();
    }else if(id==='boot'){
      await restored();
    }else throw Error(id);
    const state=await page.evaluate(()=>{
      const {user,renderer,view,settings}=app;
      const before=user.p.z;
      for(let i=0;i<40;i++)app.step(1/30,{x:0,z:-1,run:false});
      const stored=JSON.parse(localStorage.getItem('aster.prefs'));
      return {tier:settings.tier,compact:settings.compact,samples:view.target.samples,travel:before-user.p.z,
        light:settings.stream&&settings.adaptive&&settings.lean&&settings.parallel===2,
        saved:stored.tier===3&&stored.adaptive===false,
        hash:app.indirect.hash,lost:renderer.getContext().isContextLost(),err:renderer.getContext().getError()};
    });
    console.log(id,loads,state,'unhandled',unhandled);
    assert.equal(loads,2);
    assert.equal(state.tier,0);
    assert.ok(!state.lost&&!state.err&&state.compact&&state.hash&&state.travel>.25);
    assert.equal(state.samples,0);
    assert(state.light&&state.saved);
    assert(!new URL(page.url()).searchParams.has('ride'));
    assert.deepEqual(unhandled,[]);
    if(id==='play'){
      await page.evaluate(()=>{
        const ext=app.renderer.getContext().getExtension('WEBGL_lose_context');
        app.canvas.addEventListener('webglcontextlost',()=>setTimeout(()=>ext.restoreContext(),350),{once:true});
        ext.loseContext();
      });
      await title.waitFor();
      assert.equal(await title.innerText(),'The view was interrupted');
      await page.waitForTimeout(950);assert.equal(loads,2);assert.ok(await title.isVisible());
      assert.equal(await page.locator('.problem button').innerText(),'Try again');
      assert.ok(await page.locator('.problem a').isVisible());
      assert.equal(await page.locator('.problem a').getAttribute('href'),'/?trailer=play');
      assert.deepEqual(unhandled,[]);
    }
  }finally{await browser.close()}
}

