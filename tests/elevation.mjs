// Compare the browser's own PNG decoder against both runtime unpack paths.
// Response bodies are held in memory to isolate decode time from transport.
import {createServer} from 'vite';
import {launch} from './browser.mjs';
import {resolve} from 'node:path';
import {writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const root=resolve('.');
const server=await createServer({root,configFile:false,server:{host:'127.0.0.1',port:0,hmr:false,watch:null}});
await server.listen(0);
const {page,browser,errors}=await launch({url:null});
try{
  await page.route('**/__fixture',route=>route.fulfill({body:'<!doctype html><link rel="icon" href="data:,">',contentType:'text/html'}));
  await page.goto('http://127.0.0.1:'+server.httpServer.address().port+'/__fixture');
  const result=await page.evaluate(async()=>{
    const {elevation,raster}=await import('/src/land/survey.js');
    const total=[0,0];const sources={};
    for(const name of ['ground','quay'])for(const ext of ['png','bin']){
      const url='/geography/'+name+'.'+ext;
      const res=await fetch(url);if(!res.ok)throw Error(url);
      const data=await res.arrayBuffer();
      total[ext==='bin'?1:0]+=data.byteLength;
      sources[url]={data,type:res.headers.get('content-type')};
    }
    const restore=window.fetch;
    window.fetch=async(url,...args)=>{
      if(!sources[url])return restore(url,...args);
      const {data,type}=sources[url];return new Response(data,{headers:{'content-type':type}});
    };
    const {DataUtils}=await import('/tests/engine.js');
    const half=new Uint16Array(65536);
    for(let i=0;i<65536;i++)half[i]=DataUtils.toHalfFloat((i-128)*.1);
    const legacy=async(name)=>{
      const {w,data}=await raster('/geography/'+name+'.png');
      const values=new Float32Array(w*w),packed=new Uint16Array(w*w);
      for(let i=0,j=0;i<values.length;i++,j+=4){
        const k=data[j]*256+data[j+1];values[i]=(k-128)*.1;packed[i]=half[k];
      }
      return {values,half:packed,w};
    };
    const source=async f=>Promise.all(['ground','quay'].map(n=>f(n)));
    const reference=await source(legacy);
    let samples=0;
    const check=async()=>{
      const loaded=await source(elevation);
      for(const [index,record] of loaded.entries()){
        const old=reference[index];
        if(record.w!==old.w)throw Error('Wrong size');
        for(let i=0;i<old.values.length;i++){
          if(record.values[i]!==old.values[i]||record.half[i]!==old.half[i])throw Error('Mismatch '+index+' / '+i);
          samples++;
        }
      }
    };
    await check();
    const timings=[[],[]];
    for(const key of [1,0,0,1,0,1,1,0,0,1,1,0,0,1]){
      const t=performance.now();await source(key?elevation:legacy);timings[key].push(performance.now()-t);
    }
    window.DecompressionStream=undefined;await check();
    return {timings,total,samples,median:timings.map(row=>[...row].sort((a,b)=>a-b)[3])};
  });
  assert.deepEqual(errors,[]);
  assert.equal(result.samples,2*(2049**2+1537**2));
  console.log(result);
  if(process.argv[2])await writeFile(resolve(process.argv[2]),JSON.stringify(result,null,2));
} finally {await browser.close();await server.close()}
