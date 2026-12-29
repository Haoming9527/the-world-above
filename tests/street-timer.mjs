// Instrument a warm, normally updating world. Time whole frames and
// stretches of related submissions in alternating frames. Per-pass
// timings include any state changes between the grouped submissions.
// Timers interrupt batching. Do not estimate frame rate with this script.
import {launch} from './browser.mjs';
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
const config=JSON.parse(process.argv[2]||'{}');
const {touch=false,width=touch?390:1920,height=touch?844:1080,q=touch?0:2,frames=16,views={
 "loggia": {
  "pose": [
   [
    -0.19952,
    53.9905,
    -4.72858
   ],
   -0.07403146,
   0.17561771
  ],
  "hour": 6.30142,
  "elapsed": 6.74166
 },
 "amber": {
  "pose": [
   [
    -158,
    0.004999999999999893,
    -335.41
   ],
   -1.8994675178430243,
   -0.12295067701723757
  ],
  "hour": 16.73
 },
 "market": {
  "pose": [
   [
    208,
    null,
    -324
   ],
   0.35299038782691045,
   -0.092
  ],
  "hour": 8.5
 },
 "veranda": {
  "pose": [
   [
    -179.52,
    null,
    -341.985
   ],
   0.4946111611837871,
   -0.015
  ],
  "hour": 6.523
 },
 "doorstep": {
  "pose": [
   [
    8.66,
    0.119,
    -14.55
   ],
   0.76,
   -0.048
  ],
  "hour": 7.4
 },
 "morning": {
  "pose": [
   [
    2,
    0.119,
    -125.5
   ],
   0.046,
   0.132
  ],
  "hour": 7.91
 },
 "wheat": {
  "pose": [
   [
    3478,
    16.05,
    -3070
   ],
   -0.27,
   -0.17
  ],
  "hour": 11.34
 }
}}=config;
const {browser,page,errors}=await launch({width,height,touch,dpr:touch?2:1,unlimited:true,
 url:(process.env.WORLD_URL||'http://127.0.0.1:5178/')+'?freeze&q='+q});
try{
 const data=await page.evaluate(async({views,frames})=>{
   const {settings,user:u,home,time:t,renderer:r,display,scene,camera,step,land,herbs}=app;
   const gl=r.getContext(),ex=gl.getExtension('EXT_disjoint_timer_query_webgl2');
   if(!ex)throw Error('Timer extension missing');
   const original=r.renderBufferDirect,render=r.render,shadow=r.shadowMap.render;
   const pending=[];
   const tick=()=>new Promise(requestAnimationFrame);
   const samples={},ids=new WeakMap();
   let row=null,current=null,coarse=false,depth=0;
   settings.freeze=false;settings.adaptive=false;settings.reduce=false;
   display.resize();t.meter=true;t.rate=1;home.state.slide=1;
   function close(){
     if(!current)return;
     gl.endQuery(ex.TIME_ELAPSED_EXT);pending.push(current);current=null;
   }
   function enter(id){
     if(current?.id===id)return;
     close();
     const q=gl.createQuery();
     current={q,id,row};gl.beginQuery(ex.TIME_ELAPSED_EXT,q);
   }
   function read(){
     if(gl.getParameter(ex.GPU_DISJOINT_EXT))throw Error('Invalid clock sample');
     while(pending.length&&gl.getQueryParameter(pending[0].q,gl.QUERY_RESULT_AVAILABLE)){
       const {row:frame,q,id}=pending.shift();
       frame.time[id]=(frame.time[id]||0)+gl.getQueryParameter(q,gl.QUERY_RESULT)*.000001;
       gl.deleteQuery(q);
     }
   }
   function screen(m){
     if(m.name)return m.name;
     const v=m.uniforms;
     return v?.uCount?'contact':v?.uOld?'meter':v?.uWhite?'display':
       v?.uUpper||v?.uSource?'halation':'screen';
   }
   function name(mesh){
     let n=ids.get(mesh);
     if(n)return n;
     let root=mesh;
     while(root.parent&&root.parent!==scene)root=root.parent;
     if(root===home.room)n='apartment';
     else if(root===land.ground.group)n='soil';
     else if(root===land.city.group)n='town';
     else if(root===herbs.group)n='understory';
     else if(root===land.ceiling.sky)n='mechanism';
     else if(root.isScene||!root.parent)n='composite';
     else n=root.name||'other';
     ids.set(mesh,n);
     return n;
   }
   r.render=function(){
     if(!row||coarse)return render.apply(this,arguments);
     close();
     try{return render.apply(this,arguments)}finally{close()}
   };
   r.shadowMap.render=function(){
     depth++;
     try{return shadow.apply(this,arguments)}finally{depth--}
   };
   r.renderBufferDirect=function(c,s,g,m,o){
     if(row&&!coarse){
       const key=depth?'sun map':c===camera?name(o):c.isOrthographicCamera?screen(m):s===scene?'reflection':'offscreen';
       enter(key);
       const count=row.count[key]??={draws:0,triangles:0};
       count.draws++;
       const instances=g.isInstancedBufferGeometry?g.instanceCount:o.isInstancedMesh?o.count:1;
       count.triangles+=Math.round((g.index?.count??g.attributes.position?.count??0)*instances/3);
       if(row.one){
         const label=key+' > '+(m?.name||o.name||'(unnamed)');
         row.one[label]=(row.one[label]||0)+1;
       }
     }
     return original.apply(this,arguments);
   };
   for(const [label,{pose,hour,elapsed=17}] of Object.entries(views)){
     const [p,yaw,pitch]=pose;
     if(p[1]===null)p[1]=land.height(p[0],p[2]);
     u.pose(p,yaw,pitch);t.elapsed=elapsed;t.choose(hour,0);t.snap=true;
     step(1/60);t.snap=false;
     const rows=[],audit={};
     for(let i=-10;i<2*frames;i++){
       coarse=i%2===0;
       if(i>=0){
         row={time:{},count:{},coarse};
         if(i===1)row.one=audit;
         if(coarse)enter('frame');
       }
       const st=performance.now();
       step(1/60);
       if(row){
         row.cpu=performance.now()-st;
         row.draws=r.info.render.calls;
         close();rows.push(row);row=null;
       }
       if(i%2){await tick();read()}
     }
     gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
     for(let i=0;i<128&&pending.length;i++){await tick();read()}
     const error=gl.getError(); if(pending.length||error||gl.isContextLost())throw Error('Failed timing '+label+' '+pending.length+' '+error+' lost '+gl.isContextLost());
     const rounded=v=>Number(v.toFixed(3));
     const stat=v=>{
       v.sort((x,y)=>x-y);
       return [.25,.5,.9].map(p=>rounded(v[Math.floor(p*v.length)]));
     };
     const refs=rows.filter(s=>s.coarse),parts=rows.filter(s=>!s.coarse);
     const keys=[...new Set(parts.flatMap(s=>Object.keys(s.time)))];
     const timed=Object.fromEntries(keys.map(k=>[k,stat(parts.map(s=>s.time[k]||0))]));
     const top=keys.sort((a,b)=>timed[b][1]-timed[a][1]).slice(0,9).map(k=>[k,timed[k][1],parts[0].count[k]?.draws]);
     const summary={gpu:stat(refs.map(s=>s.time.frame)),cpu:stat(refs.map(s=>s.cpu)),top};
     samples[label]={summary,timed,rows,foot:u.p.toArray(),requested:p,hour,eye:camera.position.toArray(),age:t.elapsed};
   }
   r.render=render;r.shadowMap.render=shadow;r.renderBufferDirect=original;
   return {size:[app.canvas.width,app.canvas.height],settings,samples};
 },{views,frames});
 assert.deepEqual(errors,[]);
 for(const [id,s] of Object.entries(data.samples))console.log(id,JSON.stringify(s.summary));
 if(process.argv[3])await writeFile(process.argv[3],JSON.stringify(data));
}finally{await browser.close()}

