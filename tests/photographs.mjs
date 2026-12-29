// Re-create four photographs directly from a production build.
// The first two follow the keyboard walk. The second pair start on the
// waterfront. Both use the same optics, exposure and live simulation.
import {preview} from 'vite';
import {mkdir,readFile,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {tmpdir} from 'node:os';
import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {launch} from './browser.mjs';

const output=resolve(process.argv[2]||'../Photographs');
const credit='Terrain adapted from SWISSIMAGE, swissALTI3D and swissTLM3D ©swisstopo';
const width=3840,height=2160,q=3,hz=60;
const entries=[];
const sites=[
  {
    "id": "03-Second-Bloom",
    "foot": [
      -10.73,
      0.119,
      -12.93
    ],
    "yaw": -0.547,
    "pitch": 0.069,
    "hour": 16.55,
    "elapsed": 94.87
  },
  {
    "id": "04-Blue-Hour",
    "foot": [
      12.73,
      -1.5,
      -139.24
    ],
    "yaw": 1.198,
    "pitch": 0.063,
    "hour": 18.791,
    "elapsed": 120.863
  }
];
const temp=await mkdtemp(join(tmpdir(),'quay-'));
let server,WORLD_URL=process.env.WORLD_URL;
async function save(name,bytes,pose){
  assert.equal(bytes.subarray(1,4).toString(),'PNG');
  assert.deepEqual([bytes.readUInt32BE(16),bytes.readUInt32BE(20)],[width,height]);
  const file=name+'.png';
  await writeFile(join(output,file),bytes);
  const sha256=createHash('sha256').update(bytes).digest('hex');
  console.log(file,width,height,sha256);
  entries.push({file,sha256,bytes:bytes.length,...pose});
}
try{
  await mkdir(output,{recursive:true});
  if(!WORLD_URL){
    const outDir=resolve(process.env.DIST||'dist');
    server=await preview({configFile:false,build:{outDir},preview:{host:'127.0.0.1',port:0,open:false}});
    WORLD_URL='http://127.0.0.1:'+server.httpServer.address().port+'/';
  }
  const env={...process.env,OUT:temp,WORLD_URL,WIDTH:String(width),HEIGHT:String(height),Q:String(q),HZ:String(hz)};
  await new Promise((done,fail)=>{
    const child=spawn(process.execPath,['tests/wake.mjs'],{env,stdio:'inherit'});
    child.once('error',fail);
    child.once('exit',code=>code===0?done():fail(Error('Walk exited with '+code)));
  });
  const root=join(temp,'desktop');
  const sequence=JSON.parse(await readFile(join(root,'walk.json')));
  assert.deepEqual(sequence.size,[width,height]);
  assert.deepEqual(sequence.errors,[]);
  for(const [id,name,frame] of [['bed','01-Morning-in-17D',24],['loggia','02-The-World-Above',307]]){
    await save(name,await readFile(join(root,id+'.png')),{frame,...sequence.samples[frame-1]});
  }
  const {page,browser,errors}=await launch({width,height,url:WORLD_URL+'?freeze&q='+q});
  try{
    for(const site of sites){
      const {data,pose,gl}=await page.evaluate(({foot,yaw,pitch,hour,elapsed})=>{
        const {user,camera,display,settings,time,view,renderer,draw,step}=window.app;
        settings.freeze=false;settings.adaptive=false;settings.reduce=false;
        display.resize();
        time.meter=true;time.snap=true;time.choose(hour,0);time.rate=0;
        time.elapsed=elapsed-.4;
        user.pose(foot,yaw,pitch);
        draw(0);
        time.snap=false;
        for(let j=0;j<24;j++)step(1/60);
        const meter=new Uint8Array(4);
        renderer.readRenderTargetPixels(view.transport.meter,0,0,1,1,meter);
        const pose={eye:camera.position.toArray(),p:user.p.toArray(),yaw:user.yaw,pitch:user.pitch,
          fov:camera.fov,hour:time.hour,elapsed:time.elapsed,ev:(meter[0]+meter[1]/255)*8/255-3};
        return {data:renderer.domElement.toDataURL('image/png').split(',')[1],pose,gl:renderer.getContext().getError()};
      },site);
      assert.equal(gl,0);assert.deepEqual(errors,[]);
      assert.ok(Math.abs(pose.hour-site.hour)<1e-4&&Math.abs(pose.elapsed-site.elapsed)<1e-4);
      assert.ok(Math.hypot(...pose.p.map((v,i)=>v-site.foot[i]))<.18);
      await save(site.id,Buffer.from(data,'base64'),pose);
    }
  }finally{await browser.close()}
  assert.equal(entries.length,4);
  await writeFile(join(output,'cameras.json'),JSON.stringify({credit,width,height,q,hz,entries},null,2)+'\n');
  await writeFile(join(output,'CREDITS.txt'),credit+'\n\nSee docs/credits.md and public/credits.html in the accompanying editable source.\n');
}finally{
  await server?.close();
  await rm(temp,{recursive:true,force:true});
}

