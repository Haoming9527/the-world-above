// Exercise the native quality selector, measure the actual off-axis water
// projection and verify that the lit scene remains live after reallocating.
import {enter} from './stage.mjs';
import {strict as assert} from 'node:assert';
import {writeFile} from 'node:fs/promises';

const {page,browser,errors}=await enter(1280,720);
try{
 const results=await page.evaluate(async()=>{
   const {upAt}=await import('/src/base/space.js');
   const {S,H,Z,here,rx,rz,wet,water}=await import('/src/lido/site.js');
   const {app}=window,{display,camera,lido:i,time,user,renderer}=app;
   const g=i.bath.sheet.geometry,p=g.attributes.position,uv=g.attributes.uv;
   const origin=here(0,water,0),up=upAt(S);
   const witness=i.group.children.find(o=>o.material?.name==='Crackle glaze');
   const initial=witness.onBeforeRender;
   let virtual,reference;
   witness.onBeforeRender=(r,s,c)=>{
     if(c===camera||!c.isPerspectiveCamera||c.isArrayCamera||c.far!==64)return;
     virtual=c;
     reference=r.getRenderTarget();
   };
   const response=[];
   time.meter=true;time.snap=true;
   for(const [tier,key,hour] of [[2,'water',6.24],[3,'shallow',12],[1,'veranda',17.9],[0,'water',21.47],[2,'jet',7.8]]){
     display.setTier(tier);
     user.pose(...i.stops[key]);user.align(0,true);time.hour=hour;
     const start=i.bath.captures;app.draw(0);app.draw(0);
     const made=i.bath.captures-start;
     if(!virtual||reference?.texture!==i.bath.u.mirrorImage.value)throw Error('Missing local reflection '+key);
     const near=camera.position.clone().sub(origin).dot(up);
     const expected=camera.position.clone().addScaledVector(up,-2*near);
     let projection=0,plane=0;
     for(let idx=0;idx<p.count;idx++){
       const point=origin.clone().fromBufferAttribute(p,idx);
       const difference=point.clone().sub(origin).dot(up);
       plane=Math.max(plane,Math.abs(difference));
       point.addScaledVector(up,-difference).project(virtual);
       projection=Math.max(projection,Math.abs(.5*point.x-uv.getX(idx)/4/rx/wet),Math.abs(.5*point.y+uv.getY(idx)/4/rz/wet));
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
     const old=i.bath.u.mirrorEye.value.clone();
     user.p.x+=.052;user.align(0,true);time.elapsed+=.009;app.draw(0);
     const current=i.bath.u.mirrorEye.value,cameraDelta=i.bath.u.parallax.value;
     let parallax=0;
     for(const height of [.13,1.7,4.216,8.9]){
       for(const point of [[-6.114,7.983],[.086,-1.24],[8.883,8.132]]){
         for(let j=0;j<2;j++){
           const xy=v=>(point[j]*v.z+v.getComponent(j)*height)/(v.z+height);
           const q0=xy(old),q=xy(current),offset=q-current.getComponent(j);
           const corrected=q+height/(old.z+height)*(cameraDelta.getComponent(j)+cameraDelta.z*offset);
           parallax=Math.max(parallax,Math.abs(corrected-q0));
         }
       }
     }
     const errorEye=expected.distanceTo(virtual.position);
     response.push({tier,key,hour,made,parallax,depthWidth:reference.depthTexture.image.width,width:reference.width,height:reference.height,
       eyeError:errorEye,nearError:Math.abs(near-virtual.near),
       projection,plane,mean:mean/n,sigma:Math.sqrt(total/n-(mean/n)**2)});
   }
   witness.onBeforeRender=initial;
   const gesture=[];
   for(const d of [1,8,18,27,29,33,37,41,43,55,90,100,118,121,163,320,702]){
     user.pose([S,H,Z-d],Math.PI,-.135);user.align(0,true);app.draw(0);
     gesture.push([d,i.bath.u.hasMirror.value,i.stats.draws,i.stats.triangles]);
   }
   return {response,gesture,gl:renderer.getContext().getError()};
 });
 console.info(JSON.stringify(results));
 await writeFile(process.argv[2]||'../private/lido/optics.json',JSON.stringify(results,null,2));
 for(const q of results.response){
   assert.equal(q.width,[260,433,682,968][q.tier]);
   assert.ok(q.eyeError<1e-7&&q.nearError<1e-7);
   assert.ok(q.projection<.0002&&q.plane<.0229);
   assert.ok(q.mean>.022&&q.sigma>.039);
   assert.equal(q.made,1);assert.equal(q.depthWidth,q.width);assert.ok(q.parallax<1e-7);
 }
 assert.ok(results.gesture.every(([d,m,calls,faces])=>d<121||(calls<=15&&faces<30000)));
 assert.equal(results.gl,0);assert.equal(errors.length,0);
}finally{await browser.close()}
