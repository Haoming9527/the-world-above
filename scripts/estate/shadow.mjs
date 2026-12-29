// Compare actual nearby depth texture samples with rays through a known
// hatch. A second run pairs the city shadow pass with and without the
// nearby volume casters. Both use the normal production light camera.
import {launch} from '../../tests/browser.mjs';
import {parseArgs} from 'node:util';
import {writeFile} from 'node:fs/promises';
import {estateRoutes} from './routes.mjs';

const {values:q}=parseArgs({options:{
  base:{type:'string',default:'http://127.0.0.1:5178/'},
  report:{type:'string',default:'../private/estate/shadow.json'},
  q:{type:'string',default:'2'},count:{type:'string',default:'36'},override:{type:'string'},
  inspect:{type:'boolean'}
}});
const {browser,page,errors}=await launch({url:null,width:1280,height:720});
try{
  await estateRoutes(page,q);
  await page.goto(new URL('/scripts/estate/test.html?trees&roads&q='+q.q,q.base).href,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.block!==undefined,null,{timeout:120000});
  const report=await page.evaluate(async n=>{
    const {screenPass}=await import('/src/view/film.js');
    const {depthLayer}=await import('/src/light/rigid.js');
    const {scene,renderer,camera,city,draw,target}=window.block;
    const key=scene.children.find(o=>o.isDirectionalLight&&o.castShadow);
    const uniform=city.group.children.find(o=>o.material?.uniforms?.sNearby).material.uniforms;
    const {sNearby,sNearbyMatrix,sNearbySize}=uniform;
    const casters=city.group.children.filter(o=>o.geometry?.attributes?.iShell);
    if(!casters.length)throw Error('Missing depth casters');
    const gl=renderer.getContext(),ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');
    const before=renderer.getRenderTarget();
    const size=112,w=3.351;
    const tiny=target(1,1),read=target(size,size);
    const buffer=new Uint8Array(size*size*4);
    const anchor=camera.position.clone(),xAxis=anchor.clone(),yAxis=anchor.clone(),zAxis=anchor.clone();
    const surface=screenPass({sNearby,sNearbySize,sNearbyMatrix,origin:{value:anchor},
      xAxis:{value:xAxis},zAxis:{value:zAxis},up:{value:yAxis},width:{value:w}},`
      uniform highp sampler2DShadow sNearby;
      uniform vec4 sNearbySize;
      uniform mat4 sNearbyMatrix;
      uniform vec3 origin,xAxis,zAxis,up;
      uniform float width;
      void main(){
        vec2 local=(vT-.5)*width;
        vec3 p=origin+local.x*xAxis+local.y*zAxis+sNearbySize.z*up;
        vec4 coord=sNearbyMatrix*vec4(p,1.);
        vec3 uv=coord.xyz/coord.w;
        #ifdef USE_REVERSED_DEPTH_BUFFER
          uv.z-=sNearbySize.y;
        #else
          uv.z+=sNearbySize.y;
        #endif
        float edge=max(abs(uv.x-.5),abs(uv.y-.5));
        gl_FragColor=vec4(texture(sNearby,uv),float(edge<.48),0.,1.);
      }
    `);
    const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
    const coverage=[];
    const fixture=[[-543.1792,37.0127,-1016.4611],[-543.5208,35.0623,-1020.5586],8.6];
    const shadow=key.shadow.camera;
    const saved=[camera.layers.mask,key.layers.mask,shadow.layers.mask];
    function start(strict){
      camera.layers.set(31);key.layers.enable(31);shadow.layers.set(depthLayer);
      if(!strict)shadow.layers.enable(0);
      renderer.setRenderTarget(tiny);
    }
    function stop(){
      camera.layers.mask=saved[0];key.layers.mask=saved[1];shadow.layers.mask=saved[2];
      renderer.setRenderTarget(before);
    }
    for(const hour of [7.58,8.63,10.84,12.13,15.08,16.32,17.42]){
      draw([fixture[0],fixture[1],hour]);
      const e=city.roofline.residents.find(a=>a.a.id===14);
      if(!e?.a.deck?.hatch||!sNearby.value)throw Error('No hatch or actual depth sampler');
      const {a,c,s,X,Y}=e,{u,v}=a.deck.hatch;
      xAxis.set(c*X,c*Y,-s);zAxis.set(s*X,s*Y,c);yAxis.set(-Y,X,0);
      anchor.copy(e.origin).addScaledVector(xAxis,u).addScaledVector(yAxis,a.h+.187).addScaledVector(zAxis,v);
      const light=key.position.clone().sub(key.target.position).normalize();
      const y=light.dot(yAxis),dx=light.dot(xAxis)/y,dz=light.dot(zAxis)/y;
      start(true);
      renderer.render(scene,camera);
      stop();
      surface.draw(renderer,read);
      renderer.readRenderTargetPixels(read,0,0,size,size,buffer);
      let dark=0,lit=0,missed=0,dim=0;
      const slop=.106;
      for(let i=0;i<size*size;i++){
        if(buffer[i*4+1]<250)throw Error('Receiver outside local map');
        const x=((i%size+.5)/size-.5)*w,z=((Math.floor(i/size)+.5)/size-.5)*w;
        if(Math.abs(x)<.841+.1&&Math.abs(z)<.816+.1)continue;
        const out=(Math.abs(x)>.841+.145&&dx*x>=0)||(Math.abs(z)>.816+.145&&dz*z>=0);
        if(out){
          lit++;
          if(buffer[i*4]<252)dim++;
          continue;
        }
        for(let h=.061;h<.45;h+=.011){
          if(Math.abs(x+dx*h)>=.841-slop||Math.abs(z+dz*h)>=.816-slop)continue;
          dark++;
          if(buffer[i*4]>3)missed++;
          break;
        }
      }
      coverage.push({hour,light:y,dark,lit,missed,dim,submitted:city.stats.shells.submitted,skipped:city.stats.shells.skipped});
    }
    const summarize=vals=>{
      if(!vals.length)return null;
      vals.sort((a,b)=>a-b);
      return [.5,.95].map(p=>+vals[Math.floor((vals.length-1)*p)].toFixed(4));
    };
    const timing={};
    const sample=()=>({gpu:[],cpu:[],tris:[],calls:[]});
    for(const [name,pose] of Object.entries({hatch:fixture,door:'door',tower:'tower',upper:'upper',street:'street'})){
      if(n<1)break;
      draw(pose);
      const original=casters.map(o=>o.visible),base=sample(),current=sample(),queries=[];
      const visible=scene.children.map(o=>o.visible);
      for(const o of scene.children)if(o!==city.group&&o!==key&&o!==key.target)o.visible=false;
      start(false);
      for(let i=0;i<2*n+10;i++){
        const on=((i^Math.floor(i/2))&1)===0;
        casters.forEach((o,j)=>o.visible=on&&original[j]);
        const query=ext?gl.createQuery():null,sink=on?current:base;
        renderer.info.reset();
        if(query)gl.beginQuery(ext.TIME_ELAPSED_EXT,query);
        const start=performance.now();
        renderer.render(scene,camera);
        const cpu=performance.now()-start;
        if(query){gl.endQuery(ext.TIME_ELAPSED_EXT);gl.flush()}
        if(i>=10){
          sink.cpu.push(cpu);
          sink.tris.push(renderer.info.render.triangles);sink.calls.push(renderer.info.render.calls);
          if(query)queries.push([query,sink]);
        }else if(query)gl.deleteQuery(query);
        await frame();
      }
      stop();
      scene.children.forEach((o,j)=>o.visible=visible[j]);
      casters.forEach((o,j)=>o.visible=original[j]);
      for(const [query,sink] of queries){
        while(!gl.getQueryParameter(query,gl.QUERY_RESULT_AVAILABLE))await frame();
        sink.gpu.push(gl.getQueryParameter(query,gl.QUERY_RESULT)/1e6);gl.deleteQuery(query);
      }
      const collapse=s=>Object.fromEntries(Object.entries(s).map(([k,v])=>[k,summarize(v)]));
      timing[name]={current:collapse(current),base:collapse(base),cast:{...city.stats.shells}};
    }
    return {coverage,timing,N:n,gpu:block.stats.gpu,quality:block.stats.quality,gl:gl.getError(),
      disjoint:ext?gl.getParameter(ext.GPU_DISJOINT_EXT):null};
  },+q.count);
  report.errors=errors;
  console.log(report.coverage,report.timing);
  await writeFile(q.report,JSON.stringify(report,null,2));
  if(errors.length||report.gl||report.disjoint||report.coverage.some(r=>r.skipped))throw Error('Browser or timing failure');
  const bad=report.coverage.filter(r=>r.lit<100||r.missed||r.dim);
  if(!q.inspect&&(bad.length||report.coverage.reduce((n,r)=>n+r.dark,0)<500))throw Error(JSON.stringify(bad));
}finally{await browser.close()}

