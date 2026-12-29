// Paired whole-scene captures, at the original framebuffer resolution.
// Keep the eye cull active in the control. Compare the same projection
// over the uncut terrain and repeat the control to detect drift.
import {launch} from './browser.mjs';
import {preview} from 'vite';
import {resolve} from 'node:path';
import {installFrameProbe} from './raw-frame.mjs';
import {terrainSweep,shoreline} from './soil-fixtures.mjs';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const folder=process.argv[2]||'../scratch/terrain';
const opts=JSON.parse(process.argv[3]||'{}');
const {q=2,touch=q===0,width=touch?390:1920,height=touch?844:1080,dpr=touch?2:1,
       views=opts.quick?shoreline:terrainSweep,images=false,phases=[17],coverage=true}=opts;
const versions=['base','uncut'];
await mkdir(folder,{recursive:true});
const server=process.env.DIST?await preview({configFile:false,build:{outDir:resolve(process.env.DIST)},preview:{host:'127.0.0.1',port:0,open:false}}):null;
if(server)process.env.WORLD_URL='http://127.0.0.1:'+server.httpServer.address().port+'/';
const {browser,page,errors}=await launch({width,height,dpr,touch,url:(process.env.WORLD_URL||'http://127.0.0.1:5178/')+'?freeze&q='+q});
const log={opts,samples:[]};
try{
  await page.evaluate(installFrameProbe);
  log.device=await page.evaluate(({versions,coverage})=>{
    const {time,land,settings,display,renderer:r,view:v}=app;
    settings.adaptive=false;settings.freeze=false;display.resize();
    time.meter=true;time.rate=0;time.snap=true;
    const lens=app.portals.hills;
    const apply=lens.apply;
    if(coverage&&v.target.texture.type!==1016)throw Error('Disable coverage for non-HDR devices');
    const total=()=>land.ground.parts.reduce((count,p)=>count+p.g.instanceCount,0);
    const gl=r.getContext(),w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
    const bytes=()=>new Uint8Array(w*h*4),ref=bytes(),b=bytes();
    const use=id=>{lens.apply=id==='uncut'?()=>{}:apply};
    const read=dst=>gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,dst);
    const before=coverage?new Uint16Array(w*h*4):null;
    const after=coverage?new Uint16Array(w*h*4):null;
    // Isolate the terrain at full resolution. The complete frame includes
    // translucent street objects that can vary even on a zero-second step.
    // Render with the same material, camera, samples, target and sun map.
    const solo=dst=>{
      const previous=r.getRenderTarget();
      try{
        lens.apply();
        r.setRenderTarget(v.target);
        r.render(land.ground.group,app.camera);
        r.readRenderTargetPixels(v.target,0,0,w,h,dst);
      }finally{
        r.setRenderTarget(previous);
        lens.restore();
      }
    };
    const stable=coverage?new Uint16Array(w*h*4):null;
    window.soilPose=({pose,hour,elapsed})=>{
      app.user.pose(...pose);
      time.choose(hour,0);time.elapsed=elapsed;
      const keys=versions;
      time.meter=true;time.snap=true;
      for(let j=0;j<3;j++)for(const id of keys){use(id);app.draw(0)}
      use('base');drawForwardFrame(before);read(ref);
      if(stable)solo(stable);
      return {eye:app.camera.position.toArray(),w,h,elapsed,hour:time.hour,all:total(),eyeCount:lens.count};
    };
    window.soilCompare=(id,keep)=>{
      use(id);drawForwardFrame(after);read(b);
      let changed=0,visible=0,rawDelta=0,err=0,avg=0,peak=0,where=0;
      for(let j=0;j<b.length;j+=4){
        let max=0;
        for(let k=j;k<j+3;k++){
          const d=Math.abs(b[k]-ref[k]);
          avg+=d;err+=d*d;
          if(d>max)max=d;
        }
        if(max)changed++;
        if(max>1)visible++;
        if(max>peak){peak=max;where=j/4}
        if(before&&(before[j]!==after[j]||before[j+1]!==after[j+1]||before[j+2]!==after[j+2]))rawDelta++;
      }
      let isolated=0;
      if(stable){
        solo(after);
        for(let j=0;j<after.length;j+=4){
          if(stable[j]!==after[j]||stable[j+1]!==after[j+1]||stable[j+2]!==after[j+2])isolated++;
        }
      }
      return {id,changed,visible,isolated,rawDelta,mean:avg/(3*w*h),rms:Math.sqrt(err/(3*w*h)),peak,
        where:peak?[where%w,h-1-Math.floor(where/w)]:[],error:gl.getError(),
        image:keep?app.canvas.toDataURL().split(',')[1]:null};
    };
    return {w,h,samples:v.target.samples,depth:r.capabilities.reversedDepthBuffer};
  },{versions,coverage});
  for(const [name,pose] of Object.entries(views))for(const elapsed of phases){
    const sample=await page.evaluate(args=>soilPose(args),{...pose,elapsed});
    const comparisons=[];
    for(const id of [...versions.filter(id=>id!=='base'),'base']){
      const {image,...data}=await page.evaluate(args=>soilCompare(...args),[id,images]);
      if(image)await writeFile(folder+'/'+name+'-'+elapsed+'-'+id+'.png',Buffer.from(image,'base64'));
      assert.equal(data.error,0);
      comparisons.push(data);
    }
    log.samples.push({name,...sample,comparisons});
    console.log(name,elapsed,comparisons.map(a=>[a.id,a.isolated,a.rawDelta,a.changed,a.visible,+a.rms.toFixed(5),a.peak]));
  }
  await writeFile(folder+'/report.json',JSON.stringify({...log,errors},null,2));
  assert.deepEqual(errors,[]);
  assert.ok(log.samples.some(r=>r.all>r.eyeCount&&r.eyeCount>0),'No terrain outside the chosen fields of view');
  for(const sample of log.samples){
    assert.ok(sample.comparisons.at(-1).peak<=1&&sample.comparisons.at(-1).rms<=.003,'Unstable control at '+sample.name);
    for(const c of sample.comparisons){
      if(coverage)assert.equal(c.isolated,0,sample.name+' '+c.id+' terrain alone');
      if(coverage&&opts.exact)assert.equal(c.rawDelta,0,sample.name+' '+c.id+' raw coverage');
      assert.ok(c.rms<=(opts.maxRMS??.003),sample.name+' '+c.id);
      assert.ok(c.peak<=(opts.maxPeak??1),sample.name+' '+c.id);
    }
  }
}finally{await browser.close();await server?.close()}
