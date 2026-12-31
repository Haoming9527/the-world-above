// DIST=dist node tests/sign-memory.mjs [output folder]
// Set CONTROL=1 on an earlier build. FALLBACK=1 simulates locked sources.
// NETWORK=1 stress-tests every station and explicitly uploads all prints.
// REFERENCE points at an earlier output directory with first.json mip hashes.
// RECOVERY=1 loses and restores a real GL context before the trip. NATIVE=1
// adds a Chrome memory-infra census for the renderer's canvas allocator.
// Untimed. Compare compact canvas retention and the actual resident mip chains,
// including re-creation after collection. HTML canvas pixels measure reachable
// RGBA8 source area. They do not measure process RSS or GPU driver allocation.
import {preview} from 'vite';
import {resolve} from 'node:path';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {launch} from './browser.mjs';
import {installLedger} from './memory-gl.mjs';
import {visit} from './memory-visit.mjs';

function audit({fallback}){
  const recorded=new WeakMap(),sizes=new WeakMap(),items=[];
  const native=WeakRef,proto=HTMLCanvasElement.prototype,get=proto.getContext;
  const stats={paints:0,reads:0,misses:0,first:[]};
  proto.getContext=function(type){
    const ctx=get.apply(this,arguments);
    if(type==='2d'&&ctx&&!recorded.has(this)){
      const item={ref:new native(this),uploaded:false};
      recorded.set(this,item);items.push(item);
    }
    return ctx;
  };
  const web=WebGL2RenderingContext.prototype;
  for(const name of ['texSubImage2D','texImage2D']){
    const draw=web[name];
    web[name]=function(){
      const src=arguments[arguments.length-1];
      if(arguments[0]===this.TEXTURE_2D&&arguments[1]===0&&recorded.has(src)){
        const handle=this.getParameter(this.TEXTURE_BINDING_2D);
        sizes.set(handle,[src.width,src.height]);
        recorded.get(src).uploaded=true;
      }
      return draw.apply(this,arguments);
    };
  }
  // Three also needs WeakRef internally. Simulate a compatible Three with
  // non-configurable TextureSource.data instead of removing the global.
  if(fallback){
    const descriptor=Object.getOwnPropertyDescriptor;
    Object.getOwnPropertyDescriptor=function(o,name){
      const d=descriptor.apply(this,arguments);
      if(o?.isTextureSource&&name==='data'&&d)d.configurable=false;
      return d;
    };
  }
  globalThis.WeakRef=class extends native{
    constructor(value){
      super(value);
      if(recorded.has(value)){
        this.canvas=true;
        stats.paints++;recorded.get(value).tracked=true;
      }
    }
    deref(){
      const value=super.deref();
      if(this.canvas){
        stats.reads++;
        if(!value){
          stats.misses++;
          if(stats.first.length<3)stats.first.push(new Error().stack);
        }
      }
      return value;
    }
  };
  function resident(){
    const maps=new Map(),{scene,renderer}=app;
    scene.traverse(o=>{
      for(const m of Array.isArray(o.material)?o.material:[o.material]){
        const tex=m?.map;
        if(!tex?.isCanvasTexture||!renderer.properties.has(tex)||maps.has(tex))continue;
        const handle=renderer.properties.get(tex).__webglTexture;
        if(handle&&sizes.has(handle)){
          const lazy=!!Object.getOwnPropertyDescriptor(tex.source,'data').get;
          maps.set(tex,{label:(m.name||o.name||'').slice(-68),lazy,size:sizes.get(handle)});
        }
      }
    });
    return maps;
  }
  window.signReport=()=>{
    let count=0,bytes=0,live=0,cached=0,uploaded=0,uploadedBytes=0;
    for(const item of items){
      const c=item.ref.deref();
      if(!c)continue;
      count++;bytes+=c.width*c.height*4;
      if(item.uploaded){uploaded++;uploadedBytes+=c.width*c.height*4}
      if(item.tracked){live++;cached+=c.width*c.height*4}
    }
    const active=Array.from(resident().values()).filter(x=>x.lazy);
    return {...stats,count,bytes,live,cached,uploaded,uploadedBytes,
      ready:active.length,readyBytes:active.reduce((n,{size:[w,h]})=>n+w*h*4,0)};
  };
  window.signDigest=async reupload=>{
    const {renderer}=app,gl=renderer.getContext(),out=[];
    const before=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING);
    const fb=gl.createFramebuffer();
    try{
      for(const [tex,item] of resident()){
        const {size:[width,height],lazy}=item;
        if(reupload&&!lazy)continue;
        if(reupload){
          tex.dispose();tex.needsUpdate=true;renderer.initTexture(tex);
        }
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER,fb);
        const handle=renderer.properties.get(tex).__webglTexture;
        const n=tex.generateMipmaps?1+Math.floor(Math.log2(Math.max(width,height))):1;
        const hashes=[];
        for(let level=0;level<n;level++){
          gl.framebufferTexture2D(gl.READ_FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,handle,level);
          if(gl.checkFramebufferStatus(gl.READ_FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)
            throw Error('Unreadable '+item.label+' level '+level);
          const w=Math.max(1,width>>level),h=Math.max(1,height>>level);
          const pixels=new Uint8Array(w*h*4);
          gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
          if(gl.getError())throw Error('Readback failed '+item.label+' level '+level);
          const hash=await crypto.subtle.digest('SHA-256',pixels);
          hashes.push(Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join(''));
        }
        out.push({...item,hashes});
      }
    }finally{
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER,before);
      gl.deleteFramebuffer(fb);
    }
    return out;
  };
}

async function canvasStorage(browser){
  const session=await browser.newBrowserCDPSession();
  let bytes=0;
  session.on('Tracing.dataCollected',({value})=>{
    for(const e of value){
      const n=e.args?.dumps?.allocators?.canvas?.attrs?.size?.value;
      if(n)bytes=Math.max(bytes,parseInt(n,16));
    }
  });
  const done=new Promise(r=>session.once('Tracing.tracingComplete',r));
  await session.send('Tracing.start',{categories:'-*,disabled-by-default-memory-infra'});
  const dump=await session.send('Tracing.requestMemoryDump',{deterministic:true,levelOfDetail:'detailed'});
  await session.send('Tracing.end');
  await done;
  await session.detach();
  assert.ok(dump.success&&bytes,'No canvas allocator in memory dump');
  return bytes;
}
const fallback=process.env.FALLBACK==='1',control=process.env.CONTROL==='1';
const recovery=process.env.RECOVERY==='1',native=process.env.NATIVE==='1';
const dir=resolve(process.argv[2]||'../private/checks/sign-memory');
const port=Number(process.env.PORT||5394);
await mkdir(dir,{recursive:true});
const server=await preview({configFile:false,build:{outDir:resolve(process.env.DIST||'dist')},
  preview:{host:'127.0.0.1',port,strictPort:true,open:false}});
try{
  const {browser,page,errors}=await launch({width:414,height:896,touch:true,dpr:2.75,url:null});
  try{
    const report={fallback,control,recovery,errors};
    const client=await page.context().newCDPSession(page);
    async function store(name){
      await client.send('HeapProfiler.collectGarbage');
      await client.send('HeapProfiler.collectGarbage');
      const sample=report[name]=await page.evaluate(()=>signReport());
      sample.heap=await client.send('Runtime.getHeapUsage');
      if(native&&['initial','travel'].includes(name))sample.nativeBytes=await canvasStorage(browser);
      const mib=n=>(n/1048576).toFixed(2);
      console.log(name,'all',mib(sample.bytes),'uploaded',mib(sample.uploadedBytes),
        'replayable',sample.ready,mib(sample.readyBytes),'misses',sample.misses,
        'heap',mib(sample.heap.usedSize),'backing',mib(sample.heap.backingStorageSize));
      await writeFile(dir+'/source.json',JSON.stringify(report,null,2));
    }
    await page.addInitScript(installLedger);
    await page.addInitScript(audit,{fallback});
    if(process.env.NO_ASTC==='1')await page.addInitScript(()=>{
      const p=WebGL2RenderingContext.prototype,get=p.getExtension;
      p.getExtension=function(key){return /astc/i.test(key)?null:get.apply(this,arguments)};
    });
    await page.goto('http://127.0.0.1:'+port+'/?q=0&adaptive=0&freeze',{waitUntil:'domcontentloaded',timeout:90000});
    await page.waitForFunction(()=>window.app||document.querySelector('#curtain')?.innerText?.includes('Unable'),null,{timeout:90000});
    if(recovery){
      await store('beforeLoss');
      await page.evaluate(()=>{
        app.studio.refresh(app.time.elapsed);
        if(signReport().misses)throw Error('Print redrawn in the original probe');
        const ext=app.renderer.getContext().getExtension('WEBGL_lose_context');
        window.restoreSignTest=()=>ext.restoreContext();
        ext.loseContext();
      });
      await page.locator('.problem h2').waitFor();
      await page.evaluate(()=>restoreSignTest());
      await page.getByRole('button',{name:'Start in Lite'}).click();
      await page.waitForFunction(()=>window.app&&app.settings.tier===0,null,{timeout:90000});
      const test=report.recoveryState=await page.evaluate(()=>{
        const {renderer,studio,time,user}=app;
        studio.refresh(time.elapsed);
        const start=user.p.z;
        for(let i=0;i<40;i++)app.step(1/30,{x:0,z:-1,run:false});
        const gl=renderer.getContext();
        return {travel:start-user.p.z,samples:app.view.target.samples,lost:gl.isContextLost(),error:gl.getError()};
      });
      assert.ok(test.travel>.25&&!test.samples&&!test.lost&&!test.error);
    }
    await page.evaluate(()=>{app.time.freeze=true;app.settings.freeze=false;app.display.resize()});
    report.beforeCollection=await page.evaluate(()=>signReport());
    await store('initial');
    await page.evaluate(()=>app.studio.refresh(app.time.elapsed));
    await store('initialProbe');
    assert.equal(report.initialProbe.misses,0,'Opening reflection repainted released signs');
    const route=await page.evaluate(visit,{frames:4});
    await writeFile(dir+'/ledger.json',JSON.stringify(route));
    // Optional upper bound. An ordinary route never forces every station and
    // unloaded canvas into the renderer together.
    if(process.env.NETWORK==='1'){
      const coverage=await page.evaluate(async()=>{
        const {stations,renderer:r,scene}=app;
        for(const station of stations.list){
          const buildings=stations.ensure(station);
          for(const platform of buildings.platforms)platform.elevator.ensure();
          await new Promise(requestAnimationFrame);
        }
        const plates=new Set();
        scene.traverse(o=>{
          for(const m of Array.isArray(o.material)?o.material:[o.material]){
            const t=m?.map;
            if(t?.isCanvasTexture&&(!r.properties.has(t)||!r.properties.get(t).__webglTexture))plates.add(t);
          }
        });
        let count=0;
        for(const t of plates){
          r.initTexture(t);
          if(++count%12===0)await new Promise(requestAnimationFrame);
        }
        const gl=r.getContext();
        return {stations:stations.list.length,plates:plates.size,gl:gl.getError(),lost:gl.isContextLost()};
      });
      report.coverage=coverage;
      console.log('full network census',coverage);
      assert.ok(!coverage.gl&&!coverage.lost);
    }
    await store('travel');
    await page.evaluate(()=>app.studio.refresh(app.time.elapsed));
    await store('probe');
    assert.equal(report.probe.misses,0,'Normal travel or room reflection repainted released signs');
    const first=await page.evaluate(()=>signDigest(false));
    await writeFile(dir+'/first.json',JSON.stringify(first));
    const lazy=first.filter(t=>t.lazy);
    console.log(first.length,'resident,',lazy.length,'replayable,',lazy.reduce((s,t)=>s+t.hashes.length,0),'mips');
    if(control||fallback)assert.equal(lazy.length,0);
    else{
      assert.ok(report.travel.readyBytes>30*1048576);
      if(process.env.REFERENCE){
        const path=resolve(process.env.REFERENCE,'first.json');
        const prior=JSON.parse(await readFile(path,'utf8'));
        const key=t=>[...t.size,...t.hashes].join('/');
        const available=prior.map(key);
        for(const t of lazy){
          const i=available.indexOf(key(t));
          assert.ok(i>=0,'Missing reference mip chain for '+t.label+' '+t.size);
          available.splice(i,1);
        }
      }
      const again=await page.evaluate(()=>signDigest(true));
      await writeFile(dir+'/again.json',JSON.stringify(again));
      await store('reloaded');
      assert.equal(report.reloaded.live,report.probe.live);
      assert.equal(report.reloaded.misses-report.probe.misses,lazy.length);
      assert.equal(again.length,lazy.length);
      for(const [i,expected] of lazy.entries())assert.deepEqual(again[i],expected,'Mip difference at '+i+' '+expected.label);
    }
    assert.equal(route.contextLoss,0);
    assert.deepEqual(route.warnings,[]);
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
}finally{await server.close()}
