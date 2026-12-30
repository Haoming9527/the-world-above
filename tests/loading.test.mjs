import {test} from 'node:test';
import assert from 'node:assert/strict';
import {LoadingManager,Texture,TextureLoader} from 'three';
import {plates,ahead} from '../src/base/loader.js';
import {streetTransfers} from '../src/view/preflight.js';

// Isolate browser failure paths. The GL integration test separately traces
// all levels of every prepared GPU texture in the actual renderer.
function browser(t,options={}){
  const manager=new LoadingManager(),properties=new Map(),trace=[];
  const renderer={properties,initTexture(texture){
    trace.push(['upload',texture.image.constructor.name]);
    properties.set(texture,{__webglTexture:{}});
    texture.onUpdate?.(texture);
  }};
  if(options.blocks)renderer.extensions={has:()=>true,get:()=>({getSupportedProfiles:()=>['ldr']})};
  const binding=(name,value)=>{
    const descriptor=Object.getOwnPropertyDescriptor(globalThis,name);
    Object.defineProperty(globalThis,name,{value,configurable:true});
    t.after(()=>descriptor?Object.defineProperty(globalThis,name,descriptor):delete globalThis[name]);
  };
  class Source{
    width=2048;height=2048;
    set src(path){queueMicrotask(()=>this.onload())}
  }
  class Bitmap extends Source{
    close(){trace.push(['close'])}
  }
  binding('Image',Source);binding('HTMLImageElement',Source);binding('ImageBitmap',Bitmap);
  binding('createImageBitmap',(source,o)=>{
    trace.push(['decode',options.ignoreFlip?null:o.imageOrientation,o.premultiplyAlpha,o.colorSpaceConversion]);
    if(options.throw)throw Error('Unsupported');
    if(options.reject)return Promise.reject(Error('Unsupported'));
    return Promise.resolve(new Bitmap());
  });
  t.mock.method(globalThis,'fetch',async url=>{
    trace.push(['read',url]);
    if(options.fetchError)throw Error('Offline');
    return new Response(new Uint8Array([0,1,2]));
  });
  t.mock.method(TextureLoader.prototype,'load',function(url,ok){
    trace.push(['native',url]);
    const result=new Texture(new Source());
    queueMicrotask(()=>ok(result));return result;
  });
  const loader=plates(manager,Boolean(options.compact||options.blocks),renderer);
  return {renderer,loader,trace,Source,Bitmap};
}
test('Prepare once, honour orientation and restore the original CPU texture and callback',async t=>{
  const {renderer,loader,trace,Bitmap}=browser(t);
  const texture=await loader.loadAsync('/grafts/register.webp');
  const source=texture.image;
  let event;
  const report=value=>{event=value};
  texture.onUpdate=report;
  await ahead(renderer,texture);
  assert.ok(texture.image instanceof Bitmap);
  renderer.initTexture(texture);
  assert.equal(texture.image,source);
  assert.equal(texture.onUpdate,report);
  assert.equal(event,texture);
  await ahead(renderer,texture);
  assert.deepEqual(trace,[['read','/grafts/register.webp'],['decode','flipY','none','none'],['upload','Bitmap'],['close']]);
});
test('Startup uploads wait for the link fence, retaining non-flipped data maps',async t=>{
  const {renderer,loader,trace,Source}=browser(t,{compact:true});
  const texture=await loader.loadAsync('/geography/land.webp');texture.flipY=false;
  let unlock;
  const gate=new Promise(resolve=>{unlock=resolve});
  const warm=loader.warm(renderer,gate);
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(trace,[['read','/geography/land.webp'],['decode','none','none','none']]);
  unlock();await warm;
  assert.equal(texture.image.constructor,Source);
  assert.deepEqual(trace.slice(-2),[['upload','Bitmap'],['close']]);
});
test('Fallback and concurrent access leave the original source intact',async t=>{
  for(const key of ['ignoreFlip','throw','reject','fetchError','alreadyUploaded','resized','redirected']){
    await t.test(key,async tt=>{
      const {renderer,loader,trace,Source}=browser(tt,{[key]:true});
      const texture=await loader.loadAsync('/archive/bindings.webp');
      const promise=ahead(renderer,texture);
      if(key==='alreadyUploaded')renderer.initTexture(texture);
      if(key==='resized')texture.image=new Source();
      if(key==='redirected')texture.flipY=false;
      const original=texture.image;
      await promise;
      assert.equal(texture.image,original);
      assert.equal(texture.image.constructor,Source);
      assert.equal(texture.onUpdate,null);
      if(['ignoreFlip','alreadyUploaded','resized','redirected'].includes(key))assert.deepEqual(trace.at(-1),['close']);
      if(key==='fetchError')assert.deepEqual(trace.at(-1),['native','/archive/bindings.webp']);
    });
  }
});
test('A failed optional block packet takes the original image path exactly once',async t=>{
  const {renderer,loader,trace,Source}=browser(t,{blocks:true,fetchError:true});
  const texture=await loader.loadAsync('/residents/compact/weave.jpg');
  await loader.warm(renderer,Promise.resolve());
  assert.equal(texture.image.constructor,Source);
  assert.equal(texture.isCompressedTexture,false);
  assert.deepEqual(trace,[['read','/blocks/residents/compact/weave.bin'],['native','/residents/compact/weave.jpg']]);
});
test('Keep oversized images on the normal hardware-dependent resize path',async t=>{
  const {renderer,loader,trace,Source}=browser(t);
  renderer.capabilities={maxTextureSize:2048};
  const texture=await loader.loadAsync('/geography/cover.webp');
  texture.image.width=2049;
  await loader.warm(renderer,Promise.resolve());
  assert.equal(texture.image.constructor,Source);
  assert.deepEqual(trace,[['read','/geography/cover.webp']]);
});
test('Unlisted resources leave the manager, native image and loading policy alone',async t=>{
  const {loader,renderer,trace,Source}=browser(t,{compact:true});
  const texture=await loader.loadAsync('/paper/panel.webp');
  const before=texture.image;
  assert.equal(loader.manager.resolveURL('/district/rail.bin'),'/district/rail.bin');
  await loader.warm(renderer,Promise.resolve());await ahead(renderer,texture);
  assert.equal(texture.image,before);
  assert.equal(before.constructor,Source);
  assert.deepEqual(trace,[['native','/paper/panel.webp']]);
});

test('Cross-room images retain the browser’s shared image cache',async t=>{
  const {loader,renderer,trace}=browser(t);
  const urls=['/breakfast/snyder.jpg','/cafe/copper-n.webp'];
  for(const path of urls)await loader.loadAsync(path);
  await loader.warm(renderer,Promise.resolve());
  assert.deepEqual(trace,urls.map(path=>['native',path]));
});
test('A failed acceleration fetch can be retried without a cached rejection',async t=>{
  const options={fetchError:true};
  const {renderer,loader,trace}=browser(t,options);
  const url='/grafts/register.webp';
  await loader.loadAsync(url);options.fetchError=false;
  const texture=await loader.loadAsync(url);
  await ahead(renderer,texture);
  renderer.initTexture(texture);
  assert.deepEqual(trace.map(x=>x[0]),['read','native','read','decode','upload','close']);
});
test('Once startup completes later loads do not enter a spent decode queue',async t=>{
  const {renderer,loader,trace}=browser(t);
  await loader.warm(renderer,Promise.resolve());
  await loader.loadAsync('/atelier/print.webp');
  await loader.warm(renderer,Promise.resolve());
  assert.deepEqual(trace,[['native','/atelier/print.webp']]);
});

function passage(t,renderer,textures,compact){
  const motor={phase:'idle',target:0};
  const room={traverse(visit){for(const map of textures)visit({material:{map}})}};
  const assets={room},market={grafts:assets,archive:assets,workshop:assets};
  const tasks=[];
  const prop=Object.getOwnPropertyDescriptor(globalThis,'requestIdleCallback');
  Object.defineProperty(globalThis,'requestIdleCallback',{value:fn=>tasks.push(fn),configurable:true});
  t.after(()=>prop?Object.defineProperty(globalThis,'requestIdleCallback',prop):delete globalThis.requestIdleCallback);
  const step=streetTransfers({quay:{well:{motor,aboard:()=>true}},ward:{market,cafe:assets},
    civic:{group:room},renderer,settings:{compact,tier:compact?0:2}});
  return {motor,step,tasks};
}
test('Only a descending passenger can start the one-upload-per-frame street queue',async t=>{
  const {renderer,loader,trace,Source}=browser(t);
  const textures=await Promise.all(['/grafts/register.webp','/archive/bindings.webp','/cafe/sand.webp'].map(x=>loader.loadAsync(x)));
  textures[1].image.width=1704;textures[2].image.width=960;
  const {motor,step,tasks}=passage(t,renderer,textures,false);
  step();motor.phase='moving';motor.target=1;step();
  assert.equal(tasks.length,0);
  assert.equal(trace.filter(e=>e[0]==='decode').length,0);
  motor.target=0;
  for(const [i,texture] of textures.entries()){
    step();step();
    assert.equal(tasks.length,1);
    if(!i)assert.equal(trace.filter(e=>e[0]==='decode').length,2);
    await tasks.shift()();
    assert.equal(renderer.properties.size,i+1);
    assert.ok(renderer.properties.has(texture));
    assert.equal(texture.image.constructor,Source);
  }
  step();assert.equal(tasks.length,0);
  assert.equal(trace.filter(e=>e[0]==='close').length,3);
});
test('Compact rides keep all GL allocations demand-driven',async t=>{
  const {renderer,loader,trace,Bitmap}=browser(t,{compact:true});
  const texture=await loader.loadAsync('/grafts/compact/register.webp');
  const {motor,step,tasks}=passage(t,renderer,[texture],true);
  motor.phase='moving';step();step();
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(tasks.length,0);
  assert.equal(renderer.properties.size,0);
  assert.ok(texture.image instanceof Bitmap);
  renderer.initTexture(texture);
  assert.equal(trace.at(-1)[0],'close');
});
test('Unvisited materials release prepared bitmaps after their short window',async t=>{
  const {renderer,loader,trace}=browser(t);
  const texture=await loader.loadAsync('/archive/bindings.webp'),original=texture.image;
  let expiry;
  t.mock.method(globalThis,'setTimeout',(callback,delay)=>{
    assert.equal(delay,18000);expiry=callback;
  });
  await ahead(renderer,texture);
  assert.notEqual(texture.image,original);
  expiry();
  assert.equal(texture.image,original);
  assert.equal(texture.onUpdate,null);
  assert.equal(trace.at(-1)[0],'close');
});

function outside(t,loader,renderer){
  const tasks=[],prev=Object.getOwnPropertyDescriptor(globalThis,'requestIdleCallback');
  Object.defineProperty(globalThis,'requestIdleCallback',{value:fn=>tasks.push(fn),configurable:true});
  t.after(()=>prev?Object.defineProperty(globalThis,'requestIdleCallback',prev):delete globalThis.requestIdleCallback);
  const well={motor:{phase:'idle',target:1}};
  let lost=false;
  renderer.getContext=()=>({isContextLost:()=>lost});
  const app={depot:{loader},renderer,user:{flight:false},quay:{well},home:{state:{door:false}},
    settings:{compact:false,tier:2}};
  return {app,step:streetTransfers(app),tasks,lose(){lost=true}};
}
test('Airborne visitors prepare one street surface at a time, between frames',async t=>{
  const {renderer,loader,trace,Source,Bitmap}=browser(t);
  const textures=await Promise.all(['/riparian/stone.webp','/cafe/sand.webp','/grafts/register.webp'].map(s=>loader.loadAsync(s)));
  const {app,step,tasks}=outside(t,loader,renderer);
  step(0);step(1/60);
  assert.equal(tasks.length,0);
  app.user.flight=true;
  step(1/60);step(1/60);
  assert.equal(tasks.length,1);
  await tasks.shift()();
  assert.equal(renderer.properties.size,0);
  assert.equal(textures.filter(v=>v.image instanceof Bitmap).length,1);
  const first=textures.find(v=>v.image instanceof Bitmap);
  renderer.initTexture(first);
  step(1/60);
  await tasks.shift()();
  assert.equal(tasks.length,0);
  assert.equal(renderer.properties.size,1);
  for(let i=0;i<2;i++){
    step(1/60);await tasks.shift()();
    step(1/60);await tasks.shift()();
    assert.equal(tasks.length,0);
  }
  assert.equal(renderer.properties.size,3);
  assert.equal(trace.filter(v=>v[0]==='close').length,3);
  assert.equal(trace.filter(v=>v[0]==='upload').length,3);
  assert.ok(textures.every(t=>t.image.constructor===Source));
  assert.equal(loader.district.length,0);
});
test('Background district work pauses on the lower tiers and avoids lost contexts',async t=>{
  const {renderer,loader,trace,Source}=browser(t);
  const tile=await loader.loadAsync('/understory/ears.webp');
  const {app,tasks,step,lose}=outside(t,loader,renderer);
  app.settings.tier=1;
  for(let i=0;i<300;i++)step(1/30);
  assert.equal(tasks.length,0);
  app.settings.tier=2;
  for(let i=0;i<120;i++)step(1/30);
  assert.equal(tasks.length,1);
  await tasks.shift()();lose();await tasks.shift()();
  assert.equal(renderer.properties.size,0);
  assert.ok(!trace.some(r=>r[0]==='upload'));
  // A direct call here models the normal expiry/cleanup callback.
  tile.onUpdate(tile);
  assert.equal(tile.image.constructor,Source);
});
for(const cause of ['reject','throw','ignoreFlip','fetchError']){
  test('Failed background preparation leaves the district drawable, '+cause,async t=>{
    const {renderer,loader,trace,Source}=browser(t,{[cause]:true});
    const t1=await loader.loadAsync('/riparian/stone.webp');
    const t2=await loader.loadAsync('/civic/paving.webp');
    const {app,tasks,step}=outside(t,loader,renderer);
    app.home.state.door=true;
    step(1/60);
    assert.equal(tasks.length,1);
    await tasks.shift()();
    assert.equal(tasks.length,0);
    assert.equal(renderer.properties.size,0);
    assert.ok(t1.image.constructor===Source&&t2.image.constructor===Source);
    for(let i=0;i<3;i++)step(1/30);
    assert.equal(tasks.length,0);
    renderer.initTexture(t1);
    renderer.initTexture(t2);
    assert.deepEqual(trace.filter(v=>v[0]==='upload'),[['upload','Source'],['upload','Source']]);
    assert.equal(trace.filter(v=>v[0]==='close').length,cause==='ignoreFlip'?2:0);
  });
}
test('Changing quality between decoding and transfer cancels early GL work',async t=>{
  const {renderer,loader,trace,Source}=browser(t);
  const plate=await loader.loadAsync('/understory/ears.webp');
  const {app,tasks,step}=outside(t,loader,renderer);
  app.user.flight=true;
  step(1/60);await tasks.shift()();
  app.settings.tier=1;
  await tasks.shift()();
  assert.equal(renderer.properties.size,0);
  assert.equal(tasks.length,0);
  renderer.initTexture(plate);
  assert.equal(plate.image.constructor,Source);
  assert.equal(trace.filter(v=>v[0]==='close').length,1);
});

test('Compact devices above Lite retain the original shop image policy',async t=>{
  const {loader,renderer,trace,Source}=browser(t,{compact:true});
  for(const key of ['/workshop/stock-small.webp','/cafe/awning.webp','/lido/vine-n.webp']){
    const image=await loader.loadAsync(key);
    assert.equal(image.image.constructor,Source);
    assert.deepEqual(trace.at(-1),['native',key]);
  }
  await loader.warm(renderer,Promise.resolve());
  assert.equal(loader.storefrontReady,undefined);
  assert.equal(trace.length,3);
});
test('Compact shop material decode reserves no graphics store until first use',async t=>{
  const {renderer,loader,trace,Bitmap}=browser(t,{compact:true});
  loader.stageShops=true;
  const print=await loader.loadAsync('/workshop/stock-small.webp');
  const vine=await loader.loadAsync('/lido/vine-n.webp');
  const source=print.image,original=vine.image;
  await loader.warm(renderer,Promise.resolve());
  assert.equal(loader.storefrontReady,true);
  assert.ok(print.image instanceof Bitmap);
  assert.equal(vine.image,original);
  assert.equal(renderer.properties.size,0);
  renderer.initTexture(print);assert.equal(print.image,source);
  await ahead(renderer,vine);assert.ok(vine.image instanceof Bitmap);
  renderer.initTexture(vine);assert.equal(vine.image,original);
  assert.equal(trace.filter(v=>v[0]==='close').length,2);
});
test('Unavailable shop orientation support leaves native images intact',async t=>{
  const {renderer,loader}=browser(t,{compact:true,ignoreFlip:true});
  loader.stageShops=true;
  const print=await loader.loadAsync('/cafe/signs-small.webp');
  const source=print.image;
  await loader.warm(renderer,Promise.resolve());
  assert.equal(loader.storefrontReady,false);
  assert.equal(print.image,source);
  assert.equal(renderer.properties.size,0);
});
test('An expired staged shop bitmap can decode again without fetching twice',async t=>{
  const {renderer,loader,trace,Bitmap}=browser(t,{compact:true});
  const timer=globalThis.setTimeout;
  let expire;
  t.mock.method(globalThis,'setTimeout',(fn,ms,...args)=>{
    if(ms!==18000)return timer(fn,ms,...args);
    expire=fn;
  });
  loader.stageShops=true;
  const sign=await loader.loadAsync('/cafe/awning.webp');
  const source=sign.image;
  await loader.warm(renderer,Promise.resolve());
  assert.ok(sign.image instanceof Bitmap);
  expire();
  assert.equal(sign.image,source);
  assert.equal(renderer.properties.size,0);
  await ahead(renderer,sign);
  assert.ok(sign.image instanceof Bitmap);
  renderer.initTexture(sign);
  assert.equal(sign.image,source);
  assert.equal(trace.filter(v=>v[0]==='read').length,1);
  assert.equal(trace.filter(v=>v[0]==='close').length,2);
});
