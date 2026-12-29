// Take the same two full walks against a built site or an existing URL.
// Simulated time is driven at a fixed cadence. The actual event listeners,
// application step, colour pipeline, default lenses and device scales run.
import {preview} from 'vite';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
const OUT=resolve(process.argv[2]||'../private/checks/doorway');
const route=[['desktop','bed',24],['touch','track',128],['desktop','loggia',307]];
const pages=[{id:'desktop',tier:2,width:1920,height:1080,hz:60},{id:'touch',tier:0,width:390,height:844,hz:30}];
let server,WORLD_URL=process.env.WORLD_URL;
try{
  await mkdir(OUT,{recursive:true});
  if(!WORLD_URL){
    const outDir=resolve(process.env.DIST||'dist');
    server=await preview({configFile:false,build:{outDir},preview:{host:'127.0.0.1',port:0,open:false}});
    WORLD_URL='http://127.0.0.1:'+server.httpServer.address().port+'/';
  }
  for(const {id,tier,width,height,hz} of pages){
    const env={...process.env,OUT,WORLD_URL,WIDTH:String(width),HEIGHT:String(height),Q:String(tier),HZ:String(hz)};
    await new Promise((resolve,reject)=>{
      const child=spawn(process.execPath,['tests/wake.mjs',...id==='touch'?['--touch']:[]],{env,stdio:'inherit'});
      child.once('error',reject);
      child.once('exit',status=>status===0?resolve():reject(Error('walk exit '+status)));
    });
  }
  const log=[];
  for(const [device,label,frame] of route){
    const result=JSON.parse(await readFile(OUT+'/'+device+'/walk.json'));
    const {width,height,q,dpr,touch,size,hash,cadence,gl,errors}=result;
    assert.deepEqual(errors,[]);assert.equal(gl,0);assert.ok(hash);
    assert.deepEqual(size,touch?[499,1080]:[1920,1080]);
    const sample=result.samples[frame-1];
    assert.ok(sample?.fov>0&&sample.hour>6.29&&sample.hour<6.31);
    log.push({device,label,frame,width,height,q,dpr,touch,size,hash,cadence,...sample});
  }
  await writeFile(OUT+'/cameras.json',JSON.stringify(log,null,2));
}finally{await server?.close()}
