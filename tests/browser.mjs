import {touchComputer} from './touch-computer.mjs';
import {chromium} from 'playwright-core';
import {writeFile,mkdir} from 'node:fs/promises';

export async function launch({width=1600,height=900,touch=false,dpr=1,url='http://127.0.0.1:5178/',wait=true,debug=false,unlimited=false}={}){
  const args=['--enable-gpu','--ignore-gpu-blocklist','--use-angle=gl','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows','--disable-dev-shm-usage'];
  if(unlimited)args.push('--disable-frame-rate-limit','--disable-gpu-vsync');
  const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome',headless:true,args});
  const page=await browser.newPage({
    userAgent:touch?touchComputer:undefined,
    viewport:{width,height},deviceScaleFactor:dpr,hasTouch:touch});
  const errors=[],requests=[],log=[];
  page.on('console',m=>{
    if(m.type()==='error')errors.push(m.text());
    if(m.type()!=='debug'&&(debug||m.type()==='error'||m.type()==='warning'))console.log(m.type(),m.text().slice(-4200));
    log.push(m.text());
  });
  page.on('pageerror',e=>{errors.push(e.message);console.warn(e)});
  page.on('requestfailed',r=>errors.push(r.url()+' '+r.failure()?.errorText));
  page.on('response',r=>{if(r.status()>=400)errors.push(r.url()+' '+r.status());requests.push(r.url())});
  try{
    if(url){
      await page.goto(url,{waitUntil:'domcontentloaded',timeout:60000});
      if(wait)await page.waitForFunction(()=>window.app||document.getElementById('curtain')?.innerText?.includes('Unable'),{},{timeout:60000});
    }
  }catch(e){await browser.close();throw e}
  return {browser,page,errors,requests,log};
}
export async function capture(page,path,shot={}){
 const result=await page.evaluate(([config])=>{
   const a=window.app;
   if(!a)throw Error('Could not enter');
   const {time,home,user,view,camera,renderer,draw}=a;
   time.freeze=true;
   if(config.start)user.reset();
   if(config.pose)user.pose(...config.pose);
   if(config.time)Object.assign(time,config.time);
   if(config.home)Object.assign(home.state,config.home);
   if(config.exposure)view.u.uGain.value=config.exposure;
   if(config.fov){camera.fov=config.fov;camera.updateProjectionMatrix()}
   if(!a.actions?.focus)user.align(0,true);
   draw(0);
   return [renderer.domElement.toDataURL('image/png'),{w:renderer.domElement.width,h:renderer.domElement.height,calls:renderer.info.render.calls,tris:renderer.info.render.triangles,textures:renderer.info.memory.textures,programs:renderer.info.programs.length,pose:user.p.toArray(),exposure:view.u.uGain.value}];
 },[shot]);
 await writeFile(path,Buffer.from(result[0].split(',')[1],'base64'));
 return result[1];
}
if(process.argv[1]?.endsWith('/browser.mjs')){
 const directory=process.argv[2]||'../private/checks/first';
 await mkdir(directory,{recursive:true});
 const config=JSON.parse(process.argv[3]||'{}');
 const {page,browser,errors}=await launch({debug:true,url:'http://127.0.0.1:5178/?freeze',...config});
 try{
   console.log('Ready',await page.evaluate(()=>document.getElementById('curtain')?.innerText));
   const views=config.views||{inside:{start:true},rail:{pose:[[.16,54,-6.06],0,.24],exposure:.93},home:{pose:[[-.86,54,-4.89],-3.04,-.11],home:{slide:1},exposure:1.61}};
   if(config.eval)await page.evaluate(config.eval);
   for(const [name,view] of Object.entries(views))console.info(name,await capture(page,directory+'/'+name+'.png',view));
 }finally{await browser.close()}
 if(errors.length){console.warn(errors.length,'errors',errors.slice(0,3));process.exitCode=1}
}
