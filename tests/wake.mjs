// Exercise the actual keyboard and virtual-stick listeners. The frame
// cadence is fixed so a view is reproducible even on a very slow host.
import {launch} from './browser.mjs';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const touch=process.argv.includes('--touch'),run=process.argv.includes('--run');
const width=Number(process.env.WIDTH)||(touch?390:1920),height=Number(process.env.HEIGHT)||(touch?844:1080);
const q=Number(process.env.Q??(touch?0:2));
const cadence=Number(process.env.HZ??(touch?30:60));
const root=(process.env.OUT||'../private/checks/waking')+'/'+(touch?'touch':'desktop')+(run?'-run':'');
await mkdir(root,{recursive:true});
const {page,browser,errors}=await launch({width,height,touch,dpr:touch?2:1,url:(process.env.WORLD_URL||'http://127.0.0.1:5178/')+'?freeze&q='+q});
try{
  await page.evaluate(()=>{
    app.settings.freeze=false;app.settings.adaptive=false;app.settings.reduce=false;
    app.display.resize();app.time.meter=true;
    app.time.snap=true;app.user.reset();app.draw(0);
    app.time.snap=false;app.time.rate=1;
    window.gazeLog=[];
    window.walkFrame=(n,h)=>{
      const {camera:c,view:v,user:p,time:t,renderer:r,home}=app;
      const bytes=new Uint8Array(4);
      for(let i=0;i<n;i++){
        app.step(h);
        if(i===n-1||gazeLog.length%6===0){
          r.readRenderTargetPixels(v.transport.meter,0,0,1,1,bytes);
        }
        gazeLog.push({eye:c.position.toArray(),p:p.p.toArray(),age:v.emulsion?.age,
           step:p.phase,yaw:p.yaw,pitch:p.pitch,fov:c.fov,hour:t.hour,slide:home.state.slide,
           ev:(bytes[0]+bytes[1]/255)*8/255-3,elapsed:t.elapsed,heading:!!p.firstWalk});
      }
      return [r.domElement.toDataURL().slice(22),gazeLog.at(-1),r.getContext().getError()];
    };
  });
  const client=await page.context().newCDPSession(page);
  const event=(type,x,y)=>client.send('Input.dispatchTouchEvent',{type,
    touchPoints:type==='touchEnd'?[]:[{x,y,id:1,force:1}]});
  let frames=0;
  const shot=async(name,secs)=>{
    const n=Math.max(1,Math.round(secs*cadence));
    const [data,last,error]=await page.evaluate(([n,h])=>window.walkFrame(n,h),[n,1/cadence]);
    frames+=n;
    assert.equal(error,0);
    console.log(name,frames,last.eye.map(v=>v.toFixed(3)),last.pitch.toFixed(4),last.ev.toFixed(4));
    await writeFile(root+'/'+name+'.png',Buffer.from(data,'base64'));
    return last;
  };
  const first=await shot('bed',.4);
  assert.ok(Math.abs(first.eye[1]-54.928)<.001);
  if(touch){await event('touchStart',99,614);await event('touchMove',99,run?535:564)}
  else {if(run)await page.keyboard.down('Shift');await page.keyboard.down('w')}
  await shot('rising',.36);await shot('stand',.54);
  await shot('approach',run?.48:1.72);await shot('track',run?.387:1.22);
  await shot('loggia',run?.309:.89);await shot('view',run?.38:1.12);
  if(touch)await event('touchEnd');else {await page.keyboard.up('w');if(run)await page.keyboard.up('Shift')}
  const end=await shot('rail',.84);
  const log=await page.evaluate(()=>({samples:gazeLog,size:[app.canvas.width,app.canvas.height],dpr:devicePixelRatio,hash:app.indirect.hash,gl:app.renderer.getContext().getError()}));
  await writeFile(root+'/walk.json',JSON.stringify({q,touch,run,cadence,width,height,...log,errors}));
  assert.ok(Math.abs(end.p[2]+6.169)<.007&&Math.abs(end.p[0])<.77);
  assert.ok(Math.abs(end.pitch-.211)<.005&&Math.abs(end.yaw+.037)<.006);
  assert.ok(end.slide>.99);
  assert.ok(first.ev-end.ev>.35);
  assert.equal(log.gl,0);assert.equal(log.samples.length,frames);
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
