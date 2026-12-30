// Measure linear light in the existing walking camera. Use the same
// keyboard and touchscreen listeners as the public experience.
import {launch} from '../../tests/browser.mjs';
import {writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';

const touch=process.argv.includes('--touch'),hz=touch?30:60;
const {page,browser,errors}=await launch({
  width:touch?390:1920,height:touch?844:1080,touch,dpr:touch?2:1,
  url:(process.env.WORLD_URL||'http://127.0.0.1:5178/')+'?freeze&q='+(touch?0:2)
});
try{
  await page.evaluate(()=>{
    const {renderer,display,time,view,settings,user}=app;
    settings.freeze=settings.adaptive=settings.reduce=false;
    display.resize();
    time.meter=time.snap=true;user.reset();app.draw(0);
    time.snap=false;time.rate=1;
    const half=v=>(v>=32768?-1:1)*(v%1024+(v>1023?1024:0))*
      2**(Math.max(1,(v>>>10)&31)-25);
    const read=(target,x,y,w,h)=>{
      const bytes=new Uint16Array(w*h*4);
      renderer.readRenderTargetPixels(target,x,y,w,h,bytes);
      return Float32Array.from(bytes,half);
    };
    const Y=(v,i=0)=>.2126*v[i]+.7152*v[i+1]+.0722*v[i+2];
    window.lightSample=(n,h,readings)=>{
      const report=[];
      for(let i=1;i<=n;i++){
        app.step(h);
        if(i%3!==0&&i!==n)continue;
        const u=view.u;
        const b=new Uint8Array(4);
        renderer.readRenderTargetPixels(view.transport.meter,0,0,1,1,b);
        const ev=(b[0]+b[1]/255)*8/255-3;
        const centre=u.uChief.value;
        const flux=centre.w?read(u.uIncident.value.renderTarget,0,0,1,1):null;
        const incident=flux?Y(flux)*flux[3]:0;
        const record={t:time.elapsed,ev,incident};
        report.push(record);
        if(!(readings&&i===n))continue;
        const plate=u.uResolved.value.renderTarget;
        const {width:w,height:d}=plate;
        const focal=d/centre.w;
        const X=Math.round(centre.x*w),Z=Math.round(centre.y*d);
        const profile=(z,height,r)=>{
          const x0=X-r,w=2*r;
          const p=read(plate,x0,z,w,height);
          let peak=0,total=0,full=0;
          for(let j=0;j<p.length;j+=4){
            const pmax=Math.max(p[j],p[j+1],p[j+2]),s=Y(p,j);
            peak=Math.max(peak,s);full+=s>10;
            total+=s*Math.max(0,1-105/Math.max(1,pmax));
          }
          return {peak,full,integral:total/focal**2};
        };
        const sun=profile(Z-12,24,12);
        const water=profile(d-Math.round(d*(w>d?.926:.764)),Math.round(d*.057),Math.round(focal*.05));
        Object.assign(record,{sun,water,ratio:sun.peak/water.peak});
      }
      return report;
    };
  });
  const record=(frames,details)=>page.evaluate(([n,h,b])=>lightSample(n,h,b),[frames,1/hz,details]);
  const log=await record(Math.round(hz*.4),false);
  if(touch){
    const input=await page.context().newCDPSession(page);
    for(const [type,y]of [['touchStart',614],['touchMove',564]]){
      await input.send('Input.dispatchTouchEvent',{type,touchPoints:[{x:99,y,id:1,force:1}]});
    }
  }else await page.keyboard.down('w');
  for(const secs of [.36,.54,1.72,1.22,.89]){
    log.push(...await record(Math.round(hz*secs),secs===(touch?1.22:.89)));
  }
  const high=log.find(r=>r.sun);
  const energy=log.map(r=>r.incident);
  const min=Math.min(...energy),max=Math.max(...energy);
  // The thin moving door and the gauze only partially occult the disc.
  // For complete extinction point along the same axis inside the washroom.
  const blocked=await page.evaluate(()=>{
    const {user,time,renderer:r,view}=app;
    time.snap=true;
    user.pose([-2.23,54,3.395],-.16,.177);
    app.draw(0);
    const u=view.u;
    const bytes=new Uint16Array(4);
    r.readRenderTargetPixels(u.uIncident.value.renderTarget,0,0,1,1,bytes);
    return {onScreen:u.uChief.value.w>0,peak:Math.max(...bytes.slice(0,3))};
  });
  const gl=await page.evaluate(()=>app.renderer.getContext().getError());
  console.log({touch,min,max,high,blocked,gl});
  if(process.env.REPORT)await writeFile(process.env.REPORT,JSON.stringify(log));
  assert.equal(gl,0);assert.deepEqual(errors,[]);
  assert.ok(log.every(r=>r.incident>=0&&Number.isFinite(r.ev)));
  assert.deepEqual(blocked,{onScreen:true,peak:0});
  assert.ok(min<.5*max&&max>.34&&max<1);
  assert.ok(high.sun.peak>6500&&high.water.peak>6&&high.ratio>20);
  assert.ok(Math.abs(high.incident/high.sun.integral-1)<.08);
}finally{await browser.close()}
