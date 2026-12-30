// Follow the waking walk in tests/wake.mjs. Capture the frame before
// touching the shaders. --raw repeats the housing draw in isolation and
// saves seven bottom-up planes of RGBA32F values (see docs/skyline.md).
// --motion follows the same walk and then looks across the river for
// 28 more frames without instrumenting the renderer.
import {mkdir,writeFile} from 'node:fs/promises';
import {launch} from '../../tests/browser.mjs';
import {gunzipSync} from 'node:zlib';
import {FloatType,NearestFilter} from 'three';
import assert from 'node:assert/strict';
import {estateRoutes} from './routes.mjs';
const base=process.env.WORLD_URL||'http://127.0.0.1:5178/';
const touch=process.argv.includes('--touch');
const motion=process.argv.includes('--motion');
const isolate=process.argv.includes('--raw');
assert.ok(!(motion&&isolate),'Run --motion and --raw on separate walks');
const setting=touch?{width:390,height:844,touch:true,dpr:2,q:0,hz:30}:{width:1920,height:1080,touch:false,dpr:1,q:2,hz:60};
const root=(process.env.OUT||'../private/estate/skyline')+'/'+(touch?'touch':'desktop');
await mkdir(root,{recursive:true});
const {page,browser,errors}=await launch({...setting,url:null});
try{
  await estateRoutes(page,{base,override:process.env.ESTATE_OVERRIDE});
  await page.goto(base+'?freeze&q='+setting.q,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!window.app,undefined,{timeout:60000});
  await page.evaluate(({hz})=>{
    const {settings:s,time:t,user,draw}=app;
    s.freeze=s.adaptive=s.reduce=false;app.display.resize();
    t.snap=t.meter=true;user.reset();draw(0);t.snap=false;t.rate=1;
    window.run=n=>{while(n-->0)app.step(1/hz)};
    run(.4*hz);
  },setting);
  if(touch){
    const c=await page.context().newCDPSession(page);
    for(const [type,y] of [['touchStart',614],['touchMove',564]])await c.send('Input.dispatchTouchEvent',{type,touchPoints:[{x:99,y,id:1,force:1}]});
  }else await page.keyboard.down('w');
  for(const s of (touch?[.36,.54,1.72,1.22]:[.36,.54,1.72,1.22,.89])){
    await page.evaluate(n=>{run(n);window.lastPNG=app.renderer.domElement.toDataURL().slice(22)},Math.round(s*setting.hz));
  }
  const pose=await page.evaluate(()=>{
    const {camera:c,view:v,user:p,time:t,renderer:r,home}=app,bytes=new Uint8Array(4),gl=r.getContext();
    r.readRenderTargetPixels(v.transport.meter,0,0,1,1,bytes);
    const debug=gl.getExtension('WEBGL_debug_renderer_info');
    return {eye:c.position.toArray(),p:p.p.toArray(),age:v.emulsion?.age,yaw:p.yaw,pitch:p.pitch,
      fov:c.fov,hour:t.hour,slide:home.state.slide,ev:(bytes[0]+bytes[1]/255)*8/255-3,elapsed:t.elapsed,
      w:r.domElement.width,h:r.domElement.height,camera:c.matrixWorld.toArray(),projection:c.projectionMatrix.toArray(),
      gpu:gl.getParameter(debug?debug.UNMASKED_RENDERER_WEBGL:gl.RENDERER),stats:app.land.city.pool.stats,
      data:window.lastPNG,gl:gl.getError()};
  });
  const {data,...view}=pose;
  console.log(view.gpu,view.eye,view.w,view.h,view.ev);
  assert.equal(view.age,touch?129:308);
  const stop=touch?[-.81049,55.62327,-3.55348]:[-.20286,55.59499,-4.72883];
  assert.ok(view.eye.every((v,i)=>Math.abs(v-stop[i])<.002),'The walk missed the inspection point');
  assert.equal(view.w,touch?499:1920);
  assert.equal(view.h,1080);
  assert.equal(pose.gl,0);
  if(motion){
    const trace=await page.evaluate(({hz,touch})=>{
      const {renderer:r,camera:c,canvas,user}=app;
      const [x,y,w,h]=touch?[0,460,499,245]:[270,445,1042,409];
      const gl=r.getContext();
      const frames=[];
      // Save the exact transform for each frame to follow the original
      // wall points as exposure, shadows and scene motion continue.
      for(let i=0;i<28;i++){
        user.look(.00034,.00011);
        app.step(1/hz);
        const m=c.projectionMatrix.clone().multiply(c.matrixWorldInverse).toArray();
        const bytes=new Uint8Array(w*h*4);
        gl.readPixels(x,canvas.height-y-h,w,h,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
        const light=new Uint8Array(w*h);
        for(let j=0;j<w*h;j++)light[j]=Math.round(.2126*bytes[4*j]+.7152*bytes[4*j+1]+.0722*bytes[4*j+2]);
        let s='';
        for(let k=0;k<light.length;k+=0x4000)s+=String.fromCharCode(...light.subarray(k,k+0x4000));
        frames.push({m,data:btoa(s)});
      }
      return {x,y,w,h,width:canvas.width,height:canvas.height,gl:gl.getError(),frames};
    },setting);
    assert.equal(trace.gl,0);
    trace.start=view;
    const buf=Buffer.concat(trace.frames.map(v=>Buffer.from(v.data,'base64')));
    for(const item of trace.frames)delete item.data;
    await writeFile(root+'/trace.bin',buf);
    await writeFile(root+'/trace.json',JSON.stringify(trace));
    console.log('Traced',trace.frames.length,'frames',buf.length);
  }else{
    await writeFile(root+'/view.png',Buffer.from(data,'base64'));
    await writeFile(root+'/view.json',JSON.stringify(view,null,2));
  }
  if(isolate){
    const result=await page.evaluate(async({touch,FloatType,NearestFilter})=>{
      const {renderer:r,land:{city},camera,canvas}=app;
      const [x,y,w,h]=touch?[0,494,499,170]:[308,493,946,326];
      const gl=r.getContext();
      // The live reversed depth format matters. The standard unsigned
      // 24-bit target can swap a mullion and its wall at these distances.
      const {depthTexture:depth}=app.view.target;
      const target=new app.view.target.constructor(canvas.width,canvas.height,{
        depthBuffer:true,depthTexture:new depth.constructor(canvas.width,canvas.height,depth.type),
        type:FloatType,minFilter:NearestFilter,magFilter:NearestFilter
      });
      const materials=new Set(),all=[];
      city.group.traverse(o=>{
        if(!o.isMesh)return;
        const m=o.material;
        if(!m.fragmentShader?.includes('float coarse='))o.visible=false;
        else materials.add(m);
      });
      const state={value:0};let changed=0;
      const audit='gl_FragColor=vec4(lightThroughAir(max(vec3(0.),col),vP),1.);';
      const uniforms=[...materials][0].uniforms;
      const light=Object.fromEntries(['uSkylight','uFlux','uAir','uMist','uHour','uNight','uTime','uAperture','uExtinction','sFoot'].map(k=>[k,uniforms[k].value?.toArray?.()??uniforms[k].value]));
      for(const m of materials){
        if(!m.fragmentShader.includes(audit))throw Error('Shader not found: '+m.name);
        m.uniforms.uTowerAudit=state;
        m.fragmentShader=m.fragmentShader.replace('void main(){','uniform int uTowerAudit;\nvoid main(){')
          .replace('float alpha=leaseRand(vec2(key,56.));','vec3 reflectCol=vec3(.0);vec4 narrow=vec4(-1.);\n  float alpha=leaseRand(vec2(key,56.));')
          .replace('float footprint=max(b.x,b.y);','float footprint=max(b.x,b.y);\n    narrow=vec4(b,coarse,mean);')
          .replace('col+=glass*fr*reflected;','reflectCol=glass*fr*reflected;col+=reflectCol;')
          .replace(audit,[
            'if(uTowerAudit==0)gl_FragColor=vec4(int(vReflect.z+.5)-1,kind,vInfo2.z,dist);',
            'if(uTowerAudit==1)gl_FragColor=narrow;',
            'if(uTowerAudit==2)gl_FragColor=vec4(col,glass);',
            'if(uTowerAudit==3)gl_FragColor=vec4(reflectCol,incident);',
            'if(uTowerAudit==4)gl_FragColor=vec4(lightThroughAir(max(vec3(0.),col),vP),occ);',
            'if(uTowerAudit==5)gl_FragColor=vec4(vP,key);',
            'if(uTowerAudit==6)gl_FragColor=vec4(through,plateNV);',
          ].join('\n'));
        changed++;m.needsUpdate=true;
      }
      r.shadowMap.autoUpdate=false;
      for(let k=0;k<7;k++){
        state.value=k;
        r.setRenderTarget(target);r.setClearColor(0,0);r.clear();r.render(city.group,camera);
        const raw=new Float32Array(w*h*4);
        r.readRenderTargetPixels(target,x,canvas.height-y-h,w,h,raw);
        all.push(raw);
      }
      const programs=[];
      for(const item of r.info.programs){
        if(!item.name?.includes('Housing'))continue;
        const program=item.program,count=gl.getProgramParameter(program,gl.ACTIVE_UNIFORMS);
        let n=0;
        for(let i=0;i<count;i++){
          const {type}=gl.getActiveUniform(program,i);
          if([gl.SAMPLER_2D,gl.SAMPLER_2D_SHADOW,gl.SAMPLER_3D,gl.SAMPLER_CUBE,gl.SAMPLER_2D_ARRAY].includes(type))n++;
        }
        programs.push([item.name,n]);
      }
      const data=new Uint8Array(await new Response(new Blob(all).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
      let str='';
      for(let j=0;j<data.length;j+=0x4000)str+=String.fromCharCode(...data.subarray(j,j+0x4000));
      return {x,y,w,h,passes:all.length,light,changed,programs,gl:gl.getError(),raw:btoa(str)};
    },{touch,FloatType,NearestFilter});
    const {raw,...report}=result;
    console.log(report.changed,'materials',Math.max(...report.programs.map(p=>p[1])),'samplers');
    assert.ok(report.changed>0&&report.programs.length>0);
    assert.ok(report.programs.every(([,n])=>n<=16));
    assert.equal(result.gl,0);
    const bin=Buffer.from(raw,'base64');
    assert.equal(gunzipSync(bin).length,result.w*result.h*result.passes*16);
    await writeFile(root+'/diagnostic.f32.gz',bin);
    await writeFile(root+'/diagnostic.json',JSON.stringify(report,null,2));
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
