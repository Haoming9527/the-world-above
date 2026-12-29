// Use the real controls to traverse the axis. The camera starts in an
// unobstructed part of the core so the whole trial fits in one short run.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {preview} from 'vite';
import {launch} from './browser.mjs';
import {R} from '../src/base/space.js';

const out=resolve(process.argv[2]||'../scratch/flight');
await mkdir(out,{recursive:true});
let server,url=process.env.WORLD_URL;
if(!url){
  server=await preview({configFile:false,build:{outDir:resolve(process.env.DIST||'dist')},
    preview:{host:'127.0.0.1',port:0,open:false}});
  url='http://127.0.0.1:'+server.httpServer.address().port+'/';
}
let session;
try{
  session=await launch({url:url+'?freeze&q=2',width:1280,height:720});
  const {page,errors}=session;
  await page.evaluate(radius=>{
    app.settings.reduce=false;
    app.user.pose([0,radius-160,-760],0,0);
    app.time.snap=true;app.time.meter=true;app.draw(0);
    app.time.snap=false;
  },R);
  await page.keyboard.press('f');
  await page.keyboard.down('Shift');await page.keyboard.down('Space');
  let peak=0,offset=0,last=-Infinity,speed=0;
  const samples=[];
  const hz=30;
  for(let j=0;j<9;j++){
    const frame=await page.evaluate(hz=>{
      const {user,camera,renderer}=app;
      if(!user.flight)throw Error('Free flight did not engage');
      const points=[];
      const old=camera.quaternion.clone();
      for(let i=0;i<hz;i++){
        app.step(1/hz);
        points.push({p:camera.position.toArray(),rate:old.angleTo(camera.quaternion)*hz,
          up:user.up.toArray(),speed:user.speed});
        old.copy(camera.quaternion);
      }
      return {points,err:renderer.getContext().getError(),png:renderer.domElement.toDataURL().split(',')[1]};
    },hz);
    assert.equal(frame.err,0);
    await writeFile(out+'/second-'+(j+1)+'.png',Buffer.from(frame.png,'base64'));
    for(const row of frame.points){
      const [x,y,z]=row.p;
      assert.ok(y>=last-.0001);last=y;
      offset=Math.max(offset,Math.hypot(x,z+760));
      speed=Math.max(speed,row.speed);
      peak=Math.max(peak,row.rate);
      samples.push(row);
    }
  }
  await page.keyboard.up('Space');await page.keyboard.up('Shift');
  await page.keyboard.press('r');
  const home=await page.evaluate(()=>{
    app.step(1/30);
    return {state:app.user.sitting,flight:app.user.flight,eye:app.camera.position.toArray()};
  });
  const stats={hz,peak,offset,speed,height:last-R,home};
  console.log(stats);
  await writeFile(out+'/result.json',JSON.stringify({stats,samples,errors},null,2)+'\n');
  assert.deepEqual(errors,[]);
  assert.ok(peak<=.49001&&speed<=300.0001&&offset<.01);
  assert.ok(last>R+1400&&samples.at(-1).up[1]<-.99);
  assert.ok(home.state&&!home.flight&&Math.abs(home.eye[1]-54.928)<.01);
}finally{await session?.browser.close();await server?.close()}
