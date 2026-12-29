// Build the isolated optical stage in a fresh local folder outside the game.
// Exercise Vite's production shaders and compressed light data without
// modifying the site's build directory or relying on a development server.
import {build,preview} from 'vite';
import {spawn} from 'node:child_process';
import {cp,mkdir,mkdtemp,readFile,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';

const target=resolve(process.argv[2]||'../work/rail-check');
const rounds=Number(process.env.BENCHMARK_RUNS||1);
if(!Number.isSafeInteger(rounds)||rounds<1)throw Error('Expected a positive number of timing runs');
await mkdir(target,{recursive:true});
const outDir=await mkdtemp(join(target,'bundle-'));
const config={publicDir:false,build:{outDir,emptyOutDir:false,rollupOptions:{input:resolve('scripts/transit/proof.html')}}};
await build(config);
for(const path of ['transit','residents','network','clouds','geography/land.webp'])
  await cp(join('public',path),join(outDir,path),{recursive:true});

const stage=await preview({...config,preview:{host:'127.0.0.1',port:0,open:false}});
const base='http://127.0.0.1:'+stage.httpServer.address().port;

function check(file,dest,extra={}){
  return new Promise((resolve,reject)=>{
    const child=spawn(process.execPath,[join('scripts/transit',file+'.mjs'),join(target,dest)],{
      env:{...process.env,BASE_URL:base,EMPTY:'',...extra},stdio:'inherit'
    });
    child.on('error',reject);
    child.on('exit',code=>code===0?resolve():reject(new Error(file+' failed, code '+code)));
  });
}
try{
  await check('verify','plates');
  const records={occupied:[],empty:[]};
  for(let i=0;i<rounds;i++){
    const order=i%2?['empty','occupied']:['occupied','empty'];
    for(const kind of order){
      const path=kind+(i?'-'+(i+1):'')+'.json';
      await check('profile',path,{EMPTY:kind==='empty'?'1':''});
      records[kind].push(JSON.parse(await readFile(join(target,path),'utf8')));
    }
  }
  function summary(values){
    const a=values.filter(Number.isFinite).sort((x,y)=>x-y);
    if(a.length!==rounds)return null;
    return {low:a[0],median:(a[Math.floor(a.length/2)]+a[Math.floor((a.length-1)/2)])/2,high:a.at(-1)};
  }
  const table=[];
  for(const [kind,runs] of Object.entries(records)){
    for(const [i,device] of runs[0].entries()){
      for(const [view,row] of Object.entries(device.measured)){
        const measurements=runs.map(run=>run[i].measured[view]);
        table.push({kind,device:device.name,view,triangles:row.triangles,
          setup:summary(measurements.map(m=>m.updateMs.p50)),
          p50:summary(measurements.map(m=>m.sceneGpuMs?.p50)),
          p95:summary(measurements.map(m=>m.sceneGpuMs?.p95))});
      }
    }
  }
  await writeFile(join(target,'timing.json'),JSON.stringify({rounds,table},null,2));
}finally{
  await stage.close();
}
