import {launch} from '../../tests/browser.mjs';
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';

const {width=1920,height=1080,quality=2,touch=false,frames=180,warm=45,source='',hour=15.3,
  pitch=quality===0?5.56:7.4,directory='../private/residents/timing',groups=['empty','near','far','both']}=JSON.parse(process.argv[2]||'{}');
await mkdir(directory,{recursive:true});
const vehicles=groups.some(k=>k==='fleet'||k==='traffic');
const url='http://127.0.0.1:5178/scripts/residents/preview.html?manual&quality='+quality+(vehicles?'&cycles':'');
const {browser,page,errors}=await launch({width,height,unlimited:true,touch,url:null,wait:false});
try{
  if(source)for(const file of ['quay.bin','cloth.webp','weave.webp']){
    await page.route('**/residents/'+file,route=>route.fulfill({path:join(source,file)}));
  }
  await page.goto(url,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.study,null,{timeout:60000});
  const details=await page.evaluate(()=>({
    gl:study.name,renderer:study.gl.getParameter(study.gl.VERSION),
    resolution:[study.gl.drawingBufferWidth,study.gl.drawingBufferHeight],
    gpuTimer:!!study.gl.getExtension('EXT_disjoint_timer_query_webgl2')
  }));
  const report={...details,quality,touch,frames,warm,pitch,hour,cases:[]};
  console.log(details);
  for(const name of groups){
    const result=await page.evaluate(async ({name,frames,warm,pitch,hour})=>{
      const {draw,gl,people}=study;
      const ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');
      const list=[];
      const aspect=gl.drawingBufferWidth/gl.drawingBufferHeight;
      const fov=aspect<1?75:58;
      const half=Math.tan(fov*.5*Math.PI/180)*aspect;
      for(let i=0;i<180;i++){
        if(name==='empty'||name==='fleet'||(i<30&&name==='far')||(i>=30&&name==='near'))continue;
        const near=i<30;
        const perRow=near?6:10;
        const base=near?i:i-30;
        const row=Math.floor(base/perRow);
        // Keep all 150 distant bodies inside the compact tier's 113 m
        // cutoff when assessing its full load. Set pitch=7.4 to compare
        // the identical route on both viewport sizes.
        const d=near?4.65+3.26*row:23.+row*pitch;
        const s=(base%perRow-(perRow-1)*.5+Math.sin(i*2.7)*.06)*d*half*1.66/perRow;
        const speed=people.describe(i).speed;
        list.push({id:i,s,h:0,z:-d,yaw:0,walk:1,travel:.5,speed,home:-d});
      }
      // Deliberately put the whole active fleet in the view. This is a
      // throughput fixture. Signal timing and route clearance are separate.
      if(name==='fleet'||name==='traffic')for(let j=0;j<16;j++){
        const trike=j>=12;
        const speed=trike?3.74:4.95+.31*Math.cos(j);
        const d=13+Math.floor(j/4)*17.8;
        const s=(j%4-1.5)*d*half*.33;
        list.push({id:240+j,s,h:0,z:-d,yaw:0,travel:.5,speed,home:-d,
          cycle:{speed,index:j%6,trike,curvature:0}});
      }
      const config={actors:list,show:list.length>0,time:2.,fov,hour,eye:[0,1.66,0],target:[0,1.48,-5.]};
      const timing=[],update=[],submit=[],gpu=[],queue=[],tris=[],draws=[],present=[];
      let disjoint=0;
      function poll(){
        if(!ext)return;
        if(gl.getParameter(ext.GPU_DISJOINT_EXT)){
          disjoint+=queue.length;
          for(const q of queue)gl.deleteQuery(q);
          queue.length=0;
        }
        while(queue.length&&gl.getQueryParameter(queue[0],gl.QUERY_RESULT_AVAILABLE)){
          const q=queue.shift();
          gpu.push(gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6);
          gl.deleteQuery(q);
        }
      }
      let previous=performance.now();
      for(let j=-warm;j<frames;j++){
        await new Promise(requestAnimationFrame);
        config.time=7+j/120;
        for(const a of list){
          const travel=a.speed*(j/120);
          a.z=a.home+travel;
          a.travel=travel+10;
        }
        poll();
        const query=j>=0&&ext?gl.createQuery():null;
        if(query)gl.beginQuery(ext.TIME_ELAPSED_EXT,query);
        const t=performance.now();
        const info=draw(config);
        const end=performance.now();
        if(query){gl.endQuery(ext.TIME_ELAPSED_EXT);queue.push(query)}
        if(j>=0){
          timing.push(t-previous);submit.push(end-t);update.push(info.update);
          tris.push(info.triangles);draws.push(info.calls);present.push(info.shown);
        }
        previous=t;
      }
      gl.flush();
      // Unlimited headless Chrome can enqueue work much faster than it
      // completes. Drain the tail after the last measured submission so
      // expensive late frames count as much as the first frames.
      const deadline=performance.now()+4000;
      while(queue.length&&performance.now()<deadline){
        await new Promise(resolve=>setTimeout(resolve,6));
        poll();
      }
      for(const q of queue)gl.deleteQuery(q);
      const img=study.shot(config).img;
      function stats(values){
        if(!values.length)return null;
        values.sort((a,b)=>a-b);
        const round=x=>+x.toFixed(3);
        return {median:round(values[Math.floor(.5*values.length)]),
          p95:round(values[Math.floor(.95*values.length)]),
          mean:round(values.reduce((a,b)=>a+b,0)/values.length)};
      }
      return {name,count:list.length,active:stats(present),gpuSamples:gpu.length,disjoint,late:queue.length,frame:stats(timing),cpu:stats(submit),update:stats(update),gpu:stats(gpu),
        calls:stats(draws),triangles:stats(tris),img};
    },{name,frames,warm,pitch,hour});
    const {img,...info}=result;
    console.log(name,JSON.stringify(info));
    report.cases.push(info);
    await writeFile(join(directory,name+'.png'),Buffer.from(img.split(',')[1],'base64'));
  }
  if(errors.length)throw Error(errors[0]);
  await writeFile(join(directory,'timing.json'),JSON.stringify(report,null,2));
}finally{await browser.close()}

