// Vite development server, hardware WebGL 2 and floating-point attachments.
import {launch} from './browser.mjs';
import assert from 'node:assert/strict';

const touch=process.argv.includes('--touch');
const root=process.env.WORLD_URL||'http://127.0.0.1:5178/';
const {page,browser,errors}=await launch({url:root+'?freeze&q='+(touch?0:2),
  width:touch?390:1920,height:touch?844:1080,dpr:touch?2:1,touch});
try{
  const data=await page.evaluate(async n=>{
    const {slab,measure,motion,timing}=await import('/scripts/laminate/measure.js');
    const {renderer:r,settings}=app;
    settings.freeze=settings.adaptive=settings.reduce=false;
    app.display.resize();
    const chart=slab(r),views={};
    const poses={
      doorway:[[-.81049,54,-3.55348],-.10805,.09996,1.62327],
      turn:[[-.8,54,-4.5],-.5,-.337,1.61],
      close:[[.46,53.9905,-6.169],-.11,-1.15,1.62],
      outside:[[-1.55,54,-7.32],-2.13,-.04,.695],
      night:[[.011,54,-5],-.85,-.11,.97]
    };
    for(const [key,pose] of Object.entries(poses)){
      app.time.hour=key==='night'?22.1:6.301;
      const row=views[key]=measure(app,pose,true);
      if(n)row.gpu=await timing(app,n);
    }
    const track=motion(app);
    return {chart,views,track,gl:r.getContext().getError()};
  },Number(process.env.GUARD_QUERIES??0));
  console.log(JSON.stringify(data));
  assert.deepEqual(errors,[]);
  assert.equal(data.gl,0);
  assert.ok(data.chart.maximum<.000005&&data.chart.energy<=1.000001);
  for(const row of Object.values(data.views)){
    assert.ok(row.changed>0&&row.draws>=2);
    assert.equal(row.alpha+row.depth+row.bad,0);
  }
  assert.ok(data.track.at(-1).slide>.95);
  for(const s of data.track)assert.ok(Number.isFinite(s.observed)&&Math.abs(s.observed-s.expected)<s.radius+1);
}finally{await browser.close()}
