import {launch} from './browser.mjs';
import {strict as assert} from 'node:assert';
const base=process.env.WORLD_URL||'http://127.0.0.1:5178/';
const tests=process.argv.length>2?process.argv.slice(2):['missing','asset','boot','play'];
for(const id of tests){
  const {page,browser,errors}=await launch({width:390,height:844,dpr:2,touch:true,url:null});
  try{
    let loads=0;
    console.log('checking',id);
    page.on('response',r=>{if(r.request().isNavigationRequest()&&r.frame()===page.mainFrame())loads++});
    const unhandled=[];
    page.on('pageerror',e=>unhandled.push(e.message));
    await page.addInitScript(caseID=>{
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
    const wait=async()=>page.waitForFunction(()=>window.app&&document.querySelector('#curtain.ready'),null,{timeout:120000});
    if(id==='asset'||id==='missing'){
      await title.waitFor({timeout:60000});assert.equal(await title.innerText(),'Unable to enter');
      const label=await page.locator('.problem p').innerText();
      assert.ok(label.includes(id==='missing'?'WebGL 2':'connection'));
      if(id==='missing'){console.log(id,label);continue}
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
      await title.waitFor();
      assert.equal(await title.innerText(),'Recovering the view');
      await page.evaluate(()=>restoreGraphics());
      await page.waitForFunction(()=>history.state?.tamarindRecovery&&window.app&&app.settings.tier===0,null,{timeout:120000});
      await wait();
    }else if(id==='boot'){
      await title.waitFor({timeout:40000});
      assert.equal(await title.innerText(),'Recovering the view');
      await page.evaluate(()=>restoreGraphics());
      await wait();
    }else throw Error(id);
    const state=await page.evaluate(()=>{
      const {user,renderer,view,settings}=app;
      const before=user.p.z;
      for(let i=0;i<40;i++)app.step(1/30,{x:0,z:-1,run:false});
      return {tier:settings.tier,compact:settings.compact,samples:view.target.samples,travel:before-user.p.z,
        hash:app.indirect.hash,lost:renderer.getContext().isContextLost(),err:renderer.getContext().getError()};
    });
    console.log(id,loads,state,'unhandled',unhandled);
    assert.equal(loads,2);
    assert.equal(state.tier,id==='asset'?2:0);
    assert.ok(!state.lost&&!state.err&&state.compact&&state.hash&&state.travel>.25);
    if(id!=='asset')assert.equal(state.samples,0);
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
    }
  }finally{await browser.close()}
}

