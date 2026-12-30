// Isolate the physical cylinders in a disposable browser. Ordinary and
// filtered draws both use the real steel shader, with white output so
// that summed radiance is the area of the projected silhouette in pixels.
import {walk} from '../optics/walk.mjs';
import assert from 'node:assert/strict';
process.env.WORLD_URL=process.env.BASE??process.env.WORLD_URL??'http://127.0.0.1:5178/';
for(const mode of ['touch','desktop']){
 const {browser,page,errors,hz,until}=await walk(mode);
 try{
  const report=await page.evaluate(async({hz,until})=>{
   const {hdrTarget}=await import('/src/view/film.js');
   const {offsetFrustum}=await import('/src/optics/integration.js');
   const a=app,{camera:c,view:v,scene:s,renderer:r,bridge:b,canvas}=a;
   for(let i=Math.round(.4*hz)+1;i<=until;++i)a.step(1/hz);
   const {width:w,height:h}=canvas,projection=c.projectionMatrix.clone();
   if(!r.extensions.has('EXT_color_buffer_float')&&!r.extensions.has('EXT_color_buffer_half_float'))
     throw Error('Half-float render targets required');
   const main=hdrTarget(r,w,h,0,true),plate=hdrTarget(r,w,h,0,false);
   let rods;
   for(const o of s.children)if(o!==b.group&&!o.isLight&&o!==a.sun.key.target)o.visible=false;
   s.background=null;
   b.group.traverse(o=>{
     if(o.material?.userData.hanger)rods=o;
     else if(o.isMesh)o.visible=false;
   });
   rods.visible=true;
   const mat=rods.material,before=mat.onBeforeCompile,key=mat.customProgramCacheKey();
   mat.customProgramCacheKey=()=>key+'-silhouette';
   mat.onBeforeCompile=(sh,renderer)=>{
     before.call(mat,sh,renderer);
     const chunk='#include <opaque_fragment>';
     if(!sh.fragmentShader.includes(chunk))throw Error('no output');
     sh.fragmentShader=sh.fragmentShader.replace(chunk,chunk+'\n gl_FragColor.rgb=vec3(1.);');
   };
   mat.needsUpdate=true;
   r.shadowMap.autoUpdate=false;r.setClearColor(0,0);
   // Enclose the entire assembly, including the ends embedded in sockets.
   const corners=[],model=c.matrixWorld.clone();
   function project(p){
     const v=p.clone().applyMatrix4(projection);
     return [(v.x+1)*w/2,(v.y+1)*h/2];
   }
   for(let i=0;i<rods.count;i++){
     rods.getMatrixAt(i,model).premultiply(rods.matrixWorld).premultiply(c.matrixWorldInverse);
     const a=c.position.clone().set(0,-.5,0).applyMatrix4(model);
     const b=c.position.clone().set(0,.5,0).applyMatrix4(model);
     corners.push(project(a),project(b));
   }
   const min=i=>Math.max(0,Math.floor(Math.min(...corners.map(p=>p[i])))-3);
   const max=(i,top)=>Math.min(top,Math.ceil(Math.max(...corners.map(p=>p[i])))+3);
   const x=min(0),y=min(1),W=max(0,w)-x,H=max(1,h)-y;
   const count=W*H;
   const pixels=new Uint16Array(4*count);
   const half=u=>u<1024?u*2**-24:(1+(u&1023)/1024)*2**((u>>10)-15);
   function read(target,output,weight=1){
     r.readRenderTargetPixels(target,x,y,W,H,pixels);
     for(let i=0;i<count;i++)output[i]+=weight*half(pixels[4*i]);
   }
   const analytic=new Float32Array(count),reference=analytic.slice();
   r.setRenderTarget(main);r.clear();
   r.setRenderTarget(plate);r.clear();
   // Force the single-sample fallback on the same display grid even
   // if the normal frame used supersampling or hardware coverage.
   const layer=v.filaments.prepare(c,main);
   if(!layer)throw Error('Bridge outside the measured view');
   layer.restore();
   layer.draw(r,c,main,plate);
   read(plate,analytic);
   // Average 64 ordinary opaque rays across each pixel. Leave the
   // geometry, camera pose and pixel dimensions unchanged.
   const n=8;
   r.setRenderTarget(main);
   for(let j=0;j<n;j++)for(let i=0;i<n;i++){
      c.projectionMatrix.copy(projection);
      offsetFrustum(c,(i+.5)/n-.5,(j+.5)/n-.5,w,h);
      r.render(s,c);
      read(main,reference,1/(n*n));
   }
   const sum=f=>f.reduce((a,x)=>a+x,0);
   let changed=0,rms=0,maximum=0,soft=0;
   for(let i=0;i<count;i++){
      if(analytic[i]+reference[i]<=0)continue;
      changed++;
      if(analytic[i]>0&&analytic[i]<1)soft++;
      const d=Math.abs(analytic[i]-reference[i]);
      maximum=Math.max(maximum,d);rms+=d*d;
   }
   const area=sum(analytic),rays=sum(reference);
   return {w,h,changed,soft,rms:Math.sqrt(rms/changed),maximum,area,rays,
     difference:area/rays-1,gl:r.getContext().getError()};
  },{hz,until});
  console.log(mode,report);
  assert.equal(report.gl,0);assert.deepEqual(errors,[]);
  assert.ok(report.soft>0&&Math.abs(report.difference)<.03&&report.rms<.04);
 }finally{await browser.close()}
}
