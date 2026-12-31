import {touchComputer} from './touch-computer.mjs';
// Serve the actual distribution over one local HTTP/2 connection. Start
// a separate Chromium process per cold navigation. The one-use certificate
// is only for the loopback server in this test.
import {mkdtemp,readFile,writeFile,mkdir,rm,readdir} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {resolve,join,extname,dirname} from 'node:path';
import {tmpdir} from 'node:os';
import {createSecureServer} from 'node:http2';
import {once} from 'node:events';
import {brotliCompressSync,constants} from 'node:zlib';
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';

const file=resolve(process.argv[2]||'../scratch/startup.json');
const out=resolve(process.env.DIST||'dist');
const touch=process.env.TOUCH==='1',lite=process.env.LITE==='1';
const rate=Number(process.env.MBPS??100),rtt=Number(process.env.RTT??72);
const types={'.js':'text/javascript','.html':'text/html','.json':'application/json','.css':'text/css',
  '.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg',
  '.woff2':'font/woff2','.wasm':'application/wasm','.mp3':'audio/mpeg'};
async function host(){
  const scratch=await mkdtemp(join(tmpdir(),'quay-test-'));
  let server;
  try{
    execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-days','1',
      '-subj','/CN=localhost','-addext','subjectAltName=IP:127.0.0.1',
      '-keyout','key.pem','-out','cert.pem'],{cwd:scratch,stdio:'ignore'});
    // A throttled browser can leave more than 10 MiB of outstanding bodies.
    // Keep the server-side queue roomier than the full static distribution.
    server=createSecureServer({maxSessionMemory:256,settings:{maxConcurrentStreams:96},key:await readFile(join(scratch,'key.pem')),cert:await readFile(join(scratch,'cert.pem'))});
  }finally{await rm(scratch,{recursive:true,force:true})}
  const body=new Map(),requests=[],ref=performance.now();
  for(const e of await readdir(out,{recursive:true,withFileTypes:true})){
    if(!e.isFile())continue;
    const name=join(e.parentPath,e.name),path=name.slice(out.length);
    const extension=extname(path);
    const mime=types[extension]||'application/octet-stream';
    let bytes=await readFile(name);
    const headers={':status':200,'content-type':mime,'cache-control':'public,max-age=3600'};
    if(['.js','.html','.css','.svg','.json'].includes(extension)){
      bytes=brotliCompressSync(bytes,{params:{[constants.BROTLI_PARAM_QUALITY]:5}});
      headers['content-encoding']='br';
    }
    headers['content-length']=bytes.length;
    body.set(path,{headers,bytes});
  }
  server.on('sessionError',e=>console.error('HTTP2',e.code));
  server.on('stream',(stream,headers)=>{
    stream.on('error',()=>{});
    const key=new URL(headers[':path'],'https://127.0.0.1').pathname;
    const data=body.get(key==='/'?'/index.html':key);
    if(!data){stream.respond({':status':404});stream.end();return}
    requests.push({key,time:performance.now()-ref,size:data.bytes.length,mode:headers['sec-fetch-mode'],dest:headers['sec-fetch-dest']});
    stream.respond(data.headers);stream.end(data.bytes);
  });
  server.listen(0,'127.0.0.1');await once(server,'listening');
  return {server,url:'https://127.0.0.1:'+server.address().port+'/',requests};
}
const {server,url,requests}=await host();
let browser;
try{
  browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome',headless:true,
    args:['--enable-gpu','--ignore-gpu-blocklist','--use-angle=gl','--disable-background-timer-throttling',
      '--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows','--disable-dev-shm-usage']});
  const page=await browser.newPage({
    userAgent:touch?touchComputer:undefined,
    viewport:touch?{width:390,height:844}:{width:1920,height:1080},
    deviceScaleFactor:touch?2:1,hasTouch:touch,ignoreHTTPSErrors:true});
  const cdp=await page.context().newCDPSession(page);
  const log=[],errors=[];
  page.on('console',m=>{
    if(m.type()==='error')errors.push(m.text());
    if(['warning','info'].includes(m.type()))log.push(m.text());
  });
  page.on('pageerror',error=>errors.push(error.message));
  page.on('requestfailed',req=>errors.push(req.url()+' '+req.failure()?.errorText));
  page.on('response',r=>{if(!r.ok())errors.push(r.status()+' '+r.url())});
  await cdp.send('Network.enable');
  if(rtt||rate)await cdp.send('Network.emulateNetworkConditions',{
    offline:false,latency:rtt,downloadThroughput:rate?rate*125000:-1,uploadThroughput:-1
  });
  await page.addInitScript(()=>{
    performance.setResourceTimingBufferSize(1600);
    window.startLog=[];
    const info=console.info;
    console.info=(...args)=>{window.startLog.push([performance.now(),...args]);info(...args)};
    const timer=new MutationObserver(()=>{
      const p=document.querySelector('#prelude'),bar=document.querySelector('#curtain progress');
      if(!p||!bar)return;
      const series=window.readyLog??=[];
      const value=bar.value;
      if(!series.length||series.at(-1)[1]!==p.textContent||series.at(-1)[2]+.01<value)
        series.push([performance.now(),p.textContent,value]);
    });
    document.addEventListener('DOMContentLoaded',()=>{
      const curtain=document.getElementById('curtain');
      if(curtain)timer.observe(curtain,{attributes:true,childList:true,subtree:true});
    });
  });
  const deadline=240000;
  await page.goto(lite?url+'?ride=lite':url,{waitUntil:'domcontentloaded',timeout:deadline});
  await page.waitForFunction(()=>window.app||document.getElementById('curtain')?.innerText?.includes('Unable'),null,{timeout:deadline});
  if(!await page.evaluate(()=>!!window.app)){
    const state=await page.locator('#curtain').innerText();
    console.error(state,errors.slice(-12),log.slice(-4),requests.length,requests.slice(-4));
    throw Error('World failed to start');
  }
  const result=await page.evaluate(async()=>{
    if(!window.app)throw Error('Unable to open world');
    const ready=performance.now();
    const ts=[];
    for(let j=0;j<18;j++)ts.push(await new Promise(resolve=>requestAnimationFrame(resolve)));
    const gl=app.renderer.getContext();
    const captures=performance.getEntriesByType('navigation').concat(performance.getEntriesByType('resource'));
    const entries=captures.filter(x=>x.name.startsWith(location.origin+'/')).map(e=>({
      url:new URL(e.name).pathname,kind:e.initiatorType,proto:e.nextHopProtocol,start:e.startTime,
      end:e.responseEnd,transfer:e.transferSize,encoded:e.encodedBodySize,decoded:e.decodedBodySize}));
    return {ready,ts,entries,marks:startLog,progress:window.readyLog,settings:app.settings,tier:app.settings.tier,
      surface:[gl.drawingBufferWidth,gl.drawingBufferHeight],gl:gl.getError(),lost:gl.isContextLost()};
  });
  const {entries,ready,marks}=result;
  const entry=marks.find(m=>m[1]==='first frame submitted')?.[0]||ready;
  const initial=entries.filter(r=>r.start<=entry&&r.encoded>0);
  const duplicates=Array.from(new Set(initial.filter((v,i,a)=>a.findIndex(e=>e.url===v.url)<i).map(v=>v.url)));
  if(lite)assert.equal(result.tier,0);
  const summary={touch,lite,rate,rtt,entries:initial.length,encoded:initial.reduce((a,r)=>a+r.encoded,0),
    ms:entry,last:Math.max(...initial.map(r=>r.end)),duplicates,marks};
  await mkdir(dirname(file),{recursive:true});
  await writeFile(file,JSON.stringify({summary,requests,result,log,errors},null,2));
  console.log(file,summary);
  assert.deepEqual(errors,[]);
  assert.equal(entries[0].proto,'h2');
  assert.equal(result.gl,0);
  assert.equal(result.lost,false);
  assert.ok(result.surface.every(n=>n>320));
}finally{await browser?.close();server.close()}
