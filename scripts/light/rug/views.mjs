import assert from 'node:assert/strict';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {capture,launch} from '../../../tests/browser.mjs';
import {instrument} from './timer.js';
const out=resolve(process.argv[2]||'../work/rug/photos');
const base=process.env.WORLD_URL||'http://127.0.0.1:5178/';
const touch=!!process.env.TOUCH,timing=!!process.env.TIME;
const count=Number(process.env.COUNT||14);
function look([x,y,z],[a,b,c],hour=6.3){
  const yaw=Math.atan2(x-a,z-c),pitch=Math.atan2(b-y,Math.hypot(a-x,c-z));
  return {pose:[[x,54,z],yaw,pitch,y],time:{hour,elapsed:1.625}};
}
const foot=[.91972,.04,-1.00559],front=[1.61837,.04,-.82347],sun=[1.021627,.036,-1.396529];
const poses={
 sun:look([.866,.094,-1.154],sun),
 light:look([1.147,.38,-1.176],sun),
 low:look([.112,.38,-.34],[1.316,.17,-1.097]),
 stand:look([.072,1.57,.044],[1.33,.38,-1.011]),
 chair:look([2.581,.34,-1.502],[2.35,.058,-1.713],7.2),
 late:look([.866,.094,-1.154],sun,7.7),
 close:look([.747,.112,-.845],foot),
 opposite:look([1.842,.145,-.706],front),
 closeNight:look([.747,.112,-.845],foot,23)
};
const {page,browser,errors}=await launch({url:null,touch,width:touch?896:1920,height:touch?448:1080});
try{
  await mkdir(out,{recursive:true});
  await page.goto(new URL('?freeze&q='+(touch?0:3),base).href,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.app,null,{timeout:90000});
  const meta=await page.evaluate(()=>{app.time.meter=app.time.snap=true;return app.indirect.meta});
  const result=await page.evaluate(instrument);
  result.hash=meta.hash;result.total=meta.total;
  console.log(result);
  assert.ok(result.census.length>0&&result.census.every(r=>r.vectorUpperBound<224&&r.vertex<=16&&r.samplers<=16));
  if(timing){
    assert.ok(result.timer);
    await page.evaluate(s=>app.rugTiming(s,1),poses.low);
    if(process.env.HOLD){
      const {createInterface}=await import('node:readline/promises');
      const reader=createInterface({input:process.stdin,output:process.stdout});
      await reader.question('Prepared. Press Enter to measure. ');
      reader.close();
    }
  }
  for(const [id,shot] of Object.entries(poses)){
    if(process.env.VIEWS&&!process.env.VIEWS.split(',').includes(id))continue;
    if(timing){
      const [a,b]=await page.evaluate(([s,c])=>app.rugTiming(s,c),[shot,count]);
      const median=v=>[...v].sort((x,y)=>x-y)[v.length>>1];
      const raw=b.map((x,i)=>x-a[i]);
      result[id]={base:median(a),enabled:median(b),delta:median(raw),samples:[a,b]};
      console.log(id,...[a,b,raw].map(a=>median(a).toFixed(5)));
    }else{
      // Meter the control long enough to settle moving reflection probes,
      // then pin the measured exposure for the two real-time comparisons.
      await page.evaluate(shot=>{
        const {time,view,renderer,user,draw}=app;
        app.rugSelect(0);time.meter=time.snap=true;
        user.pose(...shot.pose);Object.assign(time,shot.time);user.align(0,true);
        draw(0);draw(0);
        const b=new Uint8Array(4);
        renderer.readRenderTargetPixels(view.transport.meter,0,0,1,1,b);
        time.meter=false;view.u.uGain.value=2**((b[0]+b[1]/255)*8/255-3);
      },shot);
      const frames=[];
      for(const v of [0,1]){
        await page.evaluate(v=>app.rugSelect(v),v);
        frames.push(await capture(page,resolve(out,id+(v?'':'-control')+'.png')));
      }
      result[id]=frames;
      assert.equal(frames[0].exposure,frames[1].exposure);
      const a=await readFile(resolve(out,id+'-control.png')),b=await readFile(resolve(out,id+'.png'));
      if(id==='closeNight'){
        // The projection multiplies only the direct solar lobes. Verify
        // their incident power is exactly zero. Even consecutive controls
        // can differ by a single quantisation code after the film pass.
        const power=await page.evaluate(()=>app.rig.uniforms.uFlux.value.toArray());
        assert.deepEqual(power,[0,0,0]);
        const delta=await page.evaluate(async src=>{
          const c=document.createElement('canvas'),ctx=c.getContext('2d',{willReadFrequently:true});
          async function decode(base64){
            const img=new Image();img.src='data:image/png;base64,'+base64;await img.decode();
            c.width=img.width;c.height=img.height;ctx.drawImage(img,0,0);
            return ctx.getImageData(0,0,c.width,c.height).data;
          }
          const x=await decode(src[0]),y=await decode(src[1]);
          let max=0,changed=0;
          for(let i=0;i<x.length;i++)if(x[i]!==y[i]){
            max=Math.max(max,Math.abs(x[i]-y[i]));changed++;
          }
          return {max,changed,total:x.length};
        },[a.toString('base64'),b.toString('base64')]);
        assert(delta.max<=1&&delta.changed<=Math.max(4,delta.total*.000002),
          'A direct shadow changed the night view');
        result.night={power,delta,identical:a.equals(b)};
        console.log('Night control',result.night);
      }
      if(id==='sun')assert.ok(!a.equals(b),'The projected contact is missing');
      console.log(id,frames[0].w,frames[0].h,frames[0].exposure);
    }
    assert.equal(await page.evaluate(()=>app.renderer.getContext().getError()),0);
  }
  await writeFile(resolve(out,timing?'timing.json':'views.json'),JSON.stringify(result,null,2));
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
