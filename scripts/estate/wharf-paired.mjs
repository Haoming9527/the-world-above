// Compare the two sets of occupied walls in the complete application.
// Both browser contexts stay hot. Alternate which submits each bracket
// first. The walk uses real input, then short 60 Hz passes inspect the
// conversions up close. No timings or comparison modes enter the game.
import assert from 'node:assert/strict';
import {access,mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {launch} from '../../tests/browser.mjs';
import {estateRoutes} from './routes.mjs';
import {stations} from './wharf-poses.mjs';

const {OLD_ESTATE,OUT,WORLD_URL:base='http://127.0.0.1:5178/'}=process.env;
assert.ok(OUT&&OLD_ESTATE,'Set OUT and OLD_ESTATE');
for(const name of ['index','plans','landmarks','blocks','shade'])await access(join(OLD_ESTATE,name+'.js'));
const reverse=process.argv.includes('--reverse');
const modes=process.argv.slice(2).filter(name=>name!=='--reverse');
if(!modes.length)modes.push('desktop','touch');
const started=Date.now(),elapsed=()=>((Date.now()-started)*.001).toFixed(1);
const percentile=(series,q)=>series.toSorted((a,b)=>a-b)[Math.round(q*(series.length-1))];
const summarize=s=>({
  frames:s.gpu.length,gpu50:percentile(s.gpu,.5),gpu95:percentile(s.gpu,.95),
  cpu50:percentile(s.cpu,.5),cpu95:percentile(s.cpu,.95),ms:s.wall/s.gpu.length
});
function aggregate(samples,stage){
  const rows=samples.map(frame=>frame[stage]);
  const gpu=rows.flatMap(row=>row.gpu),cpu=rows.flatMap(row=>row.cpu);
  const wall=rows.reduce((sum,row)=>sum+row.wall,0);
  assert.ok(gpu.every(n=>Number.isFinite(n)&&n>0));
  return summarize({gpu,cpu,wall});
}
await mkdir(OUT,{recursive:true});

async function visit(apps,key,touch,hz){
  const opts={touch,width:touch?390:1920,height:touch?844:1080,dpr:touch?2:1};
  const session=await launch({...opts,url:null,wait:false,unlimited:true});
  apps.push(session);
  const {page,errors}=session;
  const override=key==='before'?OLD_ESTATE:'src/land/estate';
  await estateRoutes(page,{base,override});
  const url=new URL(base);url.search='?freeze&q='+(touch?0:2);
  await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:96000});
  await page.waitForFunction(()=>window.app||document.querySelector('.problem'),null,{timeout:150000});
  const setup=await page.evaluate(async hz=>{
    const {display,time,settings,user,renderer,view,camera,home,land}=app;
    const {toXYZ,tangentAt,upAt}=await import('/src/base/space.js');
    const gl=renderer.getContext();
    const ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');
    if(!ext)throw Error('Missing GPU timer');
    const device=gl.getExtension('WEBGL_debug_renderer_info');
    const pixel=new Uint8Array(4);
    const drain=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
    settings.freeze=false;settings.adaptive=false;settings.reduce=false;
    display.resize();time.meter=true;time.snap=true;user.reset();
    app.draw(0);time.snap=false;time.rate=1;
    for(let i=0;i<Math.round(.4*hz);i++)app.step(1/hz);
    window.pairFrames=async(n,station)=>{
      let advance=()=>app.step(1/hz);
      if(station){
        const [[s,h,z],[u,v,w],hour]=station;
        const target=toXYZ(u,v+land.height(u,w),w),level=h+land.height(s,z);
        home.state.slide=1;time.hour=hour;
        advance=i=>{
          const x=s+(i-n*.5)*.027;
          const line=target.clone().sub(toXYZ(x,level,z));
          const f=line.dot(tangentAt(x)),g=line.dot(upAt(x));
          user.pose([x,level-1.62,z],Math.atan2(-f,-line.z),Math.atan2(g,Math.hypot(f,line.z)));
          time.elapsed=42.735+i/60;
          app.draw(1/60);
        };
        time.snap=true;advance(-12);time.snap=false;
        for(let i=-11;i<0;i++)advance(i);
      }
      drain();
      gl.getParameter(ext.GPU_DISJOINT_EXT);
      const queries=[],gpu=[],cpu=[],counts=[];
      const start=performance.now();
      for(let i=0;i<n;i++){
        const query=gl.createQuery();
        gl.beginQuery(ext.TIME_ELAPSED_EXT,query);
        const t=performance.now();
        advance(i);
        cpu.push(performance.now()-t);
        gl.endQuery(ext.TIME_ELAPSED_EXT);
        queries.push(query);
        counts.push([renderer.info.render.calls,renderer.info.render.triangles]);
      }
      drain();
      const wall=performance.now()-start;
      const last=queries.at(-1);
      for(let j=0;j<240&&!gl.getQueryParameter(last,gl.QUERY_RESULT_AVAILABLE);j++){
        await new Promise(r=>setTimeout(r,4));
      }
      for(const q of queries){
        if(!gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE))throw Error('GPU query still pending');
        gpu.push(1.e-6*gl.getQueryParameter(q,gl.QUERY_RESULT));
        gl.deleteQuery(q);
      }
      const disjoint=gl.getParameter(ext.GPU_DISJOINT_EXT);
      const eye=camera.position.toArray(),aim=camera.quaternion.toArray();
      const pose={eye,aim,hour:time.hour,elapsed:time.elapsed,fov:camera.fov,age:view.emulsion.age};
      return {cpu,gpu,counts,wall,disjoint,error:gl.getError(),pose};
    };
    const {built,flats,roofPlantings}=land.city.stats;
    return {screen:{device:device?gl.getParameter(device.UNMASKED_RENDERER_WEBGL):'',
      w:view.target.width,h:view.target.height,canvas:[app.canvas.width,app.canvas.height]},
      leases:{built,flats,roofPlantings}};
  },hz);
  assert.deepEqual(errors,[]);
  if(touch){
    const client=await page.context().newCDPSession(page);
    for(const [type,y] of [['touchStart',614],['touchMove',564]]){
      await client.send('Input.dispatchTouchEvent',{type,touchPoints:[{x:99,y,id:1,force:1}]});
    }
  }else await page.keyboard.down('w');
  return {key,setup,page,errors};
}

for(const mode of modes){
  assert.ok(['desktop','touch'].includes(mode));
  const touch=mode==='touch',hz=touch?30:60,until=touch?128:307;
  const apps=[],report={mode,hz,until,reverse,stations,samples:[]};
  const save=()=>writeFile(join(OUT,mode+'.json'),JSON.stringify(report,null,2));
  try{
    const order=reverse?['after','before']:['before','after'];
    const contexts=await Promise.all(order.map(k=>visit(apps,k,touch,hz)));
    const [before,after]=reverse?contexts.toReversed():contexts;
    assert.deepEqual(before.setup.screen,after.setup.screen);
    report.setup=after.setup.screen;
    report.leases={before:before.setup.leases,after:after.setup.leases};
    assert.equal(report.leases.before.built,report.leases.after.built);
    console.log(elapsed(),mode,'ready',report.setup);
    async function pair(name,n,station=null){
      const bracket={name};
      const sequence=report.samples.length%2?contexts.toReversed():contexts;
      for(const {key,page,errors} of sequence){
        const sample=await page.evaluate(([count,view])=>window.pairFrames(count,view),[n,station]);
        assert.deepEqual(errors,[]);
        assert.equal(sample.error,0);assert.equal(sample.disjoint,false);
        sample.summary=summarize(sample);
        bracket[key]=sample;
      }
      assert.deepEqual(bracket.before.pose,bracket.after.pose);
      report.samples.push(bracket);
      const a=bracket.before.summary,b=bracket.after.summary;
      console.log(elapsed(),mode,name,n,...[a.gpu50,b.gpu50,b.gpu95,a.ms,b.ms].map(f=>f.toFixed(3)));
      await save();
    }
    // Include every moving frame after the initial 400 ms. Stop at
    // the measured housing-light.mjs endpoint in both device profiles.
    for(let start=Math.round(.4*hz);start<until;start+=40){
      await pair('walk',Math.min(40,until-start));
    }
    assert.equal(report.samples.at(-1).after.pose.age,until+1);
    for(let pass=0;pass<2;pass++){
      for(const [name,station] of Object.entries(stations))await pair(name,48,station);
    }
    report.summary={};
    for(const key of ['walk','waterfront']){
      const rows=report.samples.filter(row=>(row.name==='walk')===(key==='walk'));
      const result={before:aggregate(rows,'before'),after:aggregate(rows,'after')};
      report.summary[key]=result;
      console.log(mode,key,JSON.stringify(result));
    }
    await save();
  }finally{
    await Promise.all(apps.map(b=>b.browser.close()));
  }
}
