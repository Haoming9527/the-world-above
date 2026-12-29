import {launch} from './browser.mjs';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
const path=process.env.OUT||'../private/checks/cull';
await mkdir(path,{recursive:true});
const mobile=process.argv.includes('--phone');
const {page,errors,browser}=await launch({width:mobile?393:1072,height:mobile?852:603,touch:mobile,
  url:(process.env.WORLD_URL||'http://127.0.0.1:5178/')+'?freeze&q='+(mobile?0:2)});
try{
 const poses=[
   [[.36,54,-2.26],2.87,-.113],
   [[-.15,54,1.43],-.7,-.127],
   [[-1.82,54,.83],1.972,-.42],
   [[-2.755,54,3.656],3.163,-.192],
   [[-14.514,.119,-31],1.571,-.081],
   [[-14.753,.119,-30.626],1.189,.293],
   [[-14.828,.119,-31.616],1.951,-.331],
   [[-14.693,.119,-13.663],1.538,-.152],
   [[-14.792,.119,-12.765],2.046,.118],
   [[-17.213,.119,-11.428],1.577,-.333],
   [[-14.652,.119,-21.629],1.575,-.083],
   [[-14.611,.119,-22.632],1.317,.132],
   [[14.21,.119,-23.776],-1.599,-.047],
   [[15.639,.119,-26.35],-1.817,-.47],
   [[17.681,.119,-21.35],-1.136,.55],
   [[19.946,.113,-23.5],-1.565,-.047]
 ];
 const data=await page.evaluate(async poses=>{
   const {camera,user,time,renderer,portals}=app;
   const gl=renderer.getContext();
   const n=gl.drawingBufferWidth*gl.drawingBufferHeight*4;
   let hidden=true;
   const apply=portals.predraw;
   portals.predraw=()=>{
     apply();
     if(!hidden){camera.layers.set(0);portals.stats.enclosed=false}
   };
   time.meter=true;time.snap=true;
   app.quay.light.pause(true);
   const main=new Uint8Array(n),all=new Uint8Array(n),rows=[];
   function read(cut,target){
     hidden=cut;app.draw(0);
     const calls=renderer.info.render.calls;
     gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,target);
     return {calls,tris:renderer.info.render.triangles,id:portals.stats.mask};
   }
   for(const hour of [6.3,11.37,21.2]){
     time.hour=hour;
     for(const [i,pose] of poses.entries()){
       user.pose(...pose);user.align(0,true);
       read(false,all);
       const a=read(true,main);
       const b=read(false,all);
       let changes=0,drift=0,max=0,hot=null,significant=0;
       for(let i=0;i<n;i+=4){
         const d=Math.max(Math.abs(main[i]-all[i]),Math.abs(main[i+1]-all[i+1]),Math.abs(main[i+2]-all[i+2]));
         if(d>0)changes++;if(d>3)significant++;drift+=d;
         if(d>max){max=d;hot=[i/4%gl.drawingBufferWidth,gl.drawingBufferHeight-1-Math.floor(i/4/gl.drawingBufferWidth)]}
       }
       rows.push({i,hour,a,b,changes,significant,max,hot,mean:4*drift/n});
     }
   }
   return {rows,gl:gl.getError()};
 },poses);
 const f=data.rows.filter(x=>x.significant>0);
 const byRoom={};
 for(const {a,b} of data.rows){
   const item=byRoom[a.id]??={n:0,saved:0,all:0,cut:0};
   item.n++;item.saved+=b.tris-a.tris;item.all+=b.calls;item.cut+=a.calls;
 }
 await writeFile(path+'/'+(mobile?'compact':'high')+'.json',JSON.stringify({...data,byRoom,poses,errors}));
 console.log('Checked',data.rows.length,'views, different',f.length,byRoom,f.slice(0,3));
 assert.equal(data.gl,0);assert.deepEqual(errors,[]);
 assert.equal(f.length,0);
}finally{await browser.close()}

