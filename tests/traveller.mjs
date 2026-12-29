import assert from 'node:assert/strict';
import {launch,capture} from './browser.mjs';
import {writeFile,mkdir} from 'node:fs/promises';

export async function traveller(stage='journey'){
  const touch=process.argv.includes('--touch');
  const width=touch?407:1280,height=touch?868:720;
  const root=(process.env.OUT||'../private/checks/'+stage)+(touch?'/touch':'/desktop');
  await mkdir(root,{recursive:true});
  const url=(process.env.WORLD_URL||'http://127.0.0.1:5178/')+'?freeze&q='+(touch?0:2);
  const {browser,page,errors}=await launch({touch,width,height,url,debug:true});
  const state=()=>page.evaluate(()=>{
    const u=app.user,c=app.camera,b=app.world.describe(u);
    return {x:u.p.x,y:u.p.y,z:u.p.z,yaw:u.yaw,pitch:u.pitch,seated:u.sitting,
      spot:b.title,zone:b.zone,action:app.actions.current?.id,now:app.time.elapsed,
      eye:c.position.toArray(),draws:app.renderer.info.render.calls,ride:app.quay.well.motor.phase};
  });
  const client=await page.context().newCDPSession(page);
  const dt=1/14;
  const event=(type,x=0,y=0)=>client.send('Input.dispatchTouchEvent',{
    type,touchPoints:type==='touchEnd'?[]:[{x,y,force:1,id:11}]
  });
  const advance=async(seconds,button='')=>{
    if(button&&touch){await event('touchStart',108,627);await event('touchMove',108,627+(button==='w'?-47:47))}
    else if(button)await page.keyboard.down(button);
    const count=Math.ceil(seconds/dt);
    if(count>0)await page.evaluate(([n,h])=>{for(let i=0;i<n;i++)app.step(h)},[count,seconds/count]);
    if(button&&touch)await event('touchEnd');
    else if(button)await page.keyboard.up(button);
  };
  const face=async(yaw,pitch=-.082)=>{
    const p=await state();
    const correction=yaw-p.yaw;
    let dx=-Math.atan2(Math.sin(correction),Math.cos(correction))/(touch?1.46/width:.00315);
    let dy=(p.pitch-pitch)/(touch?1.46/width:.00315);
    const n=Math.ceil(Math.max(Math.abs(dx),Math.abs(dy))/(touch?150:513));
    if(Math.abs(dx)+Math.abs(dy)<(touch?6.2:3.2))return;
    for(let i=0;i<n;i++){
      if(touch){
        const x=dx>0?214:368,y=425;
        await event('touchStart',x,y);await event('touchMove',x+dx/n,y+dy/n);await event('touchEnd');
      }else{
        const x=dx>0?328:860,y=375;
        await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+dx/n,y+dy/n);await page.mouse.up();
      }
    }
    await advance(.074);
  };
  const walk=async(x,z,accuracy=.19)=>{
    const p=await state();
    const d=Math.hypot(x-p.x,z-p.z);
    if(d<=accuracy)return;
    await face(Math.atan2(p.x-x,p.z-z));
    // The first half step is spent leaning up from the mattress.
    const rise=p.seated?.37:0;
    await advance(d/1.54+.028+rise,'w');
    await advance(.335);
    const q=await state();
    const miss=Math.hypot(q.x-x,q.z-z);
    const report=JSON.stringify({from:p,to:[x,z],actual:q,miss});
    assert.ok(miss<=accuracy,report);
    return q;
  };
  const use=async(id)=>{
    const p=await state();
    assert.equal(p.action,id,JSON.stringify(p));
    if(touch)await page.touchscreen.tap(width/2,height/2);
    else await page.keyboard.press('e');
  };
  const log=[];
  const snap=async id=>{
    const s=await state();
    log.push({id,...s});console.log(id,s.spot,s.x.toFixed(2),s.y.toFixed(2),s.z.toFixed(2),s.action,s.ride);
    await capture(page,root+'/'+id+'.png');
    return s;
  };
  await page.evaluate(()=>{app.time.meter=true;app.time.snap=false;app.settings.reduce=false;app.step(1/60)});
  return {walk,snap,advance,face,use,state,log,touch,page,browser,errors,
    close:async()=>{
      const report={log,errors:errors.slice(0,6),audio:await page.evaluate(()=>app.sound.status())};
      await writeFile(root+'/report.json',JSON.stringify(report,null,2));
      await browser.close();
      assert.deepEqual(report.errors,[]);
    }
  };
}
