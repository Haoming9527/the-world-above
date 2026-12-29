// Matched, metered views with the same furniture, sky and frame timing.
import {launch,capture} from '../../../tests/browser.mjs';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';

const touch=!!process.env.TOUCH;
const base=process.env.WORLD_URL||'http://127.0.0.1:5178/';
const out=resolve(process.argv[2]||'../work/timber');
const width=touch?390:1920,height=touch?844:1080;
await mkdir(out,{recursive:true});
const {page,browser,errors}=await launch({url:null,width,height,touch,dpr:touch?2:1});
function look(eye,to,hour=6.3,fov=58){
  const [x,y,z]=to.map((p,i)=>p-eye[i]);
  return {pose:[[eye[0],54,eye[2]],Math.atan2(-x,-z),Math.atan2(y,Math.hypot(x,z)),eye[1]],
    fov,time:{hour,elapsed:2.025}};
}
const poses={
  bed:{start:true,time:{hour:6.3001111111,elapsed:2.025}},
  foot:look([-1.601,.876,.405],[-.433,0,-1.466]),
  kneel:look([-.964,.64,-.099],[-.764,0,-1.194],6.79),
  side:look([.033,1.438,-1.044],[-1.62,.012,-2.212],7.06),
  window:look([-.382,.971,-3.18],[-.46,0,-.034],7.15),
  hand:look([1.731,1.302,-1.783],[2.011,.549,-2.104],7.21),
  tea:look([.83,1.107,-.485],[1.263,.444,-1.069]),
  lip:look([.392,.735,-1.577],[1.26,.417,-1.011],7.03,48),
  read:look([1.731,1.179,-1.783],[1.41,.443,-1.03],17.7),
  night:look([-.312,.831,-.433],[1.286,.422,-1.039],22.54)
};
const report={};
try{
 await page.goto(new URL('?freeze&q='+(touch?0:2),base).href,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.app,{}, {timeout:80000});
 report.info=await page.evaluate(()=>{
   const a=app,{renderer:r}=a;
   a.settings.freeze=false;a.settings.adaptive=false;a.settings.reduce=false;
   a.display.resize();a.time.meter=true;a.time.snap=true;a.user.reset();a.draw(0);
   const gl=r.getContext(),programs=[],knobs=new Set();
   a.home.room.traverse(o=>{
     if(!o.isMesh)return;
     const m=o.material;
     const props=r.properties.get(m);
     if(!props?.uniforms?.uWoodAmount)return;
     knobs.add(props.uniforms.uWoodAmount);
     const program=props.currentProgram;
     const samplerTypes=[gl.SAMPLER_2D,gl.SAMPLER_2D_ARRAY,gl.SAMPLER_3D,gl.SAMPLER_CUBE,gl.SAMPLER_2D_SHADOW,gl.SAMPLER_CUBE_SHADOW];
     const u=Array.from({length:gl.getProgramParameter(program.program,gl.ACTIVE_UNIFORMS)},(_,i)=>gl.getActiveUniform(program.program,i));
     const oil=props.uniforms.uOil.value;
     programs.push({name:o.name,attrs:Object.keys(program.getAttributes()).length,
       maps:u.filter(x=>samplerTypes.includes(x.type)).reduce((n,q)=>n+q.size,0),width:oil.image.width,height:oil.image.height});
   });
   window.setOil=amount=>{for(const p of knobs)p.value=amount};
   return {programs,count:knobs.size,hash:a.indirect.hash,stale:!!a.indirect.stale};
 });
 console.log(report.info);
 assert.equal(report.info.count,1);
 assert(!report.info.stale);
 assert(report.info.programs.length>=2&&report.info.programs.every(p=>p.attrs<=16&&p.maps<=16));
 for(const [id,view] of Object.entries(poses)){
   if(process.env.VIEWS&&!process.env.VIEWS.split(',').includes(id))continue;
   const entry=report[id]={};
   entry.pose=await page.evaluate(v=>{
     const {user,camera,renderer:r,time,view,draw}=app;
     time.meter=time.snap=true;
     if(v.start)user.reset();
     else{
       user.pose(...v.pose);
       camera.fov=v.fov;camera.updateProjectionMatrix();
     }
     user.align(0,true);Object.assign(time,v.time);window.setOil(1);
     draw(0);draw(0);
     const field=new Uint8Array(4);
     r.readRenderTargetPixels(view.transport.meter,0,0,1,1,field);
     time.meter=false;view.u.uGain.value=2**((field[0]+field[1]/255)*8/255-3);
     const p=user.p.clone();user.barriers.resolve(p);
     return {eye:camera.position.toArray(),blocked:p.distanceTo(user.p),hour:time.hour};
   },view);
   assert(entry.pose.blocked<1.e-4,id+' camera intersects furniture');
   for(const mode of ['untreated','finish']){
     await page.evaluate(value=>window.setOil(value),mode==='finish'?1:0);
     entry[mode]=await capture(page,resolve(out,id+'-'+mode+'.png'));
   }
   assert.equal(entry.untreated.exposure,entry.finish.exposure);
   assert.equal(entry.untreated.tris,entry.finish.tris);
   assert.equal(await page.evaluate(()=>app.renderer.getContext().getError()),0);
   console.log(id,entry.pose.eye,entry.pose.blocked,entry.finish.exposure);
 }
 assert.deepEqual(errors.slice(0,4),[]);
 await writeFile(resolve(out,'checks.json'),JSON.stringify(report,null,2));
}finally{await browser.close()}
