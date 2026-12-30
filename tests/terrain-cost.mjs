import {revisions,shoreline,motion,terrainTiming} from './soil-fixtures.mjs';
import {launch} from './browser.mjs';
import {preview} from 'vite';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
const config=JSON.parse(process.argv[2]||'{}'),output=process.argv[3];
const {width=1920,height=1080,q=2,frames=24,touch=false,views=config.cull?terrainTiming:config.all?motion:shoreline,kinds=config.cull?['uncut','base']:['base','dual','field','shadows','banks','crop','forest']}=config;
const versions=await revisions(config.against);
const server=process.env.DIST?await preview({configFile:false,build:{outDir:resolve(process.env.DIST)},preview:{host:'127.0.0.1',port:0,open:false}}):null;
if(server)process.env.WORLD_URL='http://127.0.0.1:'+server.httpServer.address().port+'/';
const {page,browser,errors}=await launch({width,height,touch,dpr:touch?2:1,url:(process.env.WORLD_URL||'http://127.0.0.1:5178/')+'?q='+q+'&freeze',unlimited:true});
try{
const data=await page.evaluate(async({frames,views,kinds,versions})=>{
  const {renderer:r,land:l,user:u,time:t,camera:c,draw}=app;
  const ground=l.ground,gl=r.getContext(),ex=gl.getExtension('EXT_disjoint_timer_query_webgl2');
  if(!ex)throw Error('GPU timers unavailable');
  const tick=()=>new Promise(requestAnimationFrame),samples={},queue=[],modes={},mains=ground.parts.map(p=>p.mesh.material);
  const now=time=>time.toFixed(3);
  // Keep every other pass intact. Time the original draws and the
  // hypothetical variants at the same point in the opaque sequence.
  function variant(mat,func,label){
    const m=new mat.constructor({uniforms:mat.uniforms,defines:mat.defines,vertexShader:mat.vertexShader});
    m.name+=' '+label;
    m.fragmentShader=func(mat.fragmentShader);
    return m;
  }
  const depth=ground.parts.map(({g,mesh},i)=>{
    const m=variant(mains[i],()=>`#include <logdepthbuf_pars_fragment>
      void main(){
        #include <logdepthbuf_fragment>
        gl_FragColor=vec4(0.);
      }`,'depth');
    m.colorWrite=false;
    const o=new mesh.constructor(g,m);
    o.frustumCulled=false;o.renderOrder=26;o.name='Soil depth'+i;
    ground.group.add(o);o.visible=false;return o;
  });
  const lens=app.portals.hills;
  const apply=lens.apply,partition=lens.split&&kinds.includes('shared');
  let crop=true;
  lens.apply=()=>{if(crop)apply()};
  const omission={
    field:s=>s.replace('base=silt(','if(false)base=silt('),
    shadows:s=>s.replace(/float light=solarAccess.*?;/,'float light=1.;'),
    forest:s=>s.replace(/vec2 shelter=forestVisibility.*?;/,'vec2 shelter=vec2(1.);'),
    banks:s=>s.replace('base=shoreSurface(','if(false)base=shoreSurface('),
    crop:s=>s.replace('base=cultivated(','if(false)base=cultivated(')
  };
  for(const id of kinds){
    if(id==='base'||id==='dual'||id==='uncut'||id==='shared'){modes[id]=mains;continue}
    const change=versions[id];
    if(!change&&!omission[id])throw Error('Missing variant '+id);
    modes[id]=mains.map(m=>variant(m,change?s=>{
      if(!s.includes(versions.base.groundSkin)||!s.includes(versions.base.cropsGLSL))throw Error('Ground sampler text mismatch');
      return s.replace(versions.base.groundSkin,change.groundSkin).replace(versions.base.cropsGLSL,change.cropsGLSL);
    }:omission[id],id));
  }
  function select(key){
    crop=key!=='uncut';lens.split=partition&&key!=='shared';
    for(const [i,{mesh}] of ground.parts.entries()){
      depth[i].visible=key==='dual';
      mesh.material=modes[key][i];
    }
  }
  const orig=r.renderBufferDirect;
  const collect=()=>{
    if(gl.getParameter(ex.GPU_DISJOINT_EXT))throw Error('Disjoint timing');
    while(queue.length&&gl.getQueryParameter(queue[0].id,gl.QUERY_RESULT_AVAILABLE)){
      const {id,row}=queue.shift();row.gpu+=gl.getQueryParameter(id,gl.QUERY_RESULT)*1e-6;gl.deleteQuery(id);
    }
  };
  let row=null;
  r.renderBufferDirect=function(cam,scene,geo,mat,obj,group){
    if(!row||cam!==c||obj.parent!==ground.group)return orig.apply(this,arguments);
    row.count++;
    const id=gl.createQuery();queue.push({row,id});gl.beginQuery(ex.TIME_ELAPSED_EXT,id);
    try{return orig.apply(this,arguments)}finally{gl.endQuery(ex.TIME_ELAPSED_EXT)}
  };
  t.snap=false;t.meter=false;t.freeze=true;
  const pixel=new Uint8Array(4);
  for(const [name,stop] of Object.entries(views)){
    const logs={};
    for(const key of kinds)logs[key]=[];
    u.pose(...stop.pose);t.choose(stop.hour,0);t.elapsed=17;
    for(let i=-3;i<frames;i++){
      t.elapsed+=1/60;u.align(0,true);c.position.x+=(i%9)*.002;c.updateMatrixWorld(true);
      for(let j=0;j<kinds.length;j++){
        const key=kinds[(j*(i%2?-1:1)+Math.floor(i/2)+kinds.length*3)%kinds.length];select(key);
        row=i>=0?{gpu:0,count:0}:null;
        draw(0);
        if(row){
          row.submitted=crop?lens.count:ground.parts.reduce((a,p)=>a+p.g.instanceCount,0);
          row.triangles=r.info.render.triangles;
          logs[key].push(row);
        }row=null;
        if(j%4===1){await tick();collect()}
      }
    }
    gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
    for(let k=0;queue.length&&k<55;k++){await tick();collect()}
    if(queue.length)throw Error('Query timeout');
    const summary={};
    for(const [key,values] of Object.entries(logs)){
      const ordered=values.map(x=>x.gpu).sort((a,b)=>a-b);
      const at=n=>+now(ordered[Math.floor(n*ordered.length)]);
      summary[key]=[values[0].count,at(.25),at(.50),at(.90)];
    }
    samples[name]={summary,logs};
  }
  return {samples,error:gl.getError()};
},{frames,views,kinds,versions});
for(const [name,value] of Object.entries(data.samples))console.log(name,value.summary);
if(output)await writeFile(output,JSON.stringify({config,data,errors},null,2));
assert.equal(data.error,0);assert.deepEqual(errors,[]);
}finally{await browser.close();await server?.close()}
