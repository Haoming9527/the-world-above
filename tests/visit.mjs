// Re-run the keyboard and touch journeys against one immutable dist or URL.
// Each child gets a new browser and an empty preference store. One failure
// must not prevent the other routes from returning their own evidence.
import {spawn} from 'node:child_process';
import {mkdir,open,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {preview} from 'vite';

const routes=['interface','objects','gallery','markets','garden','reply','rail','ferry','wayfinder','bank','compat','rgba8','argon','portable','stops','recovery','exposure','gl'];
const out=resolve(process.argv[2]||'../scratch/visits');
const want=process.argv.length>3?process.argv.slice(3):routes;
const device=(process.env.DEVICES||'desktop,touch').split(',');
const results=[];
let server,url=process.env.WORLD_URL;
for(const id of want)if(!routes.includes(id))throw Error('Unknown journey '+id);
for(const key of device)if(!['desktop','touch'].includes(key))throw Error('Unknown device '+key);
function args(id,key,folder){
  const touch=key==='touch';
  if(id==='compat'||id==='rgba8')return [...touch?[]:['--desktop'],...id==='rgba8'?['--rgba8']:[]];
  if(id==='argon')return touch?[]:null;
  if(id==='wayfinder')return [folder,...touch?['--touch']:[]];
  if(id==='portable')return touch?['off',folder]:null;
  if(id==='recovery')return touch?[]:null;
  if(id==='stops'||id==='exposure')return touch?null:[folder+'/'+id+'.json'];
  if(id==='gl')return touch?null:[];
  return touch?['--touch']:[];
}
async function run(id,key){
  const folder=out+'/'+id,opts=args(id,key,folder+'/'+key);
  if(!opts)return;
  await mkdir(folder+'/'+key,{recursive:true});
  const file=await open(folder+'/'+key+'.log','w');
  const start=performance.now();
  console.log('Starting',id,key);
  try{
    const env={...process.env,OUT:folder,WORLD_URL:url};
    delete env.DIST;
    const code=await new Promise((resolve,reject)=>{
      const script=id==='rgba8'?'compat':id;
      const child=spawn(process.execPath,['tests/'+script+'.mjs',...opts],{env,stdio:['ignore',file.fd,file.fd]});
      child.once('error',reject);
      child.once('exit',(n,sig)=>resolve(sig||n));
    });
    const result={journey:id,device:key,code,seconds:+((performance.now()-start)*.001).toFixed(1)};
    results.push(result);console.log(result);
    await writeFile(out+'/results.json',JSON.stringify(results,null,2)+'\n');
    if(code!==0)process.exitCode=1;
  }finally{await file.close()}
}
try{
  if(!url){
    server=await preview({configFile:false,build:{outDir:resolve(process.env.DIST||'dist')},
      preview:{host:'127.0.0.1',port:0,open:false}});
    url='http://127.0.0.1:'+server.httpServer.address().port+'/';
  }
  url=new URL('./',url).href;
  for(const id of want)for(const key of device)await run(id,key);
}finally{await server?.close()}
