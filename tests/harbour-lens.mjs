// Reproject a moving view over the ferry and compare to stratified rays.
// The actual touch path supplies the pose, clipping planes and exposure.
// Thereafter only the view is panned. No subject is moved between settings.
import {launch} from './browser.mjs';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const dir=process.argv[2]||'../scratch/harbour-lens';
const config=JSON.parse(process.argv[3]||'{}');
const {n=6,frames=8,variants={single:{enabled:false,msaa:0},before:{compact:.463,decay:14.1*53/30,msaa:0},fallback:{msaa:0},pair:{msaa:2}},
       hz=30,pan=.000816,dt=1/hz}=config;
const {page,browser,errors}=await launch({width:390,height:844,touch:true,dpr:2,url:(process.env.WORLD_URL||'http://127.0.0.1:5178/')+'?freeze&q=0'});
await mkdir(dir,{recursive:true});
try{
  await page.evaluate(()=>{
    const {time,user,settings,display}=app;
    settings.freeze=false;settings.adaptive=false;settings.reduce=false;
    // Isolate the single-sample and paired native raster modes.
    display.resize();app.view.resize(app.canvas.width,app.canvas.height);
    time.meter=true;time.snap=true;user.reset();
    app.draw(0);time.snap=false;time.rate=1;
    for(let i=0;i<12;i++)app.step(1/30);
  });
  const cdp=await page.context().newCDPSession(page);
  for(const [type,y] of [['touchStart',614],['touchMove',564]])
    await cdp.send('Input.dispatchTouchEvent',{type,touchPoints:[{x:99,y,id:1,force:1}]});
  const info=await page.evaluate(async ({pan,dt,n})=>{
    const {view:v,renderer:r,user:u,camera:c,time:t}=app;
    const {pixelStudy}=await import('/scripts/optics/footprint.js');
    for(let i=0;i<116;i++)app.step(1/30);
    const meter=new Uint8Array(4);
    r.readRenderTargetPixels(v.transport.meter,0,0,1,1,meter);
    const ev=(meter[0]+meter[1]/255)*8/255-3;
    t.meter=false;v.u.uGain.value=2**ev;
    const gl=r.getContext(),g=gl.getExtension('EXT_disjoint_timer_query_webgl2'),yaw=u.yaw;
    const def={enabled:true,paired:v.emulsion.paired,stagger:v.emulsion.stagger,decay:v.emulsion.decay,compact:v.emulsion.compact,msaa:v.target.samples};
    const log=[],queries=[];
    const collect=()=>{
      if(!g||!queries.length)return;
      const bad=gl.getParameter(g.GPU_DISJOINT_EXT);
      while(queries.length&&gl.getQueryParameter(queries[0],gl.QUERY_RESULT_AVAILABLE)){
        const q=queries.shift();
        if(!bad)log.push(gl.getQueryParameter(q,gl.QUERY_RESULT)*1e-6);
        gl.deleteQuery(q);
      }
    };
    window.setStudy=tune=>{
      const {msaa,...options}={...def,...tune};
      Object.assign(v.emulsion,options);v.emulsion.reset();
      if(msaa!==v.target.samples){v.target.dispose();v.target.samples=msaa}
      log.length=0;
    };
    const frame=(i,record)=>{
      u.yaw=yaw+pan*i;u.align(0,true);
      t.snap=false;
      const q=record&&g?gl.createQuery():null,render=v.render;
      if(q)gl.beginQuery(g.TIME_ELAPSED_EXT,q);
      v.render=function(_, ...rest){render.call(this,dt,...rest)};
      try{app.draw(0)}finally{v.render=render}
      if(q){gl.endQuery(g.TIME_ELAPSED_EXT);queries.push(q)}
    };
    window.timing=async()=>{
      for(let i=0;queries.length&&i<30;i++){
        await new Promise(requestAnimationFrame);collect();
      }
      if(queries.length)throw Error('Unavailable GPU timer');
      return log;
    };
    window.stepStudy=async(i,reference,capture)=>{
      frame(i,!reference&&i>=0);
      if(!capture)return;
      if(reference){
        const {images}=await pixelStudy(app,{here:true,n,save:true,variants:{}});
        return images.reference;
      }
      return r.domElement.toDataURL().slice(22);
    };
    const sizes=k=>Array.from(gl.getInternalformatParameter(gl.RENDERBUFFER,k,gl.SAMPLES));
    return {ev,yaw,eye:c.position.toArray(),size:[v.target.width,v.target.height],def,
      formats:{rgba16f:sizes(gl.RGBA16F),depth:sizes(c.reversedDepth?gl.DEPTH_COMPONENT32F:gl.DEPTH_COMPONENT24)},error:gl.getError()};
  },{pan,dt,n});
  console.log(info);
  if(!info.formats.rgba16f.includes(2)||!info.formats.depth.includes(2))delete variants.pair;
  const entries=Object.entries(variants),report={n,frames,dt,pan,info,variants,times:{}};
  if(n)entries.push(['reference',{msaa:0}]);
  for(const [id,tune] of entries){
    const ref=id==='reference';
    await page.evaluate(settings=>setStudy(settings),tune);
    for(let i=ref?0:-15;i<frames;i++){
      const img=await page.evaluate(([j,r,save])=>stepStudy(j,r,save),[i,ref,i>=0&&i<(config.captures??frames)]);
      if(img)await writeFile(dir+'/'+id+'-'+i+'.png',Buffer.from(img,'base64'));
    }
    const times=await page.evaluate(()=>timing());
    report.times[id]=times;
    const error=await page.evaluate(()=>app.renderer.getContext().getError());
    assert.equal(error,0,id);
    console.log(id,'GPU median',times.sort((a,b)=>a-b)[times.length>>1]);
    await writeFile(dir+'/report.json',JSON.stringify(report,null,2));
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close()}

