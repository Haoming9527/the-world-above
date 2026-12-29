// Exercise the integrated app. Use --touch for the compact profile and
// --gpu to time just the product mesh against the actual forward target.
import {launch} from '../../tests/browser.mjs';
import {names,build} from '../../src/quarter/cabinets/catalogue.js';
import {mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';

const touch=process.argv.includes('--touch'),gpu=process.argv.includes('--gpu');
const shots=process.env.SHOTS;
if(shots)await mkdir(shots,{recursive:true});
const base=process.env.APP_URL||'http://127.0.0.1:5178/';
const url=new URL(base);
url.search='?freeze&adaptive=0&q='+(touch?0:2);
const {g,hands}=build(0);
for(const h of hands)for(const key of ['position','normal'])
  h[key]=Array.from(g.attributes[key].array.slice(3*h.offset,3*h.end));

const {page,browser,errors}=await launch({width:touch?390:1600,height:touch?844:900,touch,dpr:touch?2:1,url:null});
try{
  await page.routeWebSocket('**/*',()=>{});
  await page.goto(url.href,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.app,null,{timeout:120000});
  const report=await page.evaluate(({names,touch})=>{
    const a=window.app,{renderer:r,district:d,user,time,camera}=a;
    const gl=r.getContext(),dev=gl.getExtension('WEBGL_debug_renderer_info');
    const houses=d.residents,{kit,addresses}=houses;
    const FOV=camera.fov;
    const cases=names.map(name=>{
      const lot=addresses.find(q=>q.name===name);
      const f=lot.display.frame.offset(0,.194,0);
      const mesh=kit.group.getObjectByName(name+' • shop window');
      return {f,mesh};
    });
    const out={screen:[innerWidth,innerHeight],tier:a.settings.tier,compact:a.settings.compact,
      renderer:dev?gl.getParameter(dev.UNMASKED_RENDERER_WEBGL):'',approach:[]};
    if(cases.length!==12||addresses.filter(l=>l.display).length!==12)throw Error('Missing shop');
    for(const [i,{f}] of cases.entries())for(const hz of [30,60]){
      const v=f.intrinsic(0,0,1.41);
      user.reset();user.pose([v.x,a.world.surface(v.x,v.z,.32),v.z],f.a,0,1.62);
      for(let j=0;j<hz;j++)user.tick(1/hz,{x:0,z:-1,run:true},a.world,a.settings.reduce);
      const p=user.world.clone().applyMatrix4(f.mat.clone().invert());
      out.approach.push([i,hz,p.z]);
    }
    document.querySelectorAll('#curtain,#hud,#iris,#iristext').forEach(e=>e.style.display='none');
    time.meter=true;
    const pose=(i,hour=6.3,x=0,z=3.46,h=1.46,tx=0,ty=1.31,seconds=1.625)=>{
      const {f,mesh}=cases[i],eye=f.intrinsic(x,h,z);
      const pitch=Math.atan2(ty-h,Math.hypot(tx-x,z+.73));
      const yaw=f.a+Math.atan2(x-tx,z+.73);
      user.reset();user.pose([eye.x,.119,eye.z],yaw,pitch,eye.y-.119);
      time.elapsed=seconds;time.choose(hour,0);time.snap=true;
      camera.fov=touch?FOV:45;camera.updateProjectionMatrix();
      a.draw();a.draw();
      if(!mesh.visible||gl.getError())throw Error('Display drawing failed for '+names[i]);
      const {position,transfer}=mesh.geometry.attributes;
      if(!transfer||position.count!==transfer.count)throw Error('Invalid illumination '+names[i]);
      return mesh;
    };
    window.probe={cases,pose};
    return out;
  },{names,touch});
  assert.equal(report.tier,touch?0:2);
  if(touch)assert.ok(report.compact);
  console.log(report);
  for(let i=0;i<names.length;i++){
    const [,hz30,a]=report.approach[i*2],[,hz60,b]=report.approach[i*2+1];
    assert.ok(a>.23&&a<.87&&Math.abs(a-b)<.02,names[i]+' clearance '+hz30+' Hz '+a+' vs '+hz60+' Hz '+b);
    const triangles=await page.evaluate(i=>window.probe.pose(i).geometry.index.count/3,i);
    assert.ok(triangles>10000);
    if(shots)await page.screenshot({path:shots+'/'+(touch?'touch-':'live-')+i+'.png'});
  }

  const error=await page.evaluate(hands=>{
    let max=0;
    for(const hours of [0,6.3,9.51,12.25,15.875,21.2]){
      const elapsed=2.375+hours;
      const g=window.probe.pose(0,hours,-.589,1.03,1.68,-.589,1.711,elapsed).geometry;
      for(const h of hands){
        const w=h.frequency?2*Math.PI*h.frequency*hours:.057*Math.sin(Math.PI*elapsed);
        const c=Math.cos(w),s=Math.sin(w);
        for(const key of ['position','normal']){
          const A=g.attributes[key],src=h[key],x=key==='position'?h.x:0,y=key==='position'?h.y:0;
          for(let i=h.offset,j=0;i<h.end;i++,j+=3){
            const u=src[j]-x,v=src[j+1]-y;
            max=Math.max(max,Math.abs(A.getX(i)-x-u*c-v*s),
              Math.abs(A.getY(i)-y+u*s-v*c),Math.abs(A.getZ(i)-src[j+2]));
          }
        }
      }
    }
    for(const q of [0,1,2,3]){
      window.app.district.setQuality(q);
      window.probe.pose(9,18,0,1.32);
    }
    window.app.district.setQuality(window.app.settings.tier);
    return max;
  },hands);
  console.log('Clock vertex and normal error',error);
  assert.ok(error<1e-5);

  if(gpu)console.log('Isolated cabinet geometry and target clear',await page.evaluate(async()=>{
    const a=window.app,r=a.renderer,gl=r.getContext(),out=[];
    const ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');
    for(const id of [9,6,2,3,8]){
      const mesh=window.probe.pose(id,7.7,0,2.19,1.35,0,1.244);
      const previous=r.getRenderTarget(),target=a.view.target;
      r.setRenderTarget(target);
      const scene=new a.scene.constructor();
      scene.add(mesh.clone());scene.updateMatrixWorld(true);
      const series=()=>{for(let i=0;i<8;i++)r.render(scene,a.camera)};
      series();
      const calls=r.info.render.calls;
      r.render(scene,a.camera);
      const draws=r.info.render.calls-calls;
      const samples=[];
      for(let k=0;ext&&k<7;k++){
        const q=gl.createQuery();
        gl.beginQuery(ext.TIME_ELAPSED_EXT,q);series();gl.endQuery(ext.TIME_ELAPSED_EXT);gl.flush();
        while(!gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE))await new Promise(ok=>setTimeout(ok,8));
        if(!gl.getParameter(ext.GPU_DISJOINT_EXT))samples.push(gl.getQueryParameter(q,gl.QUERY_RESULT)/8e6);
        gl.deleteQuery(q);
      }
      samples.sort((a,b)=>a-b);
      out.push({id,draws,target:[target.width,target.height],medianMs:samples[samples.length>>1]});
      r.setRenderTarget(previous);
      if(gl.getError()||draws!==1)throw Error('Unexpected cabinet draw count or GL error');
    }
    return out;
  }));
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
