// Instrument the real production bundle from context creation. WALK uses
// a deterministic camera and lift drive, not a simulation of player input.
// Enable LEDGER=1 for live WebGL writes and DIST=... for an alternate build.
import {launch} from './browser.mjs';
import {installLedger} from './memory-gl.mjs';
import {writeFile,mkdir} from 'node:fs/promises';
import {preview} from 'vite';
import {resolve,dirname} from 'node:path';
import assert from 'node:assert/strict';
const stage=resolve(process.env.DIST||'dist');
const file=resolve(process.argv[2]||'../private/checks/preflight.json');
const env=process.env;
const views={
  seat:null,
  balcony:[[0,54,-6.12],-0.041,0.207],
  reverse:[[0.36,54,-2.26],2.87,-0.113],
  court:[[0.086,0.119,7.362],0.1,-0.083],
  loopfloor:[[-14.21,0.119,-31],1.542,-0.091],
  skytrain:[[43.523,23.986,-10.647],0.661,-0.357],
  pier:[[-0.14,0.119,-128],0,-0.221],
  toward:[[0.417,-1.5,-138],-1.565,-0.032],
  bridge:[[82.454,0.119,-347],3.12,-0.11],
  flight:[[1240,411,-611],1.19,-0.27],
  strada:[[2,0.119,-70],-0.337,0.084],
  slope:[[2.032,0.119,13.916],3.092,-0.019],
  viale:[[-105,0.08,-52.746],1.408,0.071],
  ridge1:[[-93.771,0.08,-6.231],-0.019,0.17],
  cottages:[[-155.296,0.08,32.915],-1.77,0.057],
  seedshop:[[6.33,0.08,86.77],-1.851,0.153],
  estate:[[-125,222,145],-0.441,-0.876]
};
// A separate 31-view loop exercises the local petal camera, riverbank
// casters, outlying brush and both surveyed canopy levels along the rail.
const outskirts={
  seat:null,
  archive:[[15.3001,.119,-23.5],-1.571,.01],
  blossom:[[35.788,-.1935,-80.417],-.04,-.42],
  reed:[[201.43,-.05,113],-2.293,-.216],
  water:[[-285,-3.25,-144.8],-2.037,-.103],
  shrub:[[771.438,5.509,-66.545],-1.75,-.1],
  shrubNE:[[771.438,5.509,-66.545],-.19,-.1],
  shrubW:[[771.438,5.509,-66.545],1.39,-.1],
  shrubSW:[[771.438,5.509,-66.545],2.94,-.1],
  edge:[[712.25,21,-38],-1.45,-.25],
  bank:[[704.32,23,-48],1.45,-.13],
  west:[[-355,74,-235],-2.7,-.77],
  upstream:[[-1321,114,-220],1.51,-.39],
  headland:[[981,171,-522],.423,-.45],
  woods:[[-642,98,-633],1.34,-.35],
  distant:[[-2150,236,854],2.45,-.21]
};
// Abrupt viewpoint changes exercise first uploads away from the lift route.
const jumps={"seat":null,"loggia":[[-0.19952,53.9905,-4.72858],-0.07403146,0.17561771],"amber":[[-158,0.004999999999999893,-335.41],-1.8994675178430243,-0.12295067701723757],"market":[[208,0,-324],0.35299038782691045,-0.092],"veranda":[[-179.52,0,-341.985],0.4946111611837871,-0.015],"doorstep":[[8.66,0.119,-14.55],0.76,-0.048],"morning":[[2,0.119,-125.5],0.046,0.132],"wheat":[[3478,16.05,-3070],-0.27,-0.17]};
const cameras=env.JUMPS==='1'?jumps:env.OUTSKIRTS==='1'?outskirts:views;
const opts={
 width:Number(env.W)||1280,height:Number(env.H)||720,
 dwell:Number(env.DWELL)||0,frames:Number(env.FRAMES)||10,warmup:Number(env.WARMUP)||9,
 solar:env.SOLAR==='1',initial:env.FIRST==='1',timer:env.TIMER!=='0',checks:env.CHECKS!=='0',
 pixels:(env.PIXELS||'').split(','),ledger:env.LEDGER==='1',walk:env.WALK==='1',dpr:Number(env.DPR)||1,touch:env.TOUCH==='1',
 frozen:env.FREEZE!=='0',inspect:env.INSPECT!=='0',signature:env.SIGNATURE==='1',
 views:env.VIEWS?Object.fromEntries(env.VIEWS.split(',').map(key=>[key,cameras[key]])):cameras,
 repeat:env.REPEAT==='1',tier:Number(env.Q===undefined?2:env.Q),delay:Number(env.DELAY)||0
};
for(const key of Object.keys(opts.views))assert.ok(Object.hasOwn(cameras,key),'Unknown pose '+key);
const srv=await preview({configFile:false,build:{outDir:stage},preview:{host:'127.0.0.1',port:0,open:false}});
const url='http://127.0.0.1:'+srv.httpServer.address().port+'/?q='+opts.tier+(opts.frozen?'&freeze':'&adaptive=0');
const {page,browser,errors}=await launch({...opts,url:null});
function monitor({inspect,initial,signature}){
 window.__readFrame=()=>{
   const gl=document.getElementById('world').getContext('webgl2');
   const w=gl.canvas.width,h=gl.canvas.height;
   const raw=new Uint8Array(w*h*4);
   gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,raw);
   let sum=0,a=0,s=2166136261;
   for(let i=0;i<raw.length;i+=4){const c=raw[i]+raw[i+1]*256+raw[i+2]*65536;s=Math.imul(s^c,16777619);sum+=raw[i]+raw[i+1]+raw[i+2];a+=c!==0?1:0}
   return {w,h,hash:s,light:sum/(w*h*3),active:a/(w*h)};
 };

 const put=window.__profile={calls:[],programs:[],tasks:[],intervals:[],marks:[],where:'boot'};
 const now=()=>performance.now();
 const log=console.info.bind(console);
 console.info=function(step,...details){
  if(['assets ready','compiled','first frame submitted'].includes(step))put.marks.push({t:now(),step,...details});
  log(step,...details);
  // Read before app publication to distinguish the first render from later
  // frames. Keep this synchronizing diagnostic off for pacing measurements.
  if(initial&&step==='first frame submitted')put.initial=window.__readFrame();
 };
 try{new PerformanceObserver(list=>{for(const r of list.getEntries())put.tasks.push({where:put.where,t:r.startTime,d:r.duration})}).observe({type:'longtask',buffered:true})}catch{}
 let previous;function sample(t){const real=now();if(previous&&t-previous.t>=40)put.intervals.push({where:put.where,t:previous.t,frame:t-previous.t,elapsed:real-previous.real});previous={t,real};requestAnimationFrame(sample)}
 requestAnimationFrame(sample);
 if(!inspect)return;
 // Attribute blob-backed staging transfers to their original resource.
 // Weak maps avoid holding decoded source buffers when logging is enabled.
 const decoded=new WeakMap(),urls=new Map(),blob=Response.prototype.blob,objectURL=URL.createObjectURL;
 Response.prototype.blob=async function(){
   const b=await blob.call(this);
   if(this.url)decoded.set(b,new URL(this.url).pathname);
   return b;
 };
 URL.createObjectURL=function(b){
   const u=objectURL.call(this,b),path=decoded.get(b);
   if(path)urls.set(u,path);
   return u;
 };
 if(window.createImageBitmap){
   const bitmap=window.createImageBitmap;
   window.createImageBitmap=async function(b,...args){
     const value=await bitmap.call(this,b,...args);
     if(decoded.has(b))decoded.set(value,decoded.get(b));
     return value;
   };
 }
 const proto=WebGL2RenderingContext.prototype;
 const ids=new WeakMap(),sources=new WeakMap();
 const bind=(key,factory)=>{const raw=proto[key];if(raw)proto[key]=factory(raw)};
 bind('shaderSource',raw=>function(shader,source){
   const [type,name]=['TYPE','NAME'].map(k=>source.match(new RegExp('#define SHADER_'+k+' ([^\\n]*)'))?.[1]?.trim());
   const body=source.split('\n').filter(s=>s.startsWith('#define ')&&!s.startsWith('#define SHADER_')&&!s.includes(' ' + 'saturate(')).join(' ');
   let checksum;
   if(signature){
     // Optional full source check. Exclude this from timing comparisons.
     checksum=2166136261;
     for(let i=0;i<source.length;i++)checksum=Math.imul(checksum^source.charCodeAt(i),16777619);
   }
   const meter=source.includes('packedEV')&&source.includes('uOld')&&source.includes('uNominal');
   sources.set(shader,{type,name,checksum,meter,defines:body.slice(0,650),len:source.length,roots:source.includes('wet=1.-smoothstep(.065,.87'),pen:source.includes('penReceive(')});
   return raw.apply(this,arguments);
 });
 bind('createProgram',raw=>function(){
   const p=raw.apply(this,arguments),i=put.programs.length;
   put.programs.push({i,where:put.where,created:now(),stages:[]});ids.set(p,i);return p;
 });
 bind('attachShader',raw=>function(p,sh){
   const i=ids.get(p);if(i!==undefined)put.programs[i].stages.push(sources.get(sh));return raw.apply(this,arguments);
 });
 for(const key of ['getProgramParameter','getProgramInfoLog','getShaderInfoLog','getActiveUniform','getActiveAttrib','getUniformLocation','linkProgram','compileShader','texStorage2D','texSubImage2D','texImage2D','compressedTexSubImage2D','texStorage3D','texSubImage3D','generateMipmap','bufferData','bufferSubData','readPixels','checkFramebufferStatus','getParameter','getQueryParameter','getError','clientWaitSync']){
   bind(key,raw=>function(a,b){
     const t=now(),ret=raw.apply(this,arguments),d=now()-t;
     if(key==='getProgramInfoLog'){
       const id=ids.get(a),entry=put.programs[id];if(entry)Object.assign(entry,{first:put.where,firstMS:t,wait:d});
     }
     if(d>=3){const src=arguments[arguments.length-1],texture=key==='texSubImage2D'?(urls.get(src?.src)||decoded.get(src)||src?.src||src?.constructor?.name+':'+src?.width+'×'+src?.height):undefined;
       put.calls.push({t,where:put.where,d,key,id:ids.get(a),arg:Number.isFinite(a)?a:b,texture,draw:put.draw});
     }
     return ret;
   });
 }
}
async function run({solar,frames,warmup,views,timer,repeat,checks,delay,frozen,walk,pixels,dwell}){
 const {app:a,__profile:put}=window;
 if(!a)throw Error(document.querySelector('#curtain')?.innerText||'Loading failed');
 const {renderer,user,time,scene}=a;
 const gl=renderer.getContext(),ext=timer&&gl.getExtension('EXT_disjoint_timer_query_webgl2');
 const now=()=>performance.now(),tick=()=>new Promise(r=>requestAnimationFrame(r));
 time.freeze=true;time.meter=true;
 if(delay)await new Promise(r=>setTimeout(r,delay));
 const trace=put.trace=[],checksums=put.checksums={};
 const ledger=window.__worldBudget,stores=put.stores=[];
 if(ledger)stores.push(ledger.checkpoint('opening'));
 if(put.programs.length){
  const sections=put.sections=[];
  function piece(o,k,name) {
    if(!o?.[k])return;
    const real=o[k];
    o[k]=function(){
     const last=put.draw;put.draw=name;
     const t=now();const result=real.apply(this,arguments);const d=now()-t;
     if(d>=3)sections.push({t,d,name,where:put.where});put.draw=last;return result;
    };
  }
  for(const k of ['traffic','stations','home','land','ways','quay','ward','bridge','harbour','orchard','district','civic','riverside','woods','herbs','crowd','flowers','shadows','intake','studio'])piece(a[k],'update',k);
  piece(a.quay.light,'next','environment');piece(a.reflection,'render','reflection');
  piece(a.view,'render','frame');
 }
  // Stand on the threshold long enough for view-dependent upload queues.
  // Every idle callback still competes with a complete frame of the scene.
  if(dwell){
    ledger?.begin('threshold');put.where='threshold';
    for(let i=0;i<dwell;i++){
      put.where='threshold '+i;
      const t=await tick();
      time.elapsed+=1/60;user.align(0,true);
      const a0=now();a.draw(1/60);
      (put.threshold??=[]).push([t,now()-a0,renderer.info.memory.textures]);
    }
    if(ledger)stores.push(ledger.checkpoint('threshold'));
    if(gl.getError())throw Error('WebGL error at threshold');
  }
 const read=window.__readFrame;
 const legs={};
 const lift=a.quay.well.motor;
 const {state:s}=a.home;
 const dt=.16;
 const still=(name,n)=>{legs[name]=[n,()=>{}]};
 const move=(name,n,p1,p2,yaw,yawEnd=yaw,pitch=-.04)=>{
   legs[name]=[n,t=>user.pose(p1.map((v,i)=>v+(p2[i]-v)*t),yaw+(yawEnd-yaw)*t,pitch)];
 };
 if(walk){
    a.settings.freeze=false;a.settings.adaptive=false;a.display.resize();
    user.pose([.23,54,1.62],Math.PI,-.08);lift.reset(1,true);
    still('wake',12);
    legs.open=[10,()=>{s.door=true}];
    move('gallery',23,[.23,54,1.62],[.23,54,9.705],Math.PI);
    move('turn',9,[.23,54,9.705],[.23,54,9.705],Math.PI,0);
    const ride=target=>(t,i)=>{
       if(!i){s.door=false;lift.request(target)}
       lift.advance(dt);
       user.pose([.23,lift.h,9.705],target?Math.PI:0,-.09);
    };
    legs.descent=[134,ride(0)];
    move('court',27,[.23,.119,9.705],[.23,.119,.25],0);
    move('market',63,[.23,.119,.25],[-1.92,.119,-21],0);
    move('promenade',36,[-1.92,.119,-21],[-7.48,.119,-31],0,1.45);
    move('Loop',17,[-7.48,.119,-31],[-14.21,.119,-31],1.45);
    move('back-Loop',17,[-14.21,.119,-31],[-7.48,.119,-31],1.45);
    move('back-promenade',36,[-7.48,.119,-31],[-1.92,.119,-21],1.45,Math.PI);
    move('back-market',63,[-1.92,.119,-21],[.23,.119,.25],Math.PI);
    move('back-court',27,[.23,.119,.25],[.23,.119,9.705],Math.PI);
    legs.ascent=[134,ride(1)];
    move('back-turn',9,[.23,54,9.705],[.23,54,9.705],Math.PI,0);
    legs.reopen=[10,()=>{s.door=true}];
    move('back-gallery',23,[.23,54,9.705],[.23,54,1.62],0);
    still('back-wake',12);
 }
 const viewList=walk?Object.keys(legs).map(k=>[k]):Object.entries(views);
 if(repeat&&!walk)viewList.push(...viewList.slice(0,-1).reverse().map(([k,v])=>['back-'+k,v]));
 let prev;
 for(const [name,pose] of viewList){
   put.where=name+' enter';ledger?.begin(name);
   if(!walk){if(pose)user.pose(...pose);else user.reset();}
   const queue=[];
   const collect=()=>{
     if(!ext||!queue.length)return;
     const bad=gl.getParameter(ext.GPU_DISJOINT_EXT);
     while(queue.length&&gl.getQueryParameter(queue[0].query,gl.QUERY_RESULT_AVAILABLE)){
       const {query,row}=queue.shift();
       if(!bad)row.gpu=gl.getQueryParameter(query,gl.QUERY_RESULT)*1e-6;
       gl.deleteQuery(query);
     }
   };
   const count=walk?legs[name][0]:frames;for(let i=walk?0:-warmup;i<count;i++){
     put.where=name+' '+i;
     const stamp=await tick(),t=now();
     if(solar)time.hour=[6.3,10.6,13.7,17.6,20.8][(i+warmup)%5];
     time.elapsed+=walk?dt:1/60;
     if(walk)legs[name][1]((i+1)/count,i);else{user.look(Math.sin(i*.092)*.006,Math.cos(i*.049)*.00095);user.align(0,true);}
     const start=now(),row={name,i,hour:time.hour,stamp,t,logic:start-t};
     const q=ext&&i>=0?gl.createQuery():null;
     if(q)gl.beginQuery(ext.TIME_ELAPSED_EXT,q);
     a.draw(walk?dt:1/60);
     if(q){gl.endQuery(ext.TIME_ELAPSED_EXT);queue.push({query:q,row})}
     const done=now();
     collect();const end=now();
     Object.assign(row,{draw:done-start,poll:end-done,end,programs:renderer.info.programs.length,textures:renderer.info.memory.textures,calls:renderer.info.render.calls});
     if(prev)Object.assign(row,{interval:stamp-prev.stamp,between:t-prev.end,real:t-prev.t});
     trace.push(row);prev=row;
   }
   put.where=name+' sync';prev=null;
   if(walk)checksums[name]={p:user.p.toArray(),lift:lift.phase,h:lift.h};else if(checks)checksums[name]=read();else gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
   if(pixels.includes(name))(put.frames??={})[name]=renderer.domElement.toDataURL('image/png');
   for(let n=20;queue.length&&n-->0;){await tick();collect()}
   if(ledger)stores.push(ledger.checkpoint(name));
   if(gl.getError())throw Error('WebGL error at '+name);
 }
 const byId=new Map(put.programs.map(p=>[p.i,p]));
 const r=renderer.info.programs;
 for(let i=0;i<r.length;i++){
   if(r.length!==put.programs.length)break;
   const p=byId.get(i);
   if(!p)continue;
   p.key=r[i].cacheKey;
   p.programName=r[i].name;
 }
 if(r.length===put.programs.length){
   scene.traverse(node=>{
     const material=node.material;
     if(!material)return;
     const arr=Array.isArray(material)?material:[material];
     for(const m of arr){
       if(!renderer.properties.has(m))continue;
       const set=renderer.properties.get(m).programs;
       if(!set)continue;
       for(const prog of set.values()){
          const p=byId.get(r.indexOf(prog));if(!p)continue;
          const ancestors=[];for(let v=node;v&&v!==scene;v=v.parent)if(v.name)ancestors.unshift(v.name);
          const path=ancestors.join('/')+' • '+(m.name||m.type);
          const list=p.roles??=[];
          if(list.length<4&&!list.includes(path))list.push(path.slice(0,186));
       }
     }
   });
 }
 put.perf=performance.getEntriesByType('mark').map(m=>({name:m.name,t:m.startTime}));
 if(window.__checkUploads)put.plateChecks=window.__checkUploads(gl);
 put.final={programs:r.length,textures:renderer.info.memory.textures,geometries:renderer.info.memory.geometries,wall:now()};
 return put;
}
try{
 if(opts.ledger)await page.addInitScript(installLedger,{slowMs:20});
 await page.addInitScript(monitor,opts);
 if(env.UPLOADS==='1'){
   const {installReadback}=await import('./upload-gl.mjs');
   await page.addInitScript(installReadback,{fail:env.REJECT_BITMAP==='1'});
 }
 await page.goto(url,{waitUntil:'domcontentloaded',timeout:120000});
 await page.waitForFunction(()=>window.app||document.querySelector('#curtain')?.innerText?.includes('Unable'),null,{timeout:120000});
 const result=await page.evaluate(run,opts);
 await mkdir(dirname(file),{recursive:true});
 if(result.frames){
   const path=file.replace(/\.json$/i,'')+'-frames';
   await mkdir(path,{recursive:true});
   for(const [k,v] of Object.entries(result.frames)){
     if(!/^[A-Za-z0-9-]+$/.test(k))throw Error('Invalid shot name');
     await writeFile(path+'/'+k+'.png',Buffer.from(v.split(',')[1],'base64'));
   }
   delete result.frames;
 }
 await writeFile(file,JSON.stringify({stage,file,opts,...result,errors}));
 console.log(file,result.final,'total',result.programs.length,result.marks,'program waits',result.calls.filter(v=>v.key.startsWith('getProgram')&&v.d>=25).length);
 assert.deepEqual(errors,[]);
 if(env.ASSERT_WARM==='1'){
   assert.ok(opts.inspect&&result.programs.length,'ASSERT_WARM requires shader tracing');
   // The first manual frame enables the exposure meter when launched frozen.
   const [{name,i}]=result.trace,first=opts.dwell?'threshold 0':name+' '+i;
   const late=result.programs.filter(p=>p.where!=='boot'&&
     !(opts.frozen&&p.where===first&&p.stages.some(s=>s.meter)));
   assert.deepEqual(late.map(p=>[p.where,p.programName,p.key]),[],'New programs on the scripted route');
 }
 if(opts.initial)assert.ok(result.initial?.active>.4&&result.initial?.light>1,'Blank opening frame');
 if(opts.walk){
   assert.equal(result.checksums.descent.h,.119);
   assert.equal(result.checksums.ascent.h,54);
   assert.equal(result.checksums['back-wake'].p[1],54);
 }
 else if(opts.checks)for(const [key,r] of Object.entries(result.checksums))assert.ok(r.active>.4&&r.light>1,key+' blank');
}finally{await browser.close();await srv.close()}
