// Paired whole-scene captures, at the original framebuffer resolution.
// "base" is always the running site. The room, street and water shaders
// are unchanged when a second soil resolver is swapped onto its ground.
import {launch} from './browser.mjs';
import {installFrameProbe} from './raw-frame.mjs';
import {revisions,shoreline,channel} from './soil-fixtures.mjs';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const folder=process.argv[2]||'../scratch/riverbed';
const opts=JSON.parse(process.argv[3]||'{}');
const {q=2,touch=q===0,width=touch?390:1920,height=touch?844:1080,dpr=touch?2:1,
       views=opts.all?channel:shoreline,images=false,phases=[17],coverage=false}=opts;
const versions=await revisions(opts.against);
await mkdir(folder,{recursive:true});
const {browser,page,errors}=await launch({width,height,dpr,touch,url:(process.env.WORLD_URL||'http://127.0.0.1:5178/')+'?freeze&q='+q});
const log={opts,samples:[]};
try{
  await page.evaluate(installFrameProbe);
  log.device=await page.evaluate(({versions,coverage})=>{
    const {time,land,settings,display,renderer:r,view:v}=app;
    // Compare alternate shading on exactly the same terrain batches.
    window.app.portals.hills.split=false;
    settings.adaptive=false;settings.freeze=false;display.resize();
    time.meter=true;time.rate=0;time.snap=true;
    const parts=land.ground.parts,base=versions.base;
    const variants={base:parts.map(p=>p.mesh.material)};
    for(const [id,src] of Object.entries(versions)){
      if(id==='base')continue;
      variants[id]=variants.base.map(m=>{
        if(!m.fragmentShader.includes(base.groundSkin)||!m.fragmentShader.includes(base.cropsGLSL))throw Error('Mismatched ground chunks');
        const fragmentShader=m.fragmentShader.replace(base.groundSkin,src.groundSkin).replace(base.cropsGLSL,src.cropsGLSL);
        return new m.constructor({vertexShader:m.vertexShader,fragmentShader,defines:m.defines,uniforms:m.uniforms});
      });
    }
    const gl=r.getContext(),w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
    const bytes=()=>new Uint8Array(w*h*4),ref=bytes(),b=bytes();
    const use=id=>parts.forEach(({mesh},i)=>{mesh.material=variants[id][i]});
    const read=dst=>gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,dst);
    const before=coverage?new Uint16Array(w*h*4):null;
    const after=coverage?new Uint16Array(w*h*4):null;
    window.soilPose=({pose,hour,elapsed})=>{
      app.user.pose(...pose);
      time.choose(hour,0);time.elapsed=elapsed;
      const keys=Object.keys(variants);
      time.meter=true;time.snap=true;
      for(let j=0;j<3;j++)for(const id of keys){use(id);app.draw(0)}
      use('base');drawForwardFrame(before);read(ref);
      return {eye:app.camera.position.toArray(),w,h,elapsed,hour:time.hour};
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
      return {id,changed,visible,rawDelta,mean:avg/(3*w*h),rms:Math.sqrt(err/(3*w*h)),peak,
        where:peak?[where%w,h-1-Math.floor(where/w)]:[],error:gl.getError(),
        image:keep?app.canvas.toDataURL().split(',')[1]:null};
    };
    return {w,h,samples:v.target.samples,depth:r.capabilities.reversedDepthBuffer};
  },{versions,coverage});
  for(const [name,pose] of Object.entries(views))for(const elapsed of phases){
    const sample=await page.evaluate(args=>soilPose(args),{...pose,elapsed});
    const comparisons=[];
    for(const id of [...Object.keys(versions).filter(id=>id!=='base'),'base']){
      const {image,...data}=await page.evaluate(args=>soilCompare(...args),[id,images]);
      if(image)await writeFile(folder+'/'+name+'-'+elapsed+'-'+id+'.png',Buffer.from(image,'base64'));
      assert.equal(data.error,0);
      comparisons.push(data);
    }
    log.samples.push({name,...sample,comparisons});
    console.log(name,elapsed,comparisons.map(a=>[a.id,a.rawDelta,a.changed,a.visible,+a.rms.toFixed(5),a.peak]));
  }
  await writeFile(folder+'/report.json',JSON.stringify({...log,errors},null,2));
  assert.deepEqual(errors,[]);
  for(const sample of log.samples){
    assert.ok(sample.comparisons.at(-1).peak<=1&&sample.comparisons.at(-1).rms<=.003,'Unstable control at '+sample.name);
    for(const c of sample.comparisons){
      if(opts.maxRMS!=null)assert.ok(c.rms<=opts.maxRMS,sample.name+' '+c.id);
      if(opts.maxPeak!=null)assert.ok(c.peak<=opts.maxPeak,sample.name+' '+c.id);
    }
  }
}finally{await browser.close()}
