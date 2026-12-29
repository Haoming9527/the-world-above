// Exercise the native quality selector, measure the actual off-axis water
// projection and verify that the lit scene remains live after reallocating.
import {enter} from './stage.mjs';
import {strict as assert} from 'node:assert';
import {writeFile} from 'node:fs/promises';

const {page,browser,errors}=await enter(1280,720);
try{
 const results=await page.evaluate(async()=>{
   const {upAt}=await import('/src/base/space.js');
   const {S,H,Z,here}=await import('/src/intake/works.js');
   const {app}=window,{display,camera,intake:i,time,user,renderer}=app;
   const g=i.mirror.water.geometry,p=g.attributes.position,uv=g.attributes.uv;
   const origin=here(0,.224,0),up=upAt(S);
   const witness=i.group.children.find(o=>o.isMesh&&!o.material.transparent);
   const initial=witness.onBeforeRender;
   let virtual,reference;
   witness.onBeforeRender=(r,s,c)=>{
     if(c===camera||!c.isPerspectiveCamera||c.isArrayCamera||c.far!==6840)return;
     virtual=c;
     reference=r.getRenderTarget();
   };
   const response=[];
   time.meter=true;time.snap=true;
   for(const [tier,key,hour] of [[2,'water',6.24],[3,'return',12],[1,'vault',17.9],[0,'water',21.47],[2,'wing',7.8]]){
     display.setTier(tier);
     user.pose(...i.stops[key]);user.align(0,true);time.hour=hour;
     const start=i.mirror.captures;app.draw(0);app.draw(0);
     const made=i.mirror.captures-start;
     if(!virtual||reference?.texture!==i.mirror.u.reflectionView.value)throw Error('Missing local reflection '+key);
     const near=camera.position.clone().sub(origin).dot(up);
     const expected=camera.position.clone().addScaledVector(up,-2*near);
     let projection=0,plane=0;
     for(let idx=0;idx<p.count;idx++){
       const point=origin.clone().fromBufferAttribute(p,idx);
       const difference=point.clone().sub(origin).dot(up);
       plane=Math.max(plane,Math.abs(difference));
       point.addScaledVector(up,-difference).project(virtual);
       projection=Math.max(projection,Math.abs(.5+.5*point.x-uv.getX(idx)),Math.abs(.5+.5*point.y-uv.getY(idx)));
     }
     const cv=document.createElement('canvas');cv.width=64;cv.height=36;
     const ctx=cv.getContext('2d',{willReadFrequently:true});
     ctx.drawImage(renderer.domElement,0,0,64,36);
     const rgba=ctx.getImageData(0,0,64,36).data;
     let mean=0,total=0;
     for(let k=0;k<rgba.length;k+=4){
       const y=(.2126*rgba[k]+.7152*rgba[k+1]+.0722*rgba[k+2])/255;
       mean+=y;total+=y*y;
     }
     const n=rgba.length/4;
     response.push({tier,key,hour,made,width:reference.width,height:reference.height,
       eyeError:expected.distanceTo(virtual.position),nearError:Math.abs(near-virtual.near),
       projection,plane,mean:mean/n,sigma:Math.sqrt(total/n-(mean/n)**2)});
   }
   witness.onBeforeRender=initial;
   const gesture=[];
   for(const d of [0,8,18,22,25,27,28,29,36,55,90,100,118,121,163,320]){
     user.pose([S,H,Z-d],Math.PI,-.135);user.align(0,true);app.draw(0);
     gesture.push([d,i.mirror.u.hasMirror.value,i.stats.draws,i.stats.triangles]);
   }
   return {response,gesture,gl:renderer.getContext().getError()};
 });
 console.info(JSON.stringify(results));
 await writeFile(process.argv[2]||'../private/intake/optics.json',JSON.stringify(results,null,2));
 for(const q of results.response){
   assert.equal(q.width,[284,448,768,1088][q.tier]);
   assert.ok(q.eyeError<1e-7&&q.nearError<1e-7);
   assert.ok(q.projection<.0002&&q.plane<.0076);
   assert.ok(q.mean>.022&&q.sigma>.039);
   assert.equal(q.made,1);
 }
 assert.ok(results.gesture.every(([d,m,calls,faces])=>d<121||(calls<=15&&faces<30000)));
 assert.equal(results.gl,0);assert.equal(errors.length,0);
}finally{await browser.close()}
