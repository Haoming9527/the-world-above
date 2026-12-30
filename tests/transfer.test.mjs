// Real sockets exercise both rejected fetch() calls and broken body streams.
// No request leaves loopback and the host fetch implementation stays intact.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {setTimeout as delay} from 'node:timers/promises';
import {gzipSync} from 'node:zlib';
import {LoadingManager} from 'three';
import {assetBlob,assetBytes,assetJSON,localAsset} from '../src/base/transfer.js';
import {assetGzip} from '../src/base/unpack.js';
import {loadBinary,queueBinary} from '../src/base/binary.js';
import {assets} from '../src/base/assets.js';

async function fixture(t,send){
  const hits={};
  const server=createServer((req,res)=>{
    const path=req.url;
    hits[path]=(hits[path]||0)+1;
    res.setHeader('Connection','close');
    send(res,path,hits[path]);
  });
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  const base='http://127.0.0.1:'+server.address().port;
  const saved=Object.getOwnPropertyDescriptor(globalThis,'location');
  globalThis.location=new URL(base+'/');
  t.after(()=>{
    if(saved)Object.defineProperty(globalThis,'location',saved);
    else delete globalThis.location;
    server.closeAllConnections();
    server.close();
  });
  return {base,hits};
}

test('A reset before headers or part way through a response restarts just that asset',async t=>{
  const text='The World Above',data=Buffer.from(text),compressed=gzipSync(data);
  const {base,hits}=await fixture(t,(res,path,n)=>{
    if(path==='/route'&&n===1)return res.destroy();
    const bytes=path==='/field'?compressed:path==='/route'?JSON.stringify({text}):data;
    if(n===1){
      res.writeHead(200,{'Content-Length':bytes.length});
      res.write(bytes.subarray(0,8));
      setTimeout(()=>res.destroy(),20);
    }else res.end(bytes);
  });
  const [route,blob,field,buffer]=await Promise.all([
    assetJSON(base+'/route'),assetBlob(base+'/image'),
    assetGzip(base+'/field'),assetBytes(base+'/rooms')
  ]);
  assert.deepEqual(route,{text});
  assert.equal(await blob.text(),text);
  assert.deepEqual(Buffer.from(field),data);
  assert.deepEqual(Buffer.from(buffer),data);
  assert.deepEqual(hits,{'/route':2,'/image':2,'/field':2,'/rooms':2});
});

test('Each transient HTTP error has at most two retries, even across changing status codes',async t=>{
  const {base,hits}=await fixture(t,(res,path,n)=>{
    if(path==='/ok'&&n===3)return res.end('{"ready":true}');
    res.writeHead(path==='/ok'?[408,502][n-1]:n===2?504:503);
    res.end();
  });
  const [route]=await Promise.all([
    assetJSON(base+'/ok'),
    assert.rejects(assetBytes(base+'/down'),{status:503})
  ]);
  assert.equal(route.ready,true);
  assert.deepEqual(hits,{'/ok':3,'/down':3});
});

test('An HTTP refusal, invalid body, redirect or server back-off instruction is final',async t=>{
  const {base,hits}=await fixture(t,(res,path)=>{
    if(path==='/redirect')res.writeHead(302,{Location:'/destination'});
    if(path==='/destination')res.writeHead(503);
    if(path==='/later')res.writeHead(503,{'Retry-After':'60'});
    if(path==='/fallback')res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});
    if(/^\/\d+$/.test(path))res.writeHead(Number(path.slice(1)));
    res.end('bad bytes');
  });
  for(const status of [400,401,403,404,410,429,500,501]){
    await assert.rejects(assetBytes(base+'/'+status),{status});
  }
  await assert.rejects(assetBlob(base+'/later'),{status:503});
  await assert.rejects(assetBytes(base+'/redirect'),{status:503});
  await assert.rejects(assetBytes(base+'/fallback'),{status:200});
  await assert.rejects(assetJSON(base+'/route'),SyntaxError);
  await assert.rejects(assetGzip(base+'/field'));
  const native=globalThis.DecompressionStream;
  try{
    globalThis.DecompressionStream=undefined;
    await assert.rejects(assetGzip(base+'/fallback-field'));
  }finally{globalThis.DecompressionStream=native}
  assert.ok(Object.values(hits).every(n=>n===1),JSON.stringify(hits));
});

test('An external origin or unsupported URL is never retried',async t=>{
  const {base,hits}=await fixture(t,res=>res.destroy());
  assert(localAsset('/survey.bin'));
  assert(localAsset('./windows/rooms.bin'));
  assert(localAsset(base+'/survey.bin'));
  for(const url of ['data:,local','blob:'+base+'/x','file:///x','//example.invalid/x',
    'https://example.invalid/x','http://bad:password@'+new URL(base).host+'/x','https://[']){
    assert.equal(localAsset(url),false,url);
  }
  globalThis.location=new URL('http://127.0.0.1:1/');
  await assert.rejects(assetBytes(base+'/remote'),TypeError);
  assert.equal(hits['/remote'],1);
});

test('Abort before, during or between attempts preserves the reason and cancels pending work',async t=>{
  const entered=Promise.withResolvers(),paused=Promise.withResolvers();
  const {base,hits}=await fixture(t,(res,path)=>{
    if(path==='/pause'){res.writeHead(503);res.end();paused.resolve()}
    else entered.resolve();
  });
  const stop=new TypeError('User left');
  await assert.rejects(assetBytes(base+'/before',{signal:AbortSignal.abort(stop)}),e=>e===stop);
  const active=new AbortController(),pausing=new AbortController();
  const a=assetBytes(base+'/active',{signal:active.signal});
  await entered.promise;
  active.abort(stop);
  await assert.rejects(a,e=>e===stop);
  const b=assetBytes(base+'/pause',{signal:pausing.signal});
  await paused.promise;
  await delay(50);
  pausing.abort(stop);
  await assert.rejects(b,e=>e===stop);
  await delay(225);
  assert.deepEqual(hits,{'/active':1,'/pause':1});
});

test('One manager entry spans the retry and the consumer, and resolves only after both',async t=>{
  const {base,hits}=await fixture(t,(res,path,n)=>{
    if(n===1){res.writeHead(503);res.end()}
    else res.end('bytes');
  });
  const progress=[],depot=assets((i,n)=>progress.push([i,n]));
  depot.manager.setURLModifier(path=>base+path);
  const gate=Promise.withResolvers(),started=Promise.withResolvers();
  const request=loadBinary(depot.manager,'/rooms',async data=>{
    started.resolve();
    await gate.promise;
    return data.byteLength;
  });
  let finished=false;
  const ready=depot.ready().then(()=>{finished=true});
  await started.promise;
  assert.equal(finished,false);
  assert.deepEqual(progress,[]);
  gate.resolve();
  assert.equal(await request,5);
  await ready;
  assert.deepEqual(hits,{'/rooms':2});
  assert.deepEqual(progress,[[1,1]]);
  assert.deepEqual(depot.failures,[]);
});

test('Manager cancellation and consumer errors end their item once without replaying the parser',async t=>{
  const started=Promise.withResolvers();
  const {base,hits}=await fixture(t,(res,path)=>{
    if(path==='/paused'){started.resolve();res.writeHead(503)}
    res.end('incomplete');
  });
  const completed=[],errors=[];
  const manager=new LoadingManager(undefined,(url,i,n)=>completed.push([i,n]),url=>errors.push(url));
  const pending=loadBinary(manager,base+'/paused');
  await started.promise;
  await delay(40);
  manager.abort();
  await assert.rejects(pending,{name:'AbortError'});
  const parse=()=>{throw new TypeError('Bad model')};
  await assert.rejects(loadBinary(manager,base+'/bad',parse),/Bad model/);
  const queued=Promise.withResolvers();
  manager.onLoad=queued.resolve;
  queueBinary(manager,base+'/queued',parse);
  await queued.promise;
  assert.deepEqual(errors,['/paused','/bad','/queued'].map(path=>base+path));
  assert.deepEqual(completed,[[1,1],[2,2],[3,3]]);
  assert.deepEqual(hits,{'/paused':1,'/bad':1,'/queued':1});
});
