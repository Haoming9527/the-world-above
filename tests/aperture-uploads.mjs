// Record actual GL traffic, including first allocation, while walking
// out of a freshly loaded production build. No timing queries.
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {launch} from './browser.mjs';
const out=process.argv[2];
const {touch=false,run=false,q=touch?0:2}=JSON.parse(process.argv[3]||'{}');
await mkdir(out,{recursive:true});
const url=(process.env.WORLD_URL||'http://127.0.0.1:5178/')+'?freeze&q='+q;
const {page,browser,errors}=await launch({url,width:touch?390:1920,height:touch?844:1080,touch,dpr:touch?2:1});
try{
  const log=await page.evaluate(({run,touch})=>{
    const {user,camera,time,settings,renderer:r,display,portals}=app;
    const gl=r.getContext(),hz=touch?30:60,h=1/hz;
    Object.assign(settings,{freeze:false,adaptive:false,reduce:false});
    display.resize();user.reset();time.meter=true;time.snap=true;app.draw(0);time.snap=false;
    let row;
    function size(data,offset=0,length=0){
      if(typeof data==='number')return data;
      const stride=data?.BYTES_PER_ELEMENT??1;
      return length?length*stride:(data?.byteLength??0)-offset*stride;
    }
    function count(method,callback){
      const fn=gl[method];
      gl[method]=function(...args){if(row)callback(...args);return fn.apply(this,args)};
    }
    count('bufferData',(target,data,usage,offset,length)=>{row.alloc+=size(data,offset,length);row.newBuffers++});
    count('bufferSubData',(target,where,data,offset,length)=>{row.update+=size(data,offset,length);row.writes++});
    count('compileShader',()=>row.compile++);
    count('linkProgram',()=>row.link++);
    count('texImage2D',()=>row.textures++);
    count('texStorage2D',()=>row.textures++);
    const trace=[];
    for(let i=0;i<Math.ceil(hz*(run?3.7:7.1));i++){
      row={i,alloc:0,update:0,newBuffers:0,writes:0,compile:0,link:0,textures:0};
      app.step(h,{x:0,z:i<Math.round(hz*.4)?0:-1,run});
      trace.push({...row,z:camera.position.z,hidden:portals.sight?.count??0,programs:r.info.programs.length,
        triangles:r.info.render.triangles,calls:r.info.render.calls});
    }
    return {trace,gl:gl.getError()};
  },{run,touch});
  await writeFile(out+'/uploads.json',JSON.stringify({log,errors,q,touch,run}));
  const rows=log.trace,all=key=>rows.reduce((n,v)=>n+v[key],0);
  const hit=rows.findIndex(v=>v.z< -3.52);
  console.log(rows.length,'steps to',rows.at(-1).z,'new shaders',all('compile'),'linked',all('link'),
    'allocated',all('alloc'),'uploaded',all('update'));
  console.table(rows.slice(hit-2,hit+3));
  assert.ok(hit>0&&rows.at(-1).z< -6.15);
  assert.ok(rows.every(v=>Number.isFinite(v.alloc+v.update)));
  assert.equal(log.gl,0);assert.deepEqual(errors,[]);
}finally{await browser.close()}
