// Paired sill timing, same positions and BRDF in the unfiltered path.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {createInterface} from 'node:readline/promises';
import {launch} from '../../tests/browser.mjs';

const url=process.env.WORLD_URL||'http://127.0.0.1:5178/';
const out=resolve(process.argv[2]||'../work/threshold/timing');
const touch=process.env.TOUCH==='1';
const pairs=Number(process.env.COUNT||32);
const profile=touch?'touch':'desktop';
const views=['bed','standing','close'];
const {page,browser,errors}=await launch({url:null,touch,width:touch?390:1920,height:touch?844:1080,dpr:touch?2:1});

function setup(){
  const {renderer:r,camera,settings,user,view,time,home}=window.app;
  const gl=r.getContext(),ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');
  settings.adaptive=false;
  settings.freeze=false;
  settings.reduce=false;
  app.display.resize();
  time.meter=true;
  time.snap=true;
  const variants=[];
  const meshes=[];
  let recording=null,active=null;
  home.room.traverse(o=>{
    if(!o.isMesh||!o.material?.isMeshStandardMaterial)return;
    const m=o.material;
    const modes=m.customProgramCacheKey();
    if(!modes.includes('-sill')||!modes.includes('-room-light-0'))return;
    const id=m.name;
    meshes.push({id,vertices:o.geometry.attributes.position.count,faces:o.geometry.index.count/3});
    const off=m.clone();
    off.customProgramCacheKey=()=>modes.replace('-room-light-0','-plain-track-');
    off.onBeforeCompile=function(shader,renderer){
      m.onBeforeCompile.call(this,shader,renderer);
      if(shader.uniforms.trackLiner)throw Error('Control is still filtered');
    };
    variants.push({o,on:m,off});
    const start=o.onBeforeRender,end=o.onAfterRender;
    o.onBeforeRender=function(...args){
      start.apply(this,args);
      if(!recording||args[2]!==camera||args[4]!==o.material)return;
      if(active)throw Error('Nested GPU interval');
      const query=gl.createQuery();
      gl.beginQuery(ext.TIME_ELAPSED_EXT,query);
      active=o;
      recording.push({id,query});
    };
    o.onAfterRender=function(...args){
      if(active===o){
        gl.endQuery(ext.TIME_ELAPSED_EXT);
        active=null;
      }
      end.apply(this,args);
    };
  });
  if(variants.length!==3)throw Error('Expected upper and lower metallic finishes and the seal');
  function pose(label){
    if(label==='bed')user.reset();
    else{
      const [x,y,z,a,b,c]=label==='standing'?
        [-1.537,1.608,.915,-.302,.846,-3.846]:[-.348,.105,-3.316,-.079,.024,-3.765];
      user.pose([x,54,z],Math.atan2(x-a,z-c),Math.atan2(b-y,Math.hypot(a-x,c-z)),y);
    }
    user.align(0,true);
    time.choose(6.3,0);
    time.snap=true;
  }
  function draw(on,jobs){
    for(const {o,on:live,off} of variants)o.material=on?live:off;
    recording=jobs;
    app.draw(0);
    recording=null;
  }
  app.timingPose=pose;
  app.timingRender=draw;
  app.takePair=async(label,n)=>{
    pose(label);
    for(const mode of [1,1,0,0,0,1,0,1])draw(mode,null);
    gl.finish();
    gl.getParameter(ext.GPU_DISJOINT_EXT);
    const list=[];
    for(let i=0;i<n;i++)for(const mode of (i&1)?[1,0]:[0,1]){
      const entries=[];
      draw(mode,entries);
      list.push({i,mode,entries});
    }
    gl.finish();
    const missing=()=>list.some(f=>f.entries.some(e=>!gl.getQueryParameter(e.query,gl.QUERY_RESULT_AVAILABLE)));
    for(let k=0;k<240&&missing();k++)await new Promise(resolve=>requestAnimationFrame(resolve));
    if(missing())throw Error('Timer unavailable');
    const result={};
    for(const {i,mode,entries} of list){
      if(entries.length===0)throw Error('Empty pass');
      for(const {id,query} of entries){
        result[id]??=[[],[]];
        if(result[id][mode].length!==i)throw Error('Inconsistent culling');
        result[id][mode].push(1.e-6*gl.getQueryParameter(query,gl.QUERY_RESULT));
        gl.deleteQuery(query);
      }
    }
    if(active||gl.getParameter(ext.GPU_DISJOINT_EXT)||gl.getError()!==gl.NO_ERROR)throw Error('Invalid GPU measurements');
    draw(1,null);
    return result;
  };
  pose('bed');
  for(const mode of [0,1,0,1])draw(mode,null);
  const samplers=[];
  const types=new Set([gl.SAMPLER_2D,gl.SAMPLER_3D,gl.SAMPLER_CUBE,gl.SAMPLER_2D_ARRAY,gl.SAMPLER_2D_SHADOW]);
  for(const {program:p} of r.info.programs){
    if(!gl.getUniformLocation(p,'trackLiner'))continue;
    const names=[];
    for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){
      const u=gl.getActiveUniform(p,i);
      if(types.has(u.type))names.push(...Array(u.size).fill(u.name));
    }
    samplers.push(names);
  }
  const d=gl.getExtension('WEBGL_debug_renderer_info');
  return {hash:app.indirect.hash,stale:!!app.indirect.stale,meshes,samplers,
    width:view.target.width,height:view.target.height,gl:gl.getError(),timer:!!ext,
    renderer:d?gl.getParameter(d.UNMASKED_RENDERER_WEBGL):''};
}

const median=values=>{
  const a=values.toSorted((x,y)=>x-y);
  const m=a.length>>1;
  return a.length%2?a[m]:(a[m]+a[m-1])*.5;
};

try{
  await mkdir(out,{recursive:true});
  await page.goto(new URL('/?freeze&q='+(touch?0:2),url).href,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.app||document.querySelector(".problem"),null,{timeout:120000});
  const meta=await page.evaluate(setup);
  console.log(profile,meta);
  assert.equal(meta.gl,0);
  assert.equal(meta.stale,false);
  assert.ok(meta.samplers.length>=2&&meta.samplers.every(a=>a.length<=13));
  assert.deepEqual(errors,[]);
  if(process.env.PICTURES){
    for(const view of views)for(const mode of [0,1]){
      const data=await page.evaluate(([id,on])=>{
        app.timingPose(id);
        app.timingRender(on,null);
        app.timingRender(on,null);
        return app.renderer.domElement.toDataURL().split(',')[1];
      },[view,mode]);
      await writeFile(resolve(out,profile+'-'+view+'-'+mode+'.png'),Buffer.from(data,'base64'));
    }
  }
  const results={meta,pairs,samples:{},medians:{}};
  if(pairs>0){
    assert.ok(meta.timer);
    if(process.env.HOLD){
      const reader=createInterface({input:process.stdin,output:process.stdout});
      await reader.question('Ready. Press Enter for paired measurements. ');
      reader.close();
    }
    for(const label of views){
      const rows=await page.evaluate(([view,n])=>app.takePair(view,n),[label,pairs]);
      results.samples[label]=rows;results.medians[label]={};
      const total=[0,1].map(mode=>Array.from({length:pairs},(_,i)=>Object.values(rows).reduce((s,m)=>s+m[mode][i],0)));
      const medians=[median(total[0]),median(total[1]),median(total[1].map((value,i)=>value-total[0][i]))];
      console.log(label,'total',...medians.map(v=>v.toFixed(6)));
      results.medians[label].total=medians;
      for(const [id,[a,b]] of Object.entries(rows)){
        const values=[median(a),median(b),median(b.map((x,i)=>x-a[i]))];
        results.medians[label][id]=values;
        console.log(label,id,...values.map(v=>v.toFixed(6)));
      }
    }
  }
  assert.deepEqual(errors,[]);
  await writeFile(resolve(out,profile+'.json'),JSON.stringify(results,null,2));
}finally{await browser.close()}
