import {enter} from './stage.mjs';
import {capture} from '../../tests/browser.mjs';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {strict as assert} from 'node:assert';

const touch=!!process.env.TOUCH;
const directory=resolve(process.argv[2]||'../private/intake/actions');
await mkdir(directory,{recursive:true});
const w=+(process.env.WIDTH||(touch?412:1260)),h=+(process.env.HEIGHT||(touch?866:708));
const {browser,page,errors,stops}=await enter(w,h,touch);
try{
 const route=await page.evaluate(async()=>{
   const {walk}=await import('/scripts/intake/walk.js');
   return walk(app);
 });
 console.log(JSON.stringify(route));
 const inventory=await page.evaluate(()=>{
   app.time.snap=true;app.time.elapsed=2.64;
   app.user.pose(...app.intake.stops.water);
   app.user.align(0,true);app.draw(0);
   return app.scene.children.map((g,i)=>{
     let draws=0,tris=0;
     g.traverseVisible(o=>{
       if(o.isMesh){
         draws++;tris+=Math.round((o.isInstancedMesh?o.count:1)*(o.geometry.index?.count||o.geometry.attributes.position.count)/3);
       }
     });
     return [i,g.name||g.type,g===app.woods.grove.group?'grove':g===app.crowd.group?'crowd':'',draws,tris]
   });
 });
 console.log('scene',JSON.stringify(inventory.filter(a=>a[2]||a[3])));
 const poses={
   'free-fall':[10.128,0,-6.305],
   'plumb-line':[8.559,0,-6.151],
   'rim-clock':[0,0,-8.387],
   'pressure-dial':[-10.338,0,-7.381],
   'wash-line':[-2.658,0,9.617],
   'river-screen':[-39.667,0,-39.92],
   'seal-note':[25.931,0,-35.316],
   'oriole-notice':[8.481,-1.619,-46.565],
   'river-seat':[-8.066,0,-22.917],
   'cedar-seat':[-21.592,0,6.876],
 };
 const failed=[];
 for(const [id,coords] of Object.entries(poses)){
   const aimed=await page.evaluate(async({id,coords})=>{
     const {S,H,Z}=await import('/src/intake/works.js');
     const {toSHZ}=await import('/src/base/space.js');
     const {camera,user,actions}=app;
     actions.reset();
     const [x,y,z]=coords;
     const p=toSHZ(actions.all.get(id).p());
     const s=S+x,depth=Z+z;
     const theta=Math.atan2(s-p.x,depth-p.z);
     const elevation=Math.atan2(p.y-H-y-1.62,Math.hypot(s-p.x,depth-p.z));
     user.pose([s,H+y,depth],theta,elevation);user.align(0,true);
     actions.frame(.1,camera.fov);
     app.draw(0);
     const q=user.p.clone();
     app.barriers.resolve(q,app.world.obstacles?.(q));
     return {aim:actions.gaze()?.id,intersect:q.distanceTo(user.p),box:app.ui.busy};
   },{id,coords});
   if(aimed.aim!==id||aimed.intersect>.035)failed.push([id,aimed]);
   if(touch)await page.touchscreen.tap(w/2,h/2);else await page.keyboard.press('e');
   const state=await page.evaluate(id=>{
     const {actions,camera}=app;
     actions.frame(.8,camera.fov,true);
     app.draw(0);
     return {focus:!!actions.focus,dropping:app.intake.drop.elapsed===0,ready:app.intake.wash.uFlush.value};
   },id);
   if(!state.focus||id==='free-fall'&&!state.dropping)failed.push([id,state]);
   const save=async suffix=>capture(page,directory+'/'+id+suffix+'.png',{exposure:1.31});
   if(id==='free-fall'){
     const times=[.911,.555,.493,2.307,2.066,1.12];
     const samples=[];
     for(let i=0;i<times.length;i++){
       samples.push(await page.evaluate(dt=>{
         app.intake.drop.update(dt,true);return [app.intake.drop.elapsed,...app.intake.drop.ball.position.toArray(),app.intake.drop.impacts];
       },times[i]));
       if(i<4)await save('-'+i);
     }
     console.log(id,JSON.stringify(samples));
     if(Math.abs(samples[2][1]+.13827)>.001||samples[2][4]!==1||samples[5][1]!==0)failed.push(['motion',samples]);
   }else if(id==='wash-line'){
     const open=await page.evaluate(()=>{const w=app.intake.wash;w.update(1.01,true);return w.uFlush.value});
     await save('');
     const shut=await page.evaluate(()=>{const w=app.intake.wash;w.update(9.8,true);return w.uFlush.value});
     if(open!==1||shut!==0)failed.push(['wash cycle',open,shut]);
   }else await save('');
 }
 const reflection=await page.evaluate(()=>{
   app.actions.reset();app.user.pose(...app.intake.stops.water);app.draw(0);
   return {calls:app.intake.mirror.captures,ready:app.intake.mirror.u.hasMirror.value};
 });
 console.log('reflection',reflection,'issues',JSON.stringify(failed));
 await writeFile(directory+'/checks.json',JSON.stringify({route,inventory,reflection,failed,errors},null,2));
 assert.equal(route.errors.length,0);assert.equal(errors.length,0);
 assert.equal(failed.length,0);assert.equal(reflection.ready,1);
}finally{await browser.close()}
