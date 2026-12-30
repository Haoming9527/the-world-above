// Fixed exposure isolates timber from changes in the live meter. Capture
// the backlit doorway, a return over the sill, and the mounting point.
// The ordinary automatic exposure walk is exercised in tests/opening.mjs.
import {launch} from '../../tests/browser.mjs';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const display=[
  {eye:[-2.028,54.928,1.666],yaw:-.284,pitch:-.119,fov:57.79118661180094,
    ev:1.4512110726643597,hour:6.300111111111117,elapsed:2.0249999999999986,slide:.789},
  {eye:[-.8104943751742982,55.62327489737705,-3.5534759778170235],
    yaw:-.10804651362938694,pitch:.0999604157845343,fov:79,
    ev:1.2222529796232218,hour:6.301185185185136,elapsed:5.891666666666654,slide:.999996356492758}
];
const root=process.argv[2]||'../work/eaves';
const urls=process.env.WORLD_URL||'http://127.0.0.1:5178/';
const timer=Number(process.env.QUERY??24);
const targets=['bed','track','inside','edge','close','mount','reverse','evening'];
for(const touch of [true,false]){
 if(process.env.ONLY&&process.env.ONLY!==(touch?'touch':'desktop'))continue;
 const width=touch?390:1920,height=touch?844:1080,dpr=touch?2:1;
 const folder=root+'/'+(touch?'touch':'desktop');await mkdir(folder,{recursive:true});
 const {page,browser,errors}=await launch({url:urls+'?freeze&q='+(touch?0:2),width,height,dpr,touch});
 try{
 const meta=await page.evaluate(async()=>{
  const {user,camera,display,settings,time,view,renderer:r,draw,home,scene}=app;
  window.T=await import('/tests/engine.js');
  settings.freeze=false;settings.adaptive=false;settings.reduce=false;display.resize();
  time.meter=true;time.snap=true;user.reset();draw(0);time.snap=false;time.rate=1;
  const gl=r.getContext();window.glext=gl.getExtension('EXT_disjoint_timer_query_webgl2');
  window.surfs=[];
  home.room.traverse(o=>{
   if(!o.isMesh)return;const mat=o.material;
   if(mat.userData.surface==='exterior-oak')surfs.push(o);
  });
  const shaders=surfs.map(mesh=>{
    const {name,material:m}=mesh;
    const p=r.properties.get(m).currentProgram;
    const samplerTypes=[gl.SAMPLER_2D,gl.SAMPLER_2D_ARRAY,gl.SAMPLER_3D,gl.SAMPLER_CUBE,gl.SAMPLER_2D_SHADOW,gl.SAMPLER_CUBE_SHADOW];
    const slots=p?Array.from({length:gl.getProgramParameter(p.program,gl.ACTIVE_UNIFORMS)},(_,i)=>gl.getActiveUniform(p.program,i)).filter(x=>samplerTypes.includes(x.type)).reduce((n,q)=>n+q.size,0):null;
    return {name,attrs:p?Object.keys(p.getAttributes()).length:null,slots,vertices:mesh.geometry.userData.sourceVertices??mesh.geometry.attributes.position.count,
      triangles:Math.min(mesh.geometry.index.count,mesh.geometry.drawRange.count)/3};
  });
  return {width:r.domElement.width,height:r.domElement.height,hash:app.indirect.hash,stale:!!app.indirect.stale,gpu:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL??gl.RENDERER),shaders};
 });console.log(meta);assert.ok(meta.shaders.length===2&&!meta.stale);
 assert.ok(meta.shaders.every(p=>p.attrs>0&&p.attrs<=16&&p.slots>0&&p.slots<=16));
 assert.equal(meta.shaders.reduce((n,p)=>n+p.triangles,0),5508);
 const measurements={};
 for(const target of targets){
  if(process.env.SITES&&!process.env.SITES.split(',').includes(target))continue;
  const t=await page.evaluate(async({target,timer,display})=>{
    const {camera,renderer:r,time,user,view,home,draw,scene}=app;
    const gl=r.getContext();time.freeze=true;time.meter=false;
    const [bed,track]=display;const reference=target==='track'?track:bed;
    function look(eye,to,exposure=1.24,hour=6.301185185185136){
      const [x,y,z]=to.map((v,i)=>v-eye[i]);
      return {eye,yaw:Math.atan2(-x,-z),pitch:Math.atan2(y,Math.hypot(x,z)),ev:exposure,hour,elapsed:track.elapsed,slide:1};
    }
    const pose=({
      bed,track,
      inside:look([-.34,55.618,-2.49],[.95,56.8335,-4.965]),
      edge:look([-.81,55.632,-3.553],[-.65,56.8335,-4.935]),
      close:look([-.28,56.428,-4.618],[-.68,56.8335,-5.128]),
      mount:look([-1.965,56.534,-5.481],[-2.21,56.8335,-5.215]),
      reverse:look([.97,55.601,-6.06],[-1.17,56.8335,-4.59]),
      evening:look([.42,55.618,-4.19],[-.71,56.8335,-5.351],2.48,17.72)
    })[target];
    user.pose([pose.eye[0],54,pose.eye[2]],pose.yaw,pose.pitch,pose.eye[1]-54);
    camera.fov=reference.fov;camera.updateProjectionMatrix();
    time.hour=pose.hour;time.elapsed=pose.elapsed;view.u.uGain.value=2**pose.ev;
    home.state.slide=pose.slide;user.align(0,true);
    for(let it=0;it<4;it++)draw(0);
    const data=r.domElement.toDataURL('image/png').split(',')[1];
    const rec={target,eye:camera.position.toArray(),fov:camera.fov,ev:Math.log2(view.u.uGain.value),hour:time.hour,elapsed:time.elapsed,slide:home.state.slide,pitch:user.pitch,yaw:user.yaw};
    if(!timer||!['bed','track','close','edge'].includes(target))return {data,rec};
    const ext=glext;
    if(!ext)throw Error('Run with QUERY=0 on a browser without EXT_disjoint_timer_query_webgl2');
    const jobs=[];let slot=null;
    const cleanup=surfs.map(mesh=>{
     const start=mesh.onBeforeRender,end=mesh.onAfterRender;
     let q;
     mesh.onBeforeRender=function(...args){
       start.apply(this,args);
       if(!slot||args[2]!==camera||args[4]!==mesh.material)return;
       q=gl.createQuery();slot.push(q);gl.beginQuery(ext.TIME_ELAPSED_EXT,q);
     };
     mesh.onAfterRender=function(...args){
       if(q&&args[2]===camera&&args[4]===mesh.material){gl.endQuery(ext.TIME_ELAPSED_EXT);q=null}
       end.apply(this,args);
     };
     return ()=>{mesh.onBeforeRender=start;mesh.onAfterRender=end};
    });
    gl.finish();gl.getParameter(ext.GPU_DISJOINT_EXT);
    for(let i=0;i<timer;i++){slot=[];draw(0);jobs.push(slot);slot=null;}
    gl.finish();cleanup.forEach(f=>f());
    const ready=q=>gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE);
    for(let i=0;i<300&&!jobs.every(j=>j.every(ready));i++)await new Promise(requestAnimationFrame);
    const values=jobs.map(group=>group.reduce((sum,q)=>{
      if(!ready(q))throw Error('unfinished timer');
      const ms=gl.getQueryParameter(q,gl.QUERY_RESULT)*1e-6;
      gl.deleteQuery(q);return sum+ms;
    },0)).sort((a,b)=>a-b);
    if(gl.getError()||gl.getParameter(ext.GPU_DISJOINT_EXT))throw Error('timer disjoint');
    rec.ms=[.1,.5,.95].map(t=>values[Math.floor((values.length-1)*t)]);rec.timings=values;
    if(!gl.getExtension('EXT_color_buffer_float'))throw Error('floating point target unavailable');
    const w=r.domElement.width,h=r.domElement.height;
    const targetBuffer=new T.WebGLRenderTarget(w,h,{type:T.FloatType,depthBuffer:true});
    const pixels=new Float32Array(w*h*4);
    for(const mesh of surfs){
      if(!mesh.userData.meter){
        const mat=mesh.material.clone(),compile=mesh.material.onBeforeCompile,key=mesh.material.customProgramCacheKey();
        mat.customProgramCacheKey=()=>key+'-eaves-readback';
        mat.onBeforeCompile=function(s,r){
          compile.call(this,s,r);
          const i=s.fragmentShader.lastIndexOf('}');
          s.fragmentShader=s.fragmentShader.slice(0,i)+
            'vec3 yWeight=vec3(.2126,.7152,.0722);'+
            'gl_FragColor=vec4(material.roughness,dot(yWeight,reflectedLight.directSpecular+reflectedLight.indirectSpecular),'+
            'dot(yWeight,reflectedLight.directDiffuse+reflectedLight.indirectDiffuse),'+
            'localPos.y<56.8337?-13.:0.);}';
        };
        mesh.userData.meter=mat;
      }
      mesh.userData.live=mesh.material;mesh.material=mesh.userData.meter;
    }
    const previous=r.getRenderTarget();r.setRenderTarget(targetBuffer);r.clear();r.render(scene,camera);
    r.readRenderTargetPixels(targetBuffer,0,0,w,h,pixels);
    let sum=0,squares=0,count=0,specular=0,diffuse=0,low=1,high=0,squaresS=0;
    for(let i=0;i<pixels.length;i+=4){
      if(pixels[i+3]!==-13)continue;
      count++;sum+=pixels[i];squares+=pixels[i]**2;low=Math.min(low,pixels[i]);high=Math.max(high,pixels[i]);
      specular+=pixels[i+1];diffuse+=pixels[i+2];squaresS+=pixels[i+1]**2;
    }
    if(!count)throw Error('No visible timber');
    const mean=sum/count;
    rec.brdf={count,mean,sd:Math.sqrt(squares/count-mean**2),low,high,specular:specular/count,sdSpecular:Math.sqrt(squaresS/count-(specular/count)**2),diffuse:diffuse/count,specShare:specular/(specular+diffuse)};
    for(const mesh of surfs)mesh.material=mesh.userData.live;
    r.setRenderTarget(previous);targetBuffer.dispose();rec.gl=gl.getError();
    if(rec.gl!==0)throw Error('readback failed');
    return {data,rec};
  },{target,timer,display});
  console.log(t.rec.target,t.rec.eye,t.rec.ms,t.rec.brdf);
  await writeFile(folder+'/'+target+'.png',Buffer.from(t.data,'base64'));
  measurements[target]=t.rec;
 }
 await writeFile(folder+'/inspection.json',JSON.stringify({meta,measurements,errors},null,2));assert.deepEqual(errors,[]);
 }finally{await browser.close()}
}
