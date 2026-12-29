// Measure the contribution of the bridge profiles in the running world.
// The control uses the same render targets, lens, sky, vessel geometry,
// solar-depth maps and wave time. Only the active profile count changes.
import {preview} from 'vite';
import {resolve} from 'node:path';
import {mkdir,writeFile} from 'node:fs/promises';
import {strict as assert} from 'node:assert';
import {launch} from '../../tests/browser.mjs';
import {channel} from '../../tests/soil-fixtures.mjs';

const touch=process.argv.includes('--touch');
const out=resolve(process.env.OUT||'../scratch/river-light',touch?'touch':'desktop');
await mkdir(out,{recursive:true});
const frames=+(process.env.FRAMES||32),q=touch?0:2;
assert(Number.isInteger(frames)&&frames>=2&&frames<=256);
const server=process.env.WORLD_URL?null:await preview({configFile:false,build:{outDir:resolve(process.env.DIST||'dist')},
  preview:{host:'127.0.0.1',port:0,open:false}});
const base=process.env.WORLD_URL||'http://127.0.0.1:'+server.httpServer.address().port+'/';
const {page,browser,errors}=await launch({width:touch?390:1920,height:touch?844:1080,dpr:touch?2:1,touch,unlimited:true,url:base+'?freeze&q='+q});
const shots={
  first:touch?{pose:[[-.798211,54,-3.55214],-.1080465,.09996],hour:6.301185,elapsed:5.89167,ev:1.21844}:
    {pose:[[-.19952,53.9905,-4.72858],-.07403146,.17561771],hour:6.30142,elapsed:6.74167,ev:.94},
  landing:channel.pier,shallows:channel.board,arch:channel.arch,amber:channel.amber,
  west:{pose:[[12,6,-210],-1.87,-.132],hour:6.31},
  swimmer:{pose:[[68,-2.14,-298],-.404,-.14],hour:6.32},
  east:{pose:[[312,10.3,-120],-3.056,-.147],hour:8.7},
  cross:{pose:[[105,.8,-256],1.384,-.285],hour:7.87},
  lights:{pose:[[34,2,-230],-1.583,-.196],hour:19.49}
};
const opts=process.env.VIEWS?.split(',')??Object.keys(shots);
try{
  const setup=await page.evaluate(({touch,shot})=>{
    const {view,renderer:r,user,camera,time,home}=app;
    app.settings.adaptive=false;time.meter=false;time.snap=true;time.rate=0;
    home.state.slide=1;
    const width=touch?499:1920,height=1080;
    view.resize(width,height);
    const gl=r.getContext(),ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');
    const river=view.river,draw=r.render.bind(r),original=river.render;
    let active=true,measure=null,seen=0,count=0;
    // The second pass of the river draws a screen quad. Its existing
    // uniforms let us switch off the local geometry without recompiling.
    r.render=(mesh,c)=>{
      const label=mesh.material?.name;
      const param=label?.startsWith('Tamarind River')&&mesh.material.uniforms.canalSpanCount;
      if(!param)return draw(mesh,c);
      const n=param.value;
      count=n;seen++;
      if(!active)param.value=0;
      try{return draw(mesh,c)}finally{param.value=n}
    };
    river.render=(...args)=>{
      if(!ext||!measure)return original(...args);
      const query=gl.createQuery();
      measure.push([active?1:0,query]);
      gl.beginQuery(ext.TIME_ELAPSED_EXT,query);
      try{return original(...args)}finally{gl.endQuery(ext.TIME_ELAPSED_EXT)}
    };
    function frame(on){active=on;app.draw(0)}
    function stage(cfg){
      time.choose(cfg.hour,0);time.elapsed=cfg.elapsed||12.04;time.snap=true;
      user.pose(...cfg.pose);
      home.state.slide=1;
      camera.fov=touch?79:57.7911866118;camera.updateProjectionMatrix();
      view.u.uGain.value=2**(cfg.ev??0);
      frame(true);frame(false);frame(true);
    }
    function observe(n){
      const areas=touch?[[358,753,123,78],[218,754,76,73],[116,733,140,10]]:
        [[1155,907,185,88],[1010,925,106,66],[690,1032,470,36]];
      const report={bridge:[],light:[],rail:[]};
      const pairs=areas.map(([x,y,w,h])=>[new Uint8Array(w*h*4),new Uint8Array(w*h*4)]);
      const read=on=>{
        frame(on);
        areas.forEach(([x,y,w,h],i)=>gl.readPixels(x,height-y-h,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pairs[i][+on]));
      };
      let previous;
      const decorrelation=[];
      for(let k=0;k<n;k++){
        time.elapsed+=touch?1/30:1/60;
        read(k%2===0);read(k%2!==0);
        pairs.forEach(([a,b],i)=>{
          let total=0,dark=0,peak=0,square=0,motion=0;
          const diff=new Float32Array(a.length/4);
          for(let x=0;x<a.length;x+=4){
            const v=.2126*(a[x]-b[x])+.7152*(a[x+1]-b[x+1])+.0722*(a[x+2]-b[x+2]);
            diff[x/4]=v;total+=v;dark+=v>12;peak=Math.max(peak,Math.abs(v));square+=v*v;
            if(!i&&previous)motion+=Math.abs(previous[x/4]-v);
          }
          if(!i){if(previous)decorrelation.push(motion/diff.length);previous=diff}
          const which=['bridge','light','rail'][i];
          report[which].push({mean:total/diff.length,rms:Math.sqrt(square/diff.length),dark,peak});
        });
      }
      return {report,decorrelation,areas,error:gl.getError()};
    }
    async function timed(n){
      for(let j=0;j<5;j++){frame(false);frame(true)}
      if(!ext)return {error:gl.getError(),timer:false};
      const pause=ms=>new Promise(ok=>setTimeout(ok,ms));
      await pause(5);
      gl.getParameter(ext.GPU_DISJOINT_EXT);
      measure=[];
      for(let i=0;i<n;i++){
        time.elapsed+=touch?1/30:1/60;
        frame(i%2!==0);frame(i%2===0);
        if(i%5===4)await pause(2);
      }
      const queries=measure;measure=null;
      let tries=0;
      while(!gl.getQueryParameter(queries.at(-1)[1],gl.QUERY_RESULT_AVAILABLE)&&++tries<950)await pause(6);
      if(tries>=950)throw Error('River queries did not finish');
      const values=[[],[]];
      for(const [idx,q] of queries){
        values[idx].push(gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6);gl.deleteQuery(q);
      }
      const metrics=values.map(v=>{
        const a=[...v].sort((x,y)=>x-y);
        return {median:a[Math.floor(a.length*.5)],p95:a[Math.floor(a.length*.95)]};
      });
      return {values,metrics,error:gl.getError(),timer:true,disjoint:gl.getParameter(ext.GPU_DISJOINT_EXT)};
    }
    window.beamCheck={stage,observe,timed};
    stage(shot);
    return {seen,count,width:app.canvas.width,height:app.canvas.height,touch,gl:gl.getError()};
  },{touch,shot:shots.first});
  assert(setup.seen>0&&setup.count>0);assert.equal(setup.gl,0);
  assert.equal(setup.width,touch?499:1920);assert.equal(setup.height,1080);
  console.log(setup);
  const images=await page.evaluate(n=>beamCheck.observe(n),Math.min(28,frames));
  assert.equal(images.error,0);
  const mean=a=>a.reduce((s,x)=>s+x,0)/a.length;
  const motion=mean(images.decorrelation);
  const averages={};
  for(const [k,v] of Object.entries(images.report)){
    averages[k]={dark:mean(v.map(r=>r.dark)),rms:mean(v.map(r=>r.rms)),mean:mean(v.map(r=>r.mean)),peak:Math.max(...v.map(r=>r.peak))};
  }
  console.table(averages);
  console.log('Mean absolute frame difference of the reflection signal',motion);
  const rows=[];
  const save=()=>writeFile(out+'/results.json',JSON.stringify({setup,images,averages,motion,rows},null,2)+'\n');
  await save();
  // A persistent dark response must move with the waves. The test
  // regions on the sun and handrail allow for rounding and film grain.
  assert(images.report.bridge.every(a=>a.dark>500&&a.mean>3));
  assert(motion>.06,'Reflection signal is stationary');
  assert(averages.light.rms<1.5&&averages.rail.rms<1.5);
  for(const name of opts){
    assert(shots[name]);
    const result=await page.evaluate(async({shot,frames})=>{
      beamCheck.stage(shot);return await beamCheck.timed(frames);
    },{shot:shots[name],frames});
    rows.push({name,...result});await save();
    console.log(name,result.metrics?.map(row=>[row.median.toFixed(4),row.p95.toFixed(4)]));
    assert.equal(result.error,0);
    if(result.timer){
      assert.equal(result.disjoint,false);
      for(const values of result.values){
        assert.equal(values.length,frames);assert(values.every(t=>Number.isFinite(t)&&t>0));
      }
    }
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close();if(server)await server.close()}
