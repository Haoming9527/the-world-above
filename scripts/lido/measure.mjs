// Alternate paired measurements of the same full-app view. The end-of-pass
// readback is intentional. This reports elapsed frame cost, including the
// WebGL driver and queue drain, and is not a claim about browser vsync.
import {enter} from './stage.mjs';
import {resolve} from 'node:path';
import {writeFile} from 'node:fs/promises';
import {strict as assert} from 'node:assert';
const w=+(process.env.WIDTH||1280),h=+(process.env.HEIGHT||720);
const frames=+(process.env.FRAMES||20);
const {browser,page,errors}=await enter(w,h,!!process.env.TOUCH);
try{
  const result=await page.evaluate(({frames,names})=>{
    const {renderer,time,user,lido:t}=app;
    const context=renderer.getContext(),extension=context.getExtension('WEBGL_debug_renderer_info');
    const vendor=extension?context.getParameter(extension.UNMASKED_RENDERER_WEBGL):'unspecified';
    const pixel=new Uint8Array(4);
    const sync=()=>context.readPixels(0,0,1,1,context.RGBA,context.UNSIGNED_BYTE,pixel);
    const noop=()=>{};
    time.snap=false;time.freeze=true;time.elapsed=3.3;time.hour=6.3;
    const render=t.bath.render;
    function draw(mode,motion){
      t.group.visible=mode!=='no site';
      t.bath.render=mode==='full'?render:noop;
      time.elapsed+=1/60;
      user.p.x+=motion;
      user.align(0,true);
      const start=performance.now();
      app.draw(1/60);
      sync();
      const elapsed=performance.now()-start;
      user.p.x-=motion;
      return elapsed;
    }
    const rows=[];
    for(const name of names){
      const fixed=name==='stationary';
      user.pose(...t.stops[fixed?'water':name]);user.align(0,true);
      const modes=fixed?['full']:name==='water'?['full','no reflection','no site']:['full','no site'];
      const samples=Object.fromEntries(modes.map(x=>[x,[]]));
      for(let j=0;j<9;j++)draw(modes[j%modes.length],0);
      const initial=t.bath.captures;
      for(let i=0;i<frames;i++){
        for(const mode of i%2?modes:modes.slice().reverse())samples[mode].push(draw(mode,fixed?0:Math.sin(i*.271)*.084));
      }
      const values={};
      for(const mode of modes){
        const series=[...samples[mode]].sort((a,b)=>a-b);
        values[mode]={median:series[Math.floor(.5*frames)],p90:series[Math.floor(.9*frames)],samples:samples[mode]};
      }
      rows.push({name,values,stats:{...t.stats,reflected:{...t.bath.draw}},captures:t.bath.captures-initial});
    }
    t.group.visible=true;t.bath.render=render;
    return {vendor,quality:app.settings.tier,width:renderer.domElement.width,height:renderer.domElement.height,frames,rows};
  },{frames,names:process.argv.length>3?process.argv.slice(3):['water','stationary','west','jet']});
  console.log(result.vendor,result.quality,result.width,result.height);
  for(const {name,values,captures} of result.rows){
    console.log(name,captures,'captures',Object.entries(values).map(([mode,{median,p90}])=>mode+' '+median.toFixed(2)+' / '+p90.toFixed(2)+' ms').join('  '));
  }
  await writeFile(resolve(process.argv[2]||'../private/lido/measure.json'),JSON.stringify(result,null,2));
  assert.equal(errors.length,0);
}finally{await browser.close()}
