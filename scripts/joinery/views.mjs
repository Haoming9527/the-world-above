// Native wake frame and fixed inspections from free floor positions.
import {launch,capture} from '../../tests/browser.mjs';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const touch=process.argv.includes('--touch');
const base=process.env.WORLD_URL||'http://127.0.0.1:5178/';
const out=resolve(process.argv[2]||'../work/joinery');
const width=touch?390:1920,height=touch?844:1080,q=touch?0:2;
const baseline=process.env.CONTROL?JSON.parse(await readFile(resolve(process.env.CONTROL,'checks.json'))):null;
await mkdir(out,{recursive:true});
const {page,browser,errors}=await launch({url:new URL('?freeze&q='+q,base).href,width,height,touch,dpr:touch?2:1});
function look(eye,to,hour=6.3001111111,fov=touch?79:57.79118661){
  const [x,y,z]=to.map((p,i)=>p-eye[i]);
  return {pose:[[eye[0],54,eye[2]],Math.atan2(-x,-z),Math.atan2(y,Math.hypot(x,z)),eye[1]],
    fov,time:{hour,elapsed:2.025}};
}
function chair([x,y,z]){
  const c=Math.cos(-.75),s=Math.sin(-.75);
  return [2.336+c*x+s*z,.0095+y,-2.2-s*x+c*z];
}
const poses={
  fromBed:look([-1.663,1.605,1.544],[1.628,.701,-1.467]),
  approach:look([.07,1.617,-2.575],[2.18,.627,-2.163]),
  chair:look(chair([.042,1.62,.707]),chair([.109,.636,-.103])),
  back:look([1.721,1.043,-1.777],[2.571,.728,-2.394]),
  seat:look([2.926,1.450,-1.405],[3.882,.549,-1.792]),
  tea:look([.83,1.107,-.485],[1.263,.444,-1.069]),
  heel:look([1.721,.502,-1.777],chair([-.264,.079,.291]),7.03,touch?56:38),
  palm:look([1.721,1.043,-1.777],chair([.314,.572,.251]),7.03,touch?38:26),
  foot:look([.392,.442,-1.577],[1.02,.083,-1.392],7.03,touch?56:38),
  lip:look([.392,.735,-1.577],[1.26,.417,-1.011],7.03,48),
  mend:look(chair([.864,.794,-.024]),chair([.394,.528,.100]),6.3,touch?29.82:21),
  warm:look(chair([.772,1.598,.172]),chair([.151,.589,-.174]),9.44),
  night:look(chair([.4892,1.598,.6513]),chair([.151,.589,-.174]),22.8),
};
try{
 const report={};
 report.bed=await page.evaluate(h=>{
   const a=app,{renderer:r}=a;
   a.settings.freeze=false;a.settings.adaptive=false;a.settings.reduce=false;
   a.display.resize();a.time.meter=true;a.time.snap=true;a.user.reset();a.draw(0);
   a.time.snap=false;a.time.rate=1;
   for(let i=0;i<Math.round(.4/h);i++)a.step(h);
   a.time.freeze=true;
   const field=new Uint8Array(4);
   r.readRenderTargetPixels(a.view.transport.meter,0,0,1,1,field);
   return {hash:a.indirect.hash,stale:!!a.indirect.stale,eye:a.camera.position.toArray(),hour:a.time.hour,
    size:[r.domElement.width,r.domElement.height],fov:a.camera.fov,ev:(field[0]+field[1]/255)*8/255-3,
    data:r.domElement.toDataURL().slice(22)};
 },1/(touch?30:60));
 await writeFile(resolve(out,'bed.png'),Buffer.from(report.bed.data,'base64'));
 delete report.bed.data;
 assert(!report.bed.stale);
 assert.deepEqual(report.bed.size,touch?[499,1080]:[1920,1080]);
 console.log(report.bed);
 if(process.env.READ) {
   const {install}=await import('./lobes.mjs');
   report.targets=await page.evaluate(install);
   report.bed.fields=await page.evaluate(()=>measure());
   console.log(report.targets);
 }
 for(const [id,view] of Object.entries(poses)){
   if(process.env.VIEWS&&!process.env.VIEWS.split(',').includes(id))continue;
   const entry=report[id]=await page.evaluate(([v,gain])=>{
     const {user,camera,renderer:r,time,view,draw}=app;
     user.pose(...v.pose);camera.fov=v.fov;camera.updateProjectionMatrix();
     user.align(0,true);Object.assign(time,v.time);time.meter=time.snap=true;
     draw(0);draw(0);
     const field=new Uint8Array(4);
     r.readRenderTargetPixels(view.transport.meter,0,0,1,1,field);
     time.meter=false;view.u.uGain.value=gain||2**((field[0]+field[1]/255)*8/255-3);
     const p=user.p.clone();user.barriers.resolve(p);
     return {eye:camera.position.toArray(),blocked:p.distanceTo(user.p),hour:time.hour};
   },[view,baseline?.[id]?.capture?.exposure]);
   console.log(id,entry.eye,entry.blocked);
   assert(entry.blocked<1.e-4,id+' camera intersects furniture');
   entry.capture=await capture(page,resolve(out,id+'.png'));
   if(process.env.READ)entry.fields=await page.evaluate(()=>measure());
   assert.equal(await page.evaluate(()=>app.renderer.getContext().getError()),0);
 }
 assert.deepEqual(errors.slice(0,4),[]);
 await writeFile(resolve(out,'checks.json'),JSON.stringify(report,null,2));
}finally{await browser.close()}
