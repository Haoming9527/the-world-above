// One deterministic movement sequence for all the optical instruments.
// The physical clock still runs on the normal application step.
import {launch} from '../../tests/browser.mjs';
import {writeFile,mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';

export async function walk(mode,folder,{unlimited=false,prepare}={}){
  if(!['desktop','touch','print'].includes(mode))throw Error('Unknown device '+mode);
  const touch=mode==='touch',hz=touch?30:60;
  const tier=touch?0:mode==='print'?3:2;
  const width=touch?390:tier===3?3840:1920;
  const height=touch?844:tier===3?2160:1080;
  const url=process.env.WORLD_URL||'http://127.0.0.1:5178/';
  const result=await launch({url:url+'?freeze&q='+tier,width,height,touch,dpr:touch?2:1,wait:false,unlimited});
  const {page,browser}=result;
  const profile={mode,hz,tier,touch,width,height,until:touch?128:307};
  try{
    if(folder){
      await mkdir(folder,{recursive:true});
      await page.route('**/__sensor/*',async route=>{
        const request=route.request(),name=new URL(request.url()).pathname.split('/').at(-1);
        if(request.method()!=='POST'||!/^[a-z0-9][a-z0-9.-]+$/i.test(name))return route.abort();
        await writeFile(resolve(folder,name),request.postDataBuffer());
        await route.fulfill({status:204});
      });
    }
    await page.waitForFunction(()=>window.app||document.querySelector('.problem'),null,{timeout:120000});
    const initial=prepare?await prepare(page,profile):await page.evaluate(({hz})=>{
      const {time,user,settings,display}=app;
      settings.freeze=false;settings.adaptive=false;settings.reduce=false;
      display.resize();time.meter=true;time.snap=true;user.reset();
      app.draw(0);time.snap=false;time.rate=1;
      for(let i=0;i<Math.round(.4*hz);i++)app.step(1/hz);
    },profile);
    if(touch){
      const cdp=await page.context().newCDPSession(page);
      for(const [type,y] of [['touchStart',614],['touchMove',564]])
        await cdp.send('Input.dispatchTouchEvent',{type,touchPoints:[{x:99,y,id:1,force:1}]});
    }else await page.keyboard.down('w');
    return {...result,...profile,initial};
  }catch(error){
    await browser.close();
    throw error;
  }
}
