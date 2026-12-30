import assert from 'node:assert/strict';
import {writeFile,mkdir} from 'node:fs/promises';
import {installDepthReader} from './aperture-depth.mjs';
import {launch} from './browser.mjs';
import {HalfFloatType,UnsignedByteType} from 'three';
const dest=process.argv[2]||'../private/checks/aux';
const {q=2,touch=false,options={},ids=['bed','entry','bath'],hours=[6.3,13.6]}=JSON.parse(process.argv[3]||'{}');
const url=(process.env.WORLD_URL||'http://127.0.0.1:5178/')+'?freeze&q='+q;
await mkdir(dest,{recursive:true});
const {page,browser,errors}=await launch({url,touch,width:touch?390:1280,height:touch?844:720,dpr:touch?2:1});
try{
  await page.evaluate(installDepthReader);
  const report=await page.evaluate(({half,byte,ids,hours,options})=>{
    const {camera,user,home,shadows,sun,renderer:r,studio,reflection,portals,time}=app;
    const gl=r.getContext(),sight=portals.sight;
    time.freeze=time.meter=time.snap=true;
    app.quay.light.pause(true);
    Object.assign(sight,options);
    const plots={bed:null,entry:[[.112,54,-2.937],Math.PI,.061],bath:[[-2.43,54,3.074],Math.PI,-.065]};
    const bind=r.setRenderTarget,cubes=new WeakMap();
    r.setRenderTarget=function(rt,...args){
      if(rt?.isWebGLCubeRenderTarget)cubes.set(rt.texture,rt);
      return bind.call(this,rt,...args);
    };
    const sunMap=window.depthReader(sun.key.shadow.map);
    let mirrors=0;
    function draw(enabled){
      sight.enabled=enabled;app.draw(0);
      const result={directional:sunMap()};
      shadows.update(camera,true);
      studio.update(time.elapsed,true);
      const n=reflection.draws;
      reflection.render(camera);
      const targets={room:cubes.get(studio.uniforms.uStudio.value),wash:cubes.get(studio.bath.uStudio.value),
        street:shadows.target,river:shadows.waterfront.target};
      if(reflection.draws>n){targets.mirror=reflection.mirror;mirrors++}
      for(const [name,rt] of Object.entries(targets)){
        if(!rt)throw Error('Missing target '+name);
        const count=rt.isWebGLCubeRenderTarget?6:1;
        const n=rt.width*rt.height*4;
        const arr=rt.texture.type===half?Uint16Array:rt.texture.type===byte?Uint8Array:Float32Array;
        const data=new arr(n*count);
        for(let i=0;i<count;i++)r.readRenderTargetPixels(rt,0,0,rt.width,rt.height,data.subarray(n*i,n*(i+1)),i);
        if(!data.some((x,i)=>i%4!==3&&x!==0))throw Error('Empty target '+name);
        result[name]=data;
      }
      return result;
    }
    const rows=[];
    for(const hour of hours)for(const id of ids){
      time.choose(hour,0);
      if(plots[id])user.pose(...plots[id]);else user.reset();
      Object.assign(home.state,{bath:1,bathOpen:true,door:id==='entry',front:id==='entry'?1:0});
      for(let i=0;i<3;i++)app.draw(0);
      draw(true);
      const a=draw(false),b=draw(true),c=draw(false);
      for(const key in a){
        const x=a[key],y=b[key],z=c[key];
        let all=0,ctrl=0,diff=0,max=0;
        for(let j=0;j<x.length;j++){
          if(x[j]!==z[j])ctrl++;
          if(x[j]===y[j])continue;
          all++;
          if(x[j]===z[j]){diff++;max=Math.max(max,Math.abs(x[j]-y[j]))}
        }
        rows.push({id,hour,key,n:x.length,all,ctrl,diff,max});
      }
    }
    return {rows,mirrors,gl:gl.getError()};
  },{half:HalfFloatType,byte:UnsignedByteType,ids,hours,options});
  await writeFile(dest+'/aux.json',JSON.stringify({report,errors}));
  console.log(report.mirrors,report.rows.length,report.rows.reduce((n,r)=>n+r.n,0),'compared values');
  console.table(report.rows.filter(r=>r.all||r.ctrl));
  assert.equal(report.gl,0);assert.deepEqual(errors,[]);
  if(ids.includes('bath'))assert.ok(report.mirrors>0);
  assert.ok(report.rows.every(r=>r.diff===0));
}finally{await browser.close()}
