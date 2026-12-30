// Query only the affected rigid draws of the main camera. Compile a second
// program without any pile and slope, preserving room lights and furniture.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {launch} from '../../tests/browser.mjs';

const dir=resolve(process.argv[2]||'../work/joinery');
const base=process.env.WORLD_URL||'http://127.0.0.1:5178/';
const touch=!!process.env.TOUCH;
const count=+(process.env.PAIRS||'32');
assert(count>=3&&count<=200);
await mkdir(dir,{recursive:true});
const url=new URL('?freeze&q='+(touch?0:2),base).href;
const {page,browser,errors}=await launch({url,width:touch?390:1920,height:touch?844:1080,dpr:touch?2:1,touch});
try{
  const records=await page.evaluate(async count=>{
    const {camera,renderer:r,user,home,time}=app;
    const gl=r.getContext(),ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');
    if(!ext)throw Error('Device lacks elapsed draw queries');
    app.settings.freeze=false;app.settings.adaptive=false;app.settings.reduce=false;
    time.freeze=true;time.meter=false;app.display.resize();
    user.reset();user.align(0,true);app.draw(0);
    // A portrait wake normally misses the chair. Warm its programs and
    // time a turn towards it from the same side of the bed.
    user.pose([-1.663,54,1.544],-.83,-.2,1.605);user.align(0,true);app.draw(0);
    user.pose([2.926,54,-1.405],-1.186,-.72,1.45);user.align(0,true);app.draw(0);
    user.reset();user.align(0,true);app.draw(0);
    const draws=[];
    let collector=null;
    home.room.traverse(mesh=>{
      if(!mesh.isMesh||!r.properties.get(mesh.material).uniforms?.uCarded)return;
      const live=mesh.material,prior=live.clone();
      prior.customProgramCacheKey=()=>live.customProgramCacheKey()+'-bare';
      prior.onBeforeCompile=function(s,renderer){
        s.defines={...s.defines,UNTREATED:1};
        live.onBeforeCompile.call(this,s,renderer);
        if(s.uniforms.uSlopeGain||s.uniforms.uCarded)throw Error('Control failed');
      };
      const index=draws.length;
      draws.push({mesh,live,prior});
      const start=mesh.onBeforeRender,end=mesh.onAfterRender;
      let q;
      mesh.onBeforeRender=function(...args){
        start.apply(this,args);
        if(!collector||args[2]!==camera||args[4]!==mesh.material)return;
        if(collector[index])throw Error('Multiple main camera draws');
        collector[index]=q=gl.createQuery();
        gl.beginQuery(ext.TIME_ELAPSED_EXT,q);
      };
      mesh.onAfterRender=function(...args){
        if(q&&args[2]===camera&&args[4]===mesh.material){
          gl.endQuery(ext.TIME_ELAPSED_EXT);q=null;
        }
        end.apply(this,args);
      };
    });
    function render(value,queries=null){
      for(const p of draws)p.mesh.material=value?p.live:p.prior;
      collector=queries;app.draw(0);collector=null;
    }
    const records={draws:draws.map(p=>p.mesh.name),width:r.domElement.width,height:r.domElement.height};
    for(const site of ['wake','reach']){
      if(site==='wake'&&camera.aspect<1)user.pose([-1.663,54,1.544],-.83,-.2,1.605);
      if(site==='reach')user.pose([1.721,54,-1.777],-.943,-.291,1.043);
      user.align(0,true);
      time.hour=site==='wake'?6.3:7.03;
      for(const v of [0,1,1,0,1,0,0,1])render(v);
      gl.finish();gl.getParameter(ext.GPU_DISJOINT_EXT);
      const jobs=[];
      for(let i=0;i<count;i++){
        for(const v of i%2?[1,0]:[0,1]){
          const q=[];
          render(v,q);
          if(!q.length)throw Error('No upholstery draws in view');
          jobs.push({v,q});
        }
      }
      const ready=q=>!q||gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE);
      gl.finish();
      for(let i=0;i<300&&!jobs.every(job=>job.q.every(ready));i++)await new Promise(requestAnimationFrame);
      const times=[[],[]];
      for(const {v,q} of jobs){
        times[v].push(draws.map((_,i)=>{
          if(!q[i])return 0;
          if(!ready(q[i]))throw Error('Unfinished timer');
          const ms=gl.getQueryParameter(q[i],gl.QUERY_RESULT)*1.e-6;
          gl.deleteQuery(q[i]);return ms;
        }));
      }
      if(gl.getError()||gl.getParameter(ext.GPU_DISJOINT_EXT))throw Error('Invalid timer');
      records[site]=times;
    }
    return records;
  },count);
  const stats=values=>{
    const s=values.slice().sort((a,b)=>a-b);
    return [.1,.5,.9].map(q=>Math.round(s[Math.floor((s.length-1)*q)]*1e5)/1e5);
  };
  assert.deepEqual(errors.slice(0,4),[]);
  assert.equal(records.draws.length,4);
  console.log('Draw sequence',records.draws,records.width,records.height);
  for(const site of ['wake','reach']){
    const [a,b]=records[site].map(rows=>rows.map(t=>t.reduce((x,y)=>x+y,0)));
    assert(a.length===count&&b.length===count&&a.every(t=>t>0)&&b.every(t=>t>0));
    console.log(site,'ms p10/p50/p90, prior / pile / paired delta',
      stats(a),stats(b),stats(b.map((t,i)=>t-a[i])));
  }
  await writeFile(resolve(dir,touch?'time-compact.json':'time.json'),JSON.stringify(records));
}finally{await browser.close()}
