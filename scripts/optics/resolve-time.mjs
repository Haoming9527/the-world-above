// Paired isolated times of the linear-radiance resolve. The moving scene
// and the same high dynamic range plate are shared by the two histories.
// Set "compare" to a Vite module URL exporting an earlier integration().
import {walk} from './walk.mjs';
import {writeFile,mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {strict as assert} from 'node:assert';
const out=resolve(process.argv[2]??'../resolve-time');
const opts=JSON.parse(process.argv[3]??'{}');
const {devices=['touch','desktop'],pairs=64,warmup=16,compare=null}=opts;
const percentile=(values,p)=>{
  const sorted=values.toSorted((a,b)=>a-b);
  const pos=p*(sorted.length-1),a=Math.floor(pos),b=Math.ceil(pos);
  return sorted[a]+(pos-a)*(sorted[b]-sorted[a]);
};
await mkdir(out,{recursive:true});
for(const mode of devices){
 const {page,browser,errors,hz,touch,tier}=await walk(mode,null,{unlimited:true});
 try{
   const result=await page.evaluate(async ({hz,touch,tier,pairs,warmup,compare})=>{
     const {view:v,camera:c,renderer:r}=app;
     const gl=r.getContext(),ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');
     if(!ext)throw Error('GPU timer unavailable');
     const {target,u,emulsion}=v,{width,height}=app.canvas;
     if(compare)v.resize(width,height);
     const start=Math.max(Math.round(.4*hz),Math.floor((touch?128:307)-pairs*.5));
     for(let i=Math.round(.4*hz);i<start-warmup;i++)app.step(1/hz);
     let reference=null;
     if(compare){
       const [{integration},{screenPass,hdrTarget}]=await Promise.all([import(compare),import('/src/view/film.js')]);
       reference=integration({renderer:r,camera:c,uniforms:{...u},screenPass,hdrTarget});
     }
     const pending=[],calls={};
     let at=-warmup,exposed=false;
     const run=(id,draw)=>{
       const query=at<0?null:gl.createQuery();
       const before=r.info.render.calls;
       if(query)gl.beginQuery(ext.TIME_ELAPSED_EXT,query);
       draw();
       if(query){
         gl.endQuery(ext.TIME_ELAPSED_EXT);
         pending.push({query,id,at});
       }
       const count=r.info.render.calls-before;
       if(calls[id]!==undefined&&calls[id]!==count)throw Error('Pass count changed');
       calls[id]=count;
     };
     const develop=emulsion.develop;
     emulsion.develop=function(plate){
       if(exposed)throw Error('Repeated exposure');
       exposed=true;
       emulsion.close();
       const current=()=>run('current',()=>develop(plate));
       const prior=()=>{
        if(!reference.expose(target,tier,1/hz,false,null))throw Error('No prior exposure');
        const ray=u.uLens.value,a=ray.z,b=ray.w;
        ray.z=c.projectionMatrix.elements[8];ray.w=c.projectionMatrix.elements[9];
        reference.close();
        run('prior',()=>reference.develop(plate));
        ray.z=a;ray.w=b;
       };
       if(reference&&at%2===0)prior();
       current();
       if(reference&&at%2!==0)prior();
     };
     try{
       for(;at<pairs;at++){
         if(at===0){
           gl.finish();gl.getParameter(ext.GPU_DISJOINT_EXT);
         }
         exposed=false;
         app.step(1/hz);
         if(!exposed)throw Error('No film on frame '+at);
       }
     }finally{emulsion.develop=develop}
     gl.finish();
     const missing=()=>pending.some(({query:q})=>!gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE));
     for(let k=0;k<240&&missing();k++)await new Promise(resolve=>requestAnimationFrame(resolve));
     if(missing())throw Error('Unresolved GPU samples');
     const rows={current:[]};
     for(const {id,at,query} of pending){
       const values=rows[id]??=[];
       if(values.length!==at)throw Error('Pair index mismatch');
       values.push(1e-6*gl.getQueryParameter(query,gl.QUERY_RESULT));
       gl.deleteQuery(query);
     }
     const disjoint=gl.getParameter(ext.GPU_DISJOINT_EXT);
     const d=gl.getExtension('WEBGL_debug_renderer_info');
     const device=d?gl.getParameter(d.UNMASKED_RENDERER_WEBGL):'';
     reference?.dispose();
     return {start,hz,width,height,msaa:target.samples,tier,pairs,warmup,calls,device,rows,disjoint,gl:gl.getError()};
   },{hz,tier,touch,pairs,warmup,compare});
   assert.equal(result.gl,0);assert.equal(result.disjoint,false);
   const {current,prior}=result.rows;
   const rows={...result.rows};
   if(prior)rows.difference=current.map((c,i)=>c-prior[i]);
   result.statistics={};
   for(const [id,values] of Object.entries(rows)){
     assert.equal(values.length,pairs);
     const p50=percentile(values,.5),p95=percentile(values,.95);
     result.statistics[id]={p50,p95};
     console.log(mode,id,p50.toFixed(5),p95.toFixed(5),'ms');
   }
   assert.deepEqual(errors,[]);
   await writeFile(resolve(out,mode+'.json'),JSON.stringify(result,null,2));
 }finally{await browser.close()}
}
