import {launch} from './browser.mjs';
import {writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';

const {browser,page,errors}=await launch({
  url:(process.env.WORLD_URL||'http://127.0.0.1:5178/')+'?freeze',
  width:640,height:360
});
try{
 const data=await page.evaluate(()=>{
  const {renderer:r,user:u,view,draw,time,home}=window.app;
  const bytes=new Uint8Array(4);
  const read=()=>{
    r.readRenderTargetPixels(view.transport.meter,0,0,1,1,bytes);
    return (bytes[0]+bytes[1]/255)*8/255-3;
  };
  time.meter=true;
  const setup=(snap,z,dt)=>{
    const q=(1.61-z)/7.55;
    u.pose([-1.704+1.72*q,54,z],-.22*(1-q),-.146+.30*q,1.62);
    time.snap=snap;draw(dt);
    return read();
  };
  home.state.slide=1;
  const adapt=fps=>{
    const start=setup(true,1.61,0), frames=[];
    let t=0;
    for(let j=1;j<=fps*14;j++){
      t=j/fps;
      // A five-second walk to the railing, a pause and the same walk back.
      const path=Math.min(1,Math.max(0,t/5),Math.max(0,(12-t)/5));
      const ev=setup(false,1.61-7.55*path,1/fps);
      if(j%(fps/10)===0)frames.push({t,ev});
    }
    return {start,frames};
  };
  return {a:adapt(30),b:adapt(60)};
 });
 const rates=data.a.frames.map(({t,ev},i)=>Math.abs(data.b.frames[i].ev-ev));
 const max=Math.max(...rates);
 const end=data.b.frames.at(-1).ev;
 const out=data.b.frames.find(o=>o.t===7).ev;
 const summary={maxDifferenceEV:max, startEV:data.a.start, endEV:end, outEV:out};
 if(process.argv[2])await writeFile(process.argv[2],JSON.stringify({summary,...data}));
 console.log(summary);
 assert.ok(Math.abs(data.a.start-end)<.08);
 assert.ok(Math.abs(data.a.start-out)>.35);
 assert.ok(max<.15);
 assert.deepEqual(errors,[]);
}finally{await browser.close()}
