// Stationary world, rotation about the optical centre. Keep all displayed
// layers live, with a fixed meter reading, to measure variation per ray.
import {walk} from './walk.mjs';
import {writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {strict as assert} from 'node:assert';
const root=resolve(process.argv[2]??'../phase');
const opts=JSON.parse(process.argv[3]??'{}');
const {devices=['touch','desktop'],rates=[0,.53,2.08,5.65],frames=8,warmup=12}=opts;
for(const mode of devices){
 if(!['touch','desktop'].includes(mode))throw Error('The pan chart supports touch and desktop');
 const out=resolve(root,mode);
 const {page,browser,errors,hz,touch}=await walk(mode,out);
 const box=touch?[12,628,473,376]:[500,824,416,256];
 try{
   const info=await page.evaluate(async ({hz,touch,box,frames,warmup,compare,native})=>{
     const {view:v,camera:c,renderer:r,time,portals}=app;
     const gl=r.getContext();
     for(let i=Math.round(.4*hz);i<(touch?128:307);i++)app.step(1/hz);
     const {target,u,emulsion}=v,{width,height}=app.canvas;
     if(native||compare)v.resize(width,height);
     const [x,y,w,h]=box;
     const meter=new Uint8Array(4);
     r.readRenderTargetPixels(v.transport.meter,0,0,1,1,meter);
     const ev=(meter[0]+meter[1]/255)*8/255-3;
     u.uGain.value=2**ev;
     const q=c.quaternion.clone();
     const main={expose:emulsion.expose,develop:emulsion.develop,close:emulsion.close};
     let older,uniforms;
     if(compare){
       const [{integration},{screenPass,hdrTarget}]=await Promise.all([import(compare),import('/src/view/film.js')]);
       uniforms={...u};
       older=integration({renderer:r,camera:c,uniforms,screenPass,hdrTarget});
     }
     const px=.5*width*c.projectionMatrix.elements[0];
     async function expose(prefix,sampleCount,speed,legacy){
       const lens=legacy?older:emulsion;
       if(legacy){
         Object.assign(emulsion,{expose:lens.expose,develop(plate){
           lens.develop(plate);
           u.uResolved.value=uniforms.uResolved.value;u.uUseFilm.value=uniforms.uUseFilm.value;
         },close:lens.close});
       }else Object.assign(emulsion,main);
       if(!sampleCount&&target.width!==width)v.resize(width,height);
       if(target.samples!==sampleCount){target.dispose();target.samples=sampleCount}
       lens.reset();
       const angles=[],measure=new Uint8Array(w*h*4*frames);
       portals.predraw();
       try{
         for(let i=-warmup;i<frames;i++){
           const step=i*speed/px;
           c.quaternion.copy(q);c.rotateY(step);c.updateMatrixWorld(true);
           v.render(1/hz,false,false,portals.stats.enclosed);
           if(i<0)continue;
           angles.push(step);
           gl.readPixels(x,height-y-h,w,h,gl.RGBA,gl.UNSIGNED_BYTE,measure.subarray(i*w*h*4,(i+1)*w*h*4));
         }
       }finally{
          portals.restore();
          c.quaternion.copy(q);c.updateMatrixWorld(true);
          Object.assign(emulsion,main);
       }
       const name=prefix+'.rgba';
       const posted=await fetch('/__sensor/'+name,{method:'POST',body:measure});
       if(!posted.ok)throw Error(name);
       return {name,angles,speed,sampleCount,raster:[target.width,target.height],legacy,age:lens.age,gl:gl.getError()};
     }
     window.measureFilm=expose;
     return {width,height,hz,box,ev,p:c.projectionMatrix.toArray(),eye:c.position.toArray(),
          samples:target.samples,frames,warmup,seconds:time.elapsed,gl:gl.getError()};
   },{hz,touch,box,frames,warmup,compare:opts.compare,native:opts.native});
   assert.equal(info.gl,0);console.log(new Date().toISOString(),mode,'ready',info.samples,info.eye);
   const results=[];
   const samples=opts.single&&touch?[info.samples,0]:[info.samples];
   for(const n of samples)for(const speed of rates)for(const legacy of opts.compare?[true,false]:[false]){
     const name=[legacy?'old':'live',n,speed].join('-');
     const sample=await page.evaluate(args=>measureFilm(...args),[name,n,speed,legacy]);
     assert.equal(sample.gl,0);
     assert.equal(sample.age,warmup+frames);
     console.log(new Date().toISOString(),mode,name);
     results.push(sample);
     await writeFile(resolve(out,'log.json'),JSON.stringify({info,results},null,2));
   }
   assert.deepEqual(errors,[]);
 }finally{await browser.close()}
}
