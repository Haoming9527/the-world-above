import {launch} from '../../tests/browser.mjs';
import {writeFile} from 'node:fs/promises';
const path=process.argv[2],opts=JSON.parse(process.argv[3]||'{}');
const url=(opts.url??'http://127.0.0.1:5527/')+'scripts/ways/fixture.html?'+(opts.query??'q=2&forest&detail');
const {browser,page,errors}=await launch({url,width:opts.w??1440,height:opts.h??810,touch:opts.touch,wait:false});
try{
  await page.waitForFunction(()=>window.app,{}, {timeout:45000});
  const data=await page.evaluate(async opts=>{
    const a=window.app,{ways,renderer}=a,gl=renderer.getContext();
    const device=gl.getExtension('WEBGL_debug_renderer_info');
    const ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');
    const tick=()=>new Promise(resolve=>requestAnimationFrame(resolve));
    const stats=xs=>{
      if(!xs.length)return null;
      xs.sort((x,y)=>x-y);
      const pct=f=>Math.round(xs[Math.floor(xs.length*f)]*1000)/1000;
      return {p50:pct(.5),p95:pct(.95),mean:Number((xs.reduce((x,y)=>x+y,0)/xs.length).toFixed(3))};
    };
    const result={gpu:device?gl.getParameter(device.UNMASKED_RENDERER_WEBGL):null,ext:!!ext,
      width:innerWidth,height:innerHeight,tier:a.settings.tier,coldCompileMs:a.compileMs,creation:{...ways.stats,builds:[...ways.stats.builds]}};
    const views=opts.views??{
      globe:{ground:[0,54,0],focus:[0,200,-620],hour:6.3},
      pier:{eye:[170,2.6,1.62],aim:[190,1.9,.43],hour:6.55},
      street:{ground:[-235,1.62,-48],focus:[-261,-.4,-48],hour:8},
      air:{ground:[-725,310,180],focus:[-720,7,34],hour:12}
    };
    const modes=opts.modes??['base','roads','all'];
    for(const [name,shot] of Object.entries(views)){
      const row=result[name]={};
      a.render(shot);
      for(const mode of modes){
        ways.group.visible=mode!=='base';
        for(const item of ways.crossings)item.root.visible=mode==='all';
        const full=ways.update;
        const cpu=[],gpu=[],raf=[],queue=[],logic=[];
        let calls=0,triangles=0;
        const reset=[];
        ways.group.traverse(o=>{
          if(!o.isMesh)return;
          const old=o.onBeforeRender;
          o.onBeforeRender=function(...args){
            old.call(this,...args);
            if(args[2]!==a.camera)return;
            calls++;
            const g=o.geometry;
            triangles+=(o.isInstancedMesh?o.count:g.instanceCount??1)*(g.index?.count??g.attributes.position.count)/3;
          };
          reset.push(()=>{o.onBeforeRender=old});
        });
        const collect=()=>{
          if(!ext||!queue.length)return;
          const invalid=gl.getParameter(ext.GPU_DISJOINT_EXT);
          while(queue.length&&gl.getQueryParameter(queue[0],gl.QUERY_RESULT_AVAILABLE)){
            const q=queue.shift();
            if(!invalid)gpu.push(gl.getQueryParameter(q,gl.QUERY_RESULT)*1e-6);
            gl.deleteQuery(q);
          }
        };
        ways.update=camera=>{
          const b=performance.now();
          if(mode==='all')full(camera);
          else if(mode==='roads')ways.roads.update(camera);
          logic.push(performance.now()-b);
        };
        for(let i=-12,prev=0;i<(opts.frames??38);i++){
          const clock=await tick();
          if(i>=0)raf.push(clock-prev);
          prev=clock;calls=triangles=0;
          const q=i>=0&&ext?gl.createQuery():null;
          if(q)gl.beginQuery(ext.TIME_ELAPSED_EXT,q);
          const start=performance.now();
          a.render(shot);
          if(i>=0)cpu.push(performance.now()-start);
          if(q){gl.endQuery(ext.TIME_ELAPSED_EXT);queue.push(q)}
          collect();
        }
        gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
        for(let i=0;i<30&&queue.length;i++){await tick();collect()}
        for(const restore of reset)restore();
        ways.update=full;
        row[mode]={calls,triangles,frame:stats(raf),submit:stats(cpu),logic:stats(logic),gpu:stats(gpu),glError:gl.getError()};
      }
    }
    return result;
  },opts);
  if(path)await writeFile(path,JSON.stringify({opts,data,errors},null,2));
  console.log(data.gpu,data.width,data.height,data.creation);
  for(const [id,row] of Object.entries(data))if(row?.all)
    console.log(id,...Object.entries(row).map(([mode,r])=>[mode,r.calls,r.triangles,r.gpu?.p50,r.gpu?.p95,r.frame.p50,r.frame.p95].join(' ')));
}finally{await browser.close()}
if(errors.length)throw Error(errors.join('\n'));
