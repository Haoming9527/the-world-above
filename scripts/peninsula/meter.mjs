// Walk spatially continuous profiles in the live browser. Read the actual
// film meter from its off-screen 1x1 target, including eye adaptation.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {launch} from '../../tests/browser.mjs';
import {stage} from './stage.mjs';

const output=resolve(process.argv[2]||'../private/peninsula/crossings');
const base=process.env.WORLD_URL||'http://127.0.0.1:5178/';
const touch=!!process.env.TOUCH;
const testcases=process.env.CASES?.split(',')||
  ['moon','leaving','boarding','shop','tree','canopy','cart','fountain','balcony','overcast'];
await mkdir(output,{recursive:true});
const {browser,page,errors}=await launch({url:null,width:touch?414:990,height:touch?868:560,touch});
try{
  await stage(page,{limited:touch});
  await page.goto(new URL('?freeze&q='+(touch?0:2),base).href,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.app,{},{timeout:80000});
  for(const name of testcases){
    const {values,summary,frames}=await page.evaluate(async id=>{
      const {camera,renderer,view,user,time,rig,world,home,ward,clouds,peninsula}=app;
      const {toXYZ,upAt}=await import('/src/base/space.js');
      const {aperture}=await import('/src/base/day.js');
      const {descent}=await import('/src/harbour/plan.js');
      const frame=ward.market.grafts.frame;
      const cases={
        moon:{h:7.3,span:8.3,view:d=>[[52.61,1.727,-100.2-d],[52.31,1.397,-111.3]]},
        leaving:{h:10.1,span:8.3,view:d=>[[52.61,1.727,-108.5+d],[52.61,1.53,-91.]]},
        boarding:{h:8.52,span:9,view:d=>[
          [.04,descent(0,-129.85-d)+1.62,-129.85-d],[.3,-.326,-141.46]]},
        shop:{h:9.8,span:6.3,view:d=>[frame.intrinsic(0,1.62,4.067-d).toArray(),frame.intrinsic(0,1.25,-5.).toArray()]},
        tree:{h:12,span:8.5,view:d=>[[32.2+d,1.62,-96.],[42.7,1.24,-96.2]]},
        // The largest plane in the square. Stop 0.51 m before the masonry
        // planting bed so the final position can be reached on foot.
        canopy:{h:11.72,span:6.4,view:d=>[
          [.77+d*Math.SQRT1_2,1.62,-23.02-d*Math.SQRT1_2],[6.939,2.53,-29.187]]},
        cart:{h:8.21,span:4.92,view:d=>[
          [55.72-.094*(4.92-d),1.73,-101.97-d],[56.411,.75,-108.94]]},
        fountain:{h:8.21,span:4.8,view:d=>[
          [55.71-.511*(4.8-d),1.73,-100.509-d],[56.556,1.108,-105.392]]},
        balcony:{h:6.3,span:5.5,view:d=>[[.16,55.62,-.76-d],[.23,54.42,-14.36]]}
      };
      const cloudy=id==='overcast';
      const profile=cloudy?cases.moon:cases[id];
      const dt=1/20,n=Math.ceil(profile.span/(1.72*dt));
      const p0=toXYZ(...profile.view(profile.span*.5)[0]),key=aperture(profile.h);
      // Select real weather from the live advected cloud volume.
      let best=cloudy?Infinity:-Infinity,start=82;
      for(let i=0;i<=4000;i+=.8){
        const visibility=clouds.visibilityAt(p0,key,i)+clouds.visibilityAt(p0,key,i+n*dt);
        if(cloudy?visibility<best:visibility>best){best=visibility;start=i}
      }
      Object.assign(time,{freeze:true,meter:true,hour:profile.h,elapsed:start});
      home.state.slide=1;
      const samples=[],frames=[];
      for(let j=0;j<=n;j++){
        const [p,t]=profile.view(j*profile.span/n);
        const [s,h,z]=p;
        time.elapsed=start+j*dt;
        time.snap=j===0;
        toXYZ(...p,camera.position);upAt(s,camera.up);
        camera.lookAt(toXYZ(...t));camera.updateMatrixWorld(true);
        user.flight=false;
        user.p.set(s,h-1.62,z);toXYZ(s,h-1.62,z,user.world);
        world.update(dt);app.draw(dt);
        const rgba=new Uint8Array(4);
        renderer.readRenderTargetPixels(view.transport.meter,0,0,1,1,rgba);
        const actual=-3+8*(rgba[0]+rgba[1]/255)/255;
        const ev=rig.shelterEV,solar=rig.solar;
        samples.push({d:j*profile.span/n,position:p,actual,ev,solar,
          full:peninsula.exposure(camera.position,1),open:ward.market.grafts.doors.data.travel});
        if(j===0||j===Math.floor(n/2)||j===n){
          const label=id+'-'+j;
          window['meterShot'+label]=app.canvas.toDataURL('image/png').split(',')[1];frames.push(label);
        }
      }
      const span=key=>{
        const all=samples.map(r=>r[key]);
        return {min:Math.min(...all),max:Math.max(...all),first:all[0],last:all.at(-1),
          step:Math.max(...all.slice(1).map((v,i)=>Math.abs(all[i]-v)))};
      };
      return {values:samples,frames,summary:{id,n,start,actual:span('actual'),ev:span('ev'),
        solar:span('solar'),open:span('open'),error:renderer.getContext().getError()}};
    },name);
    console.log(name,'shelter',summary.ev.first.toFixed(3),'→',summary.ev.last.toFixed(3),
      'max EV step',summary.ev.step.toFixed(3),'meter',summary.actual.step.toFixed(3),
      'sun',summary.solar.min.toFixed(2),'–',summary.solar.max.toFixed(2));
    await writeFile(output+'/'+name+'.json',JSON.stringify({summary,values},null,2));
    for(const id of frames){
      const data=await page.evaluate(key=>window['meterShot'+key],id);
      await writeFile(output+'/'+id+'.png',Buffer.from(data,'base64'));
    }
    assert.equal(summary.error,0);
    assert.ok(values.every(v=>Number.isFinite(v.actual+v.ev)&&v.ev>=0&&v.ev<=1.86001));
    assert.ok(summary.ev.step<.14&&summary.actual.step<.15,'Fast adaptation on '+name);
    if(name==='moon')assert.ok(summary.ev.last>.6);
    if(name==='cart'||name==='fountain')assert.ok(summary.ev.last>1.22);
    if(name==='leaving')assert.ok(summary.ev.first>.6&&summary.ev.last<.2);
    if(name==='canopy')assert.ok(summary.ev.last-summary.ev.first>.17);
    if(name==='balcony')assert.equal(summary.ev.max,0);
    if(name==='shop')assert.ok(summary.open.max>.99);
    if(name==='overcast')assert.ok(summary.solar.min<.5&&summary.ev.last<values.at(-1).full*.86);
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
