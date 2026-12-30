import {launch} from '../../tests/browser.mjs';
import {chooseGrade} from './grade-cost.mjs';
import {writeFile} from 'node:fs/promises';
import {strict as assert} from 'node:assert';

const q=Number(process.env.Q??2),touch=q===0;
const base=process.env.WORLD_URL||'http://127.0.0.1:5178/';
const measureGrade=process.env.COVERAGE==='1';
const url=base+'?q='+q+'&freeze';
const {browser,page,errors}=await launch({unlimited:true,width:touch?896:1702,height:touch?512:1080,touch,url:measureGrade?null:url});
try{
  if(measureGrade)await chooseGrade(page,url);
  const result=await page.evaluate(async ([n,grade])=>{
    const {renderer,camera,shadows,land,time,user,view,actions,draw}=app;
    // Compare alternate shading on exactly the same terrain batches.
    window.app.portals.hills.split=false;
    const gl=renderer.getContext(),ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');
    if(!ext)throw Error('No WebGL2 timer queries');
    app.settings.adaptive=false;
    time.snap=time.meter=true;time.rate=0;
    view.emulsion.enabled=false;
    const next=()=>new Promise(requestAnimationFrame);
    const stock=land.ground.parts.map(({mesh})=>mesh.material);
    const control=stock.map(material=>{
      const m=new material.constructor({name:'Without piers',
        uniforms:material.uniforms,defines:material.defines,vertexShader:material.vertexShader,
        fragmentShader:material.fragmentShader.replace('vec2 pier=pierVisibility(vP,incident,loc);','vec2 pier=vec2(1.);')});
      if(m.fragmentShader===material.fragmentShader)throw Error('Missing lighting anchor');
      return m;
    });
    const {group,casters}=land.ceiling.supports;
    const quantiles=a=>{
      const b=[...a].sort((a,b)=>a-b);
      return [.1,.5,.9].map(q=>{
        const t=(b.length-1)*q,lo=Math.floor(t),hi=Math.ceil(t);
        return +(b[lo]+(t-lo)*(b[hi]-b[lo])).toFixed(3);
      });
    };
    const pending=[],report=[];
    function poll(){
      if(!pending.length)return;
      const bad=gl.getParameter(ext.GPU_DISJOINT_EXT);
      while(pending.length&&gl.getQueryParameter(pending[0].query,gl.QUERY_RESULT_AVAILABLE)){
        const {query,result}=pending.shift();
        if(!bad)result.gpu=gl.getQueryParameter(query,gl.QUERY_RESULT)*1e-6;
        gl.deleteQuery(query);
      }
    }
    const views=[
      ['window',[.245,54,-4.866],-.031,.145,6.3],
      ['level',[3984.2385965949,35.91,-7871],-1.0468445143,.190003288,11.7],
      ['scope',[1.65,54,-4.638],0,0,11.7]
    ];
    for(const [name,pose,yaw,pitch,hour] of views){
      user.pose(pose,yaw,pitch);user.align(0,true);
      if(name==='scope'){actions.use(actions.all.get('egret'));actions.frame(.64,58)}
      time.choose(hour,0);actions.frame(.08,58);
      for(let i=0;i<4;i++)draw(0);
      await next();
      const visible=group.children.map(m=>m.visible);
      function mode(k){
        group.visible=k>0;
        for(const caster of casters)caster.visible=k>0;
        group.children.forEach((m,i)=>m.visible=k>0&&visible[i]);
        land.ground.parts.forEach(({mesh},i)=>mesh.material=(k===2?stock:control)[i]);
      }
      const jobs=[['frame',[0,1,2]],['depth',[0,2]]];
      if(grade)jobs.push(['grade',[0,1,2]]);
      for(const [tag,modes] of jobs){
        if(tag==='depth'&&name==='scope')continue;
        const batch=[];
        const run=tag==='depth'?()=>shadows.update(camera,true):()=>draw(0);
        for(let i=-3;i<n;i++){
          const sample=[];
          if(i>=0)batch.push(sample);
          const order=i%2?[...modes].reverse():modes;
          for(const k of order){
            if(tag==='grade'){
              window.gradeMode=k;
              land.ground.updateLOD(camera.position,true);
            }else mode(k);
            const row=sample[k]={};
            const query=i>=0?gl.createQuery():null;
            if(query)gl.beginQuery(ext.TIME_ELAPSED_EXT,query);
            renderer.info.reset();
            const start=performance.now();
            run();
            row.cpu=performance.now()-start;
            row.calls=renderer.info.render.calls;
            row.triangles=renderer.info.render.triangles;
            if(query){gl.endQuery(ext.TIME_ELAPSED_EXT);pending.push({query,result:row})}
          }
          await next();poll();
        }
        gl.flush();
        for(let i=0;pending.length&&i<700;i++){await new Promise(r=>setTimeout(r,4));poll()}
        if(pending.length)throw Error('GPU query timeout');
        const samples=batch.filter(set=>modes.every(k=>set[k]?.gpu>0));
        if(samples.length<n*.6)throw Error('Too few valid timer queries');
        const measure=fn=>quantiles(samples.map(fn));
        // Reverse each pair to cancel first-draw bias. Include medians of
        // both raw observations and the means of adjacent ABBA trials.
        const balanced=fn=>{
          const obs=[];
          for(let i=1;i<batch.length;i+=2){
            if(samples.includes(batch[i-1])&&samples.includes(batch[i]))
              obs.push(.5*(fn(batch[i-1])+fn(batch[i])));
          }
          return obs.length?quantiles(obs):null;
        };
        report.push({name,tag,count:samples.length,
          paired:balanced(s=>s[2].gpu-s[0].gpu),
          partial:balanced(s=>s[1]?s[1].gpu-s[0].gpu:0),
          without:measure(s=>s[0].gpu),with:measure(s=>s[2].gpu),
          delta:measure(s=>s[2].gpu-s[0].gpu),
          terrain:tag==='frame'?measure(s=>s[2].gpu-s[1].gpu):undefined,
          geometry:tag==='frame'?measure(s=>s[1].gpu-s[0].gpu):undefined,
          low:tag==='grade'?measure(s=>s[1].gpu-s[0].gpu):undefined,
          lowTriangles:tag==='grade'?measure(s=>s[1].triangles-s[0].triangles)[1]:undefined,
          submit:measure(s=>s[2].cpu-s[0].cpu),
          additionalCalls:measure(s=>s[2].calls-s[0].calls)[1],
          additionalTriangles:measure(s=>s[2].triangles-s[0].triangles)[1]});
        if(tag==='grade'){
          const tris=measure(s=>s[2].triangles-s[0].triangles)[1];
          if(!(tris>0))throw Error('No change in surface tessellation');
          delete window.gradeMode;
          land.ground.updateLOD(camera.position,true);
        }
        mode(2);
      }
    }
    const dbg=gl.getExtension('WEBGL_debug_renderer_info');
    const device=dbg?gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
    return {device,gl:gl.getError(),size:[view.target.width,view.target.height],report};
  },[Number(process.env.N??14),measureGrade]);
  assert.equal(errors.length,0,errors.join('\n'));
  assert.equal(result.gl,0);
  if(process.argv[2])await writeFile(process.argv[2],JSON.stringify(result,null,2));
  console.log(JSON.stringify(result));
}finally{await browser.close()}

