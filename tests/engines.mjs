import {touchComputer} from './touch-computer.mjs';
// Test compiled WebGL shaders in more than one engine. The optional
// --walk uses real keyboard events with a repeatable simulation cadence.
import {chromium,firefox,webkit} from 'playwright-core';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {preview} from 'vite';
import {strict as assert} from 'node:assert';

const engine=process.argv[2]||'chromium',target={chromium,firefox,webkit}[engine];
if(!target?.launch)throw Error('Choose chromium, firefox or webkit');
const touch=process.argv.includes('--touch'),walk=process.argv.includes('--walk');
const size=touch?{width:390,height:844}:{width:1024,height:576};
const q=Number(process.env.Q??(touch?0:2));
assert(Number.isInteger(q)&&q>=0&&q<=3);
const dir=resolve(process.env.OUT||'../scratch/engines',engine,(touch?'touch':'desktop')+'-q'+q);
await mkdir(dir,{recursive:true});
const options={headless:true};
if(engine==='chromium'){
  options.executablePath=process.env.CHROME||'/usr/bin/google-chrome';
  options.args=['--enable-gpu','--ignore-gpu-blocklist','--use-angle=gl','--disable-dev-shm-usage'];
}
if(process.env.TEST_BROWSER)options.executablePath=process.env.TEST_BROWSER;
const report={engine,touch,walk,q,size,requested:0,problems:[],views:[]};
const start=performance.now();
let browser,server;
try{
  browser=await target.launch(options);
  report.version=browser.version();
  let base=process.env.WORLD_URL;
  if(!base){
    server=await preview({configFile:false,build:{outDir:resolve(process.env.DIST||'dist')},
      preview:{host:'127.0.0.1',port:0,open:false}});
    base='http://127.0.0.1:'+server.httpServer.address().port+'/';
  }
  const url=new URL('./',base);
  url.search='freeze&q='+q;
  const page=await browser.newPage({
    userAgent:touch?touchComputer:undefined,
    hasTouch:touch,
    viewport:size,deviceScaleFactor:touch?2:1});
  const error=m=>{report.problems.push(m);if(report.problems.length<6)console.error(m.slice(-2800))};
  page.on('console',m=>{if(m.type()==='error')error(m.text())});
  page.on('pageerror',e=>error(e.message));
  page.on('crash',()=>error('Tab terminated'));
  page.on('request',()=>report.requested++);
  page.on('requestfailed',r=>error(r.url()+' '+r.failure()?.errorText));
  page.on('response',r=>{if(r.status()>=400)error(r.url()+' '+r.status())});
  await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:90000});
  await page.waitForFunction(()=>window.app||document.querySelector('#curtain .problem'),{},
    {polling:300,timeout:180000});
  const ready=report.ready=await page.evaluate(()=>{
    if(!window.app)throw Error(document.querySelector('#curtain').innerText);
    const gl=app.renderer.getContext();
    return {units:gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS),msaa:gl.getParameter(gl.MAX_SAMPLES),
      clip:!!gl.getExtension('EXT_clip_control'),float:!!gl.getExtension('EXT_color_buffer_float'),
      size:[app.canvas.width,app.canvas.height],programs:app.renderer.info.programs.length,
      tier:app.settings.tier,mobile:app.settings.mobile,stale:!!app.indirect.stale,
      hash:app.indirect.hash,gl:gl.getError()};
  });
  console.log(engine,report.version,ready);
  assert.equal(ready.gl,0);assert.equal(ready.tier,q);
  assert(ready.hash&&!ready.stale&&ready.programs>0);
  async function capture(name,pose,hour){
    const {data,...info}=await page.evaluate(({pose,hour})=>{
      const {time,home,user,canvas,renderer:r}=app;
      if(hour!==undefined){
        time.snap=true;time.meter=true;time.choose(hour,0);
        if(pose){home.state.slide=1;user.pose(...pose)}
        app.draw(1/60);app.draw(1/60);
      }else app.draw(0);
      const data=canvas.toDataURL('image/png').split(',')[1];
      return {data,gl:r.getContext().getError(),tris:r.info.render.triangles,calls:r.info.render.calls,
        eye:app.camera.position.toArray(),position:user.p.toArray(),hour:time.hour,slide:home.state.slide};
    },{pose,hour});
    console.log(name,'draws',info.calls,'triangles',info.tris,'GL',info.gl);
    report.views.push({name,...info});
    assert.equal(info.gl,0);assert(info.eye.every(Number.isFinite)&&info.tris>0&&info.calls>0);
    assert(data.length>15000,'Empty or unexpectedly flat canvas');
    await writeFile(dir+'/'+name+'.png',Buffer.from(data,'base64'));
    return info;
  }
  await capture('room',null,6.3);
  if(walk){
    await page.evaluate(()=>{
      app.settings.reduce=false;
      app.user.reset();app.time.snap=false;app.time.rate=1;
      for(let i=0;i<12;i++)app.step(1/30);
    });
    await page.keyboard.down('w');
    try{
      for(let i=0;i<6;i++)await page.evaluate(()=>{
        for(let j=0;j<30;j++)app.step(1/30);
      });
    }finally{await page.keyboard.up('w')}
    const rail=await capture('rail');
    assert(Math.abs(rail.position[2]+6.169)<.025&&Math.abs(rail.position[0])<.8);
    assert(rail.slide>.99);
  }
  await capture('balcony',[[-.21,54,-4.7],-.074,.176],6.30142);
  await capture('square',[[-2,.12,-45],.322,.083],9.46);
  await capture('pier',[[.14,.12,-117],.48,.05],18.3);
  await capture('supper',[[9.14,.119,-18],.53,-.13],21.1);
  assert.deepEqual(report.problems,[]);
  report.success=true;
}finally{
  report.duration=(performance.now()-start)/1000;
  await writeFile(dir+'/result.json',JSON.stringify(report,null,2)+'\n');
  await browser?.close();await server?.close();
}
