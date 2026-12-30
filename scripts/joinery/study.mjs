// Compare independent surface effects at a fixed meter value and camera.
import {launch,capture} from '../../tests/browser.mjs';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const touch=process.argv.includes('--touch');
const base=process.env.WORLD_URL||'http://127.0.0.1:5178/';
const out=resolve(process.argv[2]||'../work/joinery');
const width=touch?390:1920,height=touch?844:1080,q=touch?0:2;
await mkdir(out,{recursive:true});
const {page,browser,errors}=await launch({url:new URL('?freeze&q='+q,base).href,width,height,touch,dpr:touch?2:1});
function look(eye,to,hour=6.3001111111,fov=touch?79:57.79118661){
  const [x,y,z]=to.map((p,i)=>p-eye[i]);
  return {pose:[[eye[0],54,eye[2]],Math.atan2(-x,-z),Math.atan2(y,Math.hypot(x,z)),eye[1]],
    fov,time:{hour,elapsed:2.025}};
}
const poses={
  wake:{start:true,time:{hour:6.3001111111,elapsed:2.025}},
  back:look([1.721,1.043,-1.777],[2.571,.728,-2.394]),
  seat:look([2.926,1.450,-1.405],[3.882,.549,-1.792]),
};
try{
 const report={};
 report.meta=await page.evaluate(()=>{
   const a=app,{renderer:r}=a;
   a.settings.freeze=false;a.settings.adaptive=false;a.settings.reduce=false;
   a.display.resize();a.time.meter=true;a.time.snap=true;a.user.reset();a.draw(0);
   // Precompile all four materials even in portrait, where the initial
   // field of view can miss the right-hand furniture.
   a.user.pose([-1.663,54,1.544],-.83,-.2,1.605);
   a.user.align(0,true);a.draw(0);
   a.user.pose([2.926,54,-1.405],-1.186,-.72,1.45);
   a.user.align(0,true);a.draw(0);
   a.user.reset();a.draw(0);
   const gl=r.getContext(),programs=[],entries=[];
   a.home.room.traverse(o=>{
     if(!o.isMesh)return;
     const m=o.material,props=r.properties.get(m);
     if(!props?.uniforms?.uCarded)return;
     const program=props.currentProgram;
     const samplerTypes=[gl.SAMPLER_2D,gl.SAMPLER_2D_ARRAY,gl.SAMPLER_3D,gl.SAMPLER_CUBE,gl.SAMPLER_2D_SHADOW,gl.SAMPLER_CUBE_SHADOW];
     const u=Array.from({length:gl.getProgramParameter(program.program,gl.ACTIVE_UNIFORMS)},(_,i)=>gl.getActiveUniform(program.program,i));
     const units=u.filter(x=>samplerTypes.includes(x.type));
     programs.push({name:o.name,attrs:Object.keys(program.getAttributes()).length,
       maps:units.reduce((n,q)=>n+q.size,0),names:units.map(x=>x.name)});
     entries.push([m,props.uniforms.sheenColor.value.clone()]);
   });
   window.setWool=(slope,sheen,thread=1)=>{
     for(const [m,c] of entries){
       const u=r.properties.get(m).uniforms;
       u.sheenColor.value.copy(c).multiplyScalar(sheen);
       u.uSlopeGain.value=slope;
       u.uThread.value=thread;
     }
   };
   return {programs,hash:a.indirect.hash,stale:!!a.indirect.stale};
 });
 console.log(report.meta);
 assert(!report.meta.stale);
 assert.equal(report.meta.programs.length,4);
 assert(report.meta.programs.every(p=>p.attrs<=16&&p.maps<=16&&
   p.names.includes('movingLight')&&p.names.includes('uCarded')));
 for(const [id,view] of Object.entries(poses)){
   const entry=report[id]={};
   entry.pose=await page.evaluate(v=>{
     const {user,camera,renderer:r,time,view,draw}=app;
     time.meter=time.snap=true;
     if(v.start)user.reset();else{
       user.pose(...v.pose);camera.fov=v.fov;camera.updateProjectionMatrix();
     }
     user.align(0,true);Object.assign(time,v.time);setWool(1,1);
     draw(0);draw(0);
     const field=new Uint8Array(4);
     r.readRenderTargetPixels(view.transport.meter,0,0,1,1,field);
     time.meter=false;view.u.uGain.value=2**((field[0]+field[1]/255)*8/255-3);
     // The street and reflections warm over several draws after a large
     // camera change. Finish these updates before comparing triangle counts.
     for(let i=0;i<10;i++)draw(0);
     const p=user.p.clone();user.barriers.resolve(p);
     return {eye:camera.position.toArray(),blocked:p.distanceTo(user.p),hour:time.hour};
   },view);
   assert(entry.pose.blocked<1.e-4,id+' camera intersects furniture');
   for(const [name,params] of Object.entries({none:[0,0,0],stock:[0,0,1],slope:[1,0,1],pile:[1,1,1],sheen:[0,1,1],plain:[1,1,0]})){
     await page.evaluate(values=>setWool(...values),params);
     entry[name]=await capture(page,resolve(out,id+'-'+name+'.png'));
   }
   assert.equal(entry.none.exposure,entry.pile.exposure);
   assert.equal(entry.none.tris,entry.pile.tris);
   assert.equal(await page.evaluate(()=>app.renderer.getContext().getError()),0);
   console.log(id,entry.pose.eye,entry.pose.blocked,entry.pile.exposure);
 }
 assert.deepEqual(errors.slice(0,4),[]);
 await writeFile(resolve(out,'checks.json'),JSON.stringify(report,null,2));
}finally{await browser.close()}
