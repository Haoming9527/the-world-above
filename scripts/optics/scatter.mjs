// Run the atmosphere in isolation on a fully covered gate. Each exposure
// uses the same paths. Measure the error from neglecting the path to the
// source separately from ordinary extinction and the sky return.
import {launch} from '../../tests/browser.mjs';
import assert from 'node:assert/strict';

const {page,browser,errors}=await launch({width:320,height:180,url:null,unlimited:true});
try{
  const url=new URL('medium.html',process.env.WORLD_URL||'http://127.0.0.1:5178/').href;
  await page.route(url,route=>route.fulfill({contentType:'text/html',body:'<!doctype html><link rel="icon" href="data:,">'}));
  await page.goto(url);
  const result=await page.evaluate(async repeats=>{
    const T=await import('/tests/engine.js');
    const {screenPass,hdrTarget}=await import('/src/view/film.js');
    const {airGLSL}=await import('/src/land/haze.js');
    const {lightRig}=await import('/src/base/day.js');
    const rig=lightRig(),u=rig.uniforms;
    const renderer=new T.WebGLRenderer();
    const gl=renderer.getContext();
    const ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');
    const target=hdrTarget(renderer,1920,1080,0,false);
    const sample=new T.WebGLRenderTarget(240,135,{type:T.FloatType,depthBuffer:false});
    const path=airGLSL.match(/vec3 paths=[^;]+;/)?.[0];
    if(!path)throw Error('Cannot locate path estimator');
    const controls={
      direct:'vec3 paths=vec3(dot(stations,vec3(1.)));',
      full:path.replaceAll('incomingTransmission','airTransmission'),
      four:path,
      centroid:[
        'float mass=dot(stations,vec3(1.));',
        'float along=dot(stations,vec3(.112701665,.5,.887298335))/max(1.e-9,mass);',
        'vec3 paths=mass*airTransmission(origin+span*along,uAperture);'
      ].join('\n')
    };
    const eye=new T.Vector3();
    const passes={};
    for(const [name,formula]of Object.entries(controls)){
      const shader=airGLSL.replace(path,formula);
      const source=[
        'uniform vec3 eye;',
        shader.replaceAll('cameraPosition','eye'),
        'void main(){',
        ' vec3 z=normalize(uAperture-eye);',
        ' vec3 x=normalize(cross(z,vec3(1.,0.,0.)));',
        ' vec3 y=cross(z,x);',
        ' vec2 shift=vT-.5;',
        ' vec3 d=normalize(z+(x*shift.x+y*shift.y)*dot(shift,shift)*3.);',
        ' float c=dot(d.xy,d.xy);',
        ' vec2 m=eye.xy-vec2(0.,worldR);',
        ' float b=dot(m,d.xy);',
        ' float exitR=(sqrt(max(0.,b*b-c*(dot(m,m)-worldR*worldR)))-b)/max(1.e-8,c);',
        ' float exitZ=(.5*worldL-sign(d.z)*eye.z)/max(1.e-8,abs(d.z));',
        ' float t=mix(.01,.999,fract(vT.x*12.))*min(exitR,exitZ);',
        ' gl_FragColor=vec4(lightThroughAir(vec3(.23,.24,.17),eye+t*d),1.);',
        '}'
      ].join('\n');
      passes[name]=screenPass({...u,eye:{value:eye}},source);
    }
    const cases=[[6.3,0,55.6,-5],[6.3,-1500,836,7550],[8.7,120,1e3,3328],[17.7,990,3835,-4900]];
    const names=Object.keys(passes);
    const results=[];
    function meanPower(a,b){
      let e=0,peak=0,total=0;
      for(let i=0;i<a.length;i++)if((i&3)!==3){
        const error=Math.abs(a[i]-b[i]);
        e+=error**2;total+=b[i]**2;peak=Math.max(peak,error);
      }
      return {power:Math.sqrt(e/total),peak};
    }
    for(const [hour,...position]of cases){
      eye.fromArray(position);rig.set(hour,1);
      const values={};
      for(const key of names){
        passes[key].draw(renderer,sample);
        const a=new Float32Array(sample.width*sample.height*4);
        renderer.readRenderTargetPixels(sample,0,0,sample.width,sample.height,a);
        values[key]=a;
      }
      const table=names.map(key=>[key,meanPower(values[key],values.full)]);
      results.push({hour,position,table});
    }
    const jobs=[];
    const query=(name)=>{
      const q=gl.createQuery();
      gl.beginQuery(ext.TIME_ELAPSED_EXT,q);
      passes[name].draw(renderer,target);
      gl.endQuery(ext.TIME_ELAPSED_EXT);
      jobs.push({name,q});
    };
    const readings=Object.fromEntries(names.map(k=>[k,[]]));
    if(ext){
      rig.set(6.3,1);eye.set(0,55.6,-5);
      for(let i=0;i<24;i++)for(const name of names)passes[name].draw(renderer,target);
      gl.finish();gl.getParameter(ext.GPU_DISJOINT_EXT);
      for(let i=0;i<repeats;i++){
        const sequence=names.map((_,j)=>names[(i+j)%names.length]);
        if((i>>2)%2)sequence.reverse();
        for(const name of sequence)query(name);
      }
      gl.finish();
      for(let i=0;i<90&&!gl.getQueryParameter(jobs.at(-1).q,gl.QUERY_RESULT_AVAILABLE);i++)
        await new Promise(resolve=>requestAnimationFrame(resolve));
      for(const {name,q}of jobs){
        if(!gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE))throw Error('GL timing unavailable');
        readings[name].push(gl.getQueryParameter(q,gl.QUERY_RESULT)*1.e-6);
        gl.deleteQuery(q);
      }
      if(gl.getParameter(ext.GPU_DISJOINT_EXT))throw Error('Disjoint GPU timer');
    }
    const timing={};
    for(const [key,times]of Object.entries(readings))if(times.length){
      const paired=times.map((t,j)=>t-readings.direct[j]);
      const measure=x=>{x.sort((a,b)=>a-b);return [.25,.5,.75].map(q=>x[Math.floor(x.length*q)])};
      timing[key]={ms:measure([...times]),increase:measure(paired)};
    }
    return {results,timing,gl:gl.getError()};
  },Number(process.env.RUNS??64));
  console.log(JSON.stringify(result,null,1));
  assert.deepEqual(errors,[]);assert.equal(result.gl,0);
  for(const {table}of result.results){
    const {direct,four,centroid}=Object.fromEntries(table);
    assert.ok(direct.power>.0005&&direct.power>centroid.power);
    assert.ok(four.power<.004&&four.peak<.018);
  }
}finally{await browser.close()}
