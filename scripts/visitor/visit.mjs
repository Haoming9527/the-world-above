// Integration test for a local copy of the world. The frozen clock lets
// the production scene and renderer advance through one visit on demand.
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';

const url=new URL(process.argv[2]||process.env.WORLD_URL||'http://127.0.0.1:5178/');
url.searchParams.set('freeze','1');
url.searchParams.set('q','0');
const browser=await chromium.launch({
  executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',
  args:['--enable-gpu','--ignore-gpu-blocklist',...(process.platform==='linux'?['--use-angle=gl']:[])]
});
try{
  const page=await browser.newPage({
    viewport:{width:412,height:915},isMobile:true,hasTouch:true,deviceScaleFactor:1
  });
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,440))});
  await page.goto(url.href,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.app?.visitor?.body,{},{timeout:90000});
  const outcome=await page.evaluate(()=>{
    const {camera,draw,visitor,time,settings}=window.app;
    const q=visitor.body.position,travel=visitor.mesh.parent;
    function frame(dt){
      time.elapsed+=dt;
      camera.lookAt(q.x,q.y+.049,q.z);
      camera.updateProjectionMatrix();
      draw(dt);
    }
    camera.position.set(q.x+.03,q.y+.52,q.z+.535);
    time.snap=true;time.meter=true;
    frame(0);
    const start=time.elapsed,first=visitor.body.visible;
    let launchSeconds;
    for(let i=0;i<41;i++){
      frame(.0833);
      if(travel.position.z<-.005&&launchSeconds==null)launchSeconds=time.elapsed-start;
    }
    const hidden=!visitor.body.visible;
    time.elapsed+=130;
    frame(0);
    const waits=!visitor.body.visible;
    camera.position.set(q.x+.03,q.y+.52,q.z+3.15);
    frame(.04);
    const returned=visitor.body.visible&&travel.position.y<0;
    for(let i=0;i<34;i++)frame(.0833);
    const touchdown=visitor.body.visible&&travel.position.z===0&&travel.position.y===0;
    return {first,launchSeconds,hidden,waits,returned,touchdown,
      bones:visitor.mesh.geometry.userData.bones,compact:settings.compact,viewport:[innerWidth,innerHeight]};
  });
  console.log(outcome);
  assert.deepEqual(errors,[]);
  assert(Object.values(outcome).every(Boolean));
}finally{await browser.close()}
