import {parseArgs} from 'node:util';
import {resolve} from 'node:path';
import {mkdir,writeFile} from 'node:fs/promises';
import {capture,launch} from '../../../tests/browser.mjs';
import assert from 'node:assert/strict';
import {install} from './timer.js';
const views={
  open:{pose:[[0.245,54,-4.866],-0.031,0.145],time:{hour:6.3,elapsed:17}},
  across:{pose:[[74,27,-189],-0.658,-0.19],time:{hour:7.29,elapsed:45}},
  near:{pose:[[127,17,-271],-0.868,-0.14],time:{hour:7.9,elapsed:51}},
  front:{pose:[[218,8,-308],-0.36,-0.04],time:{hour:7.81,elapsed:54}},
  foot:{pose:[[205,.12,-344],-.486,.061],time:{hour:8.41,elapsed:62}},
  dock:{pose:[[-193,16,-276],.544,-.047],time:{hour:8.48,elapsed:69}},
  street:{pose:[[41.079,.122,-399.001],-.999,0],time:{hour:7.82,elapsed:83}},
  stem:{pose:[[217,1.16,-326],.191,-.452],time:{hour:8.24,elapsed:32}},
  porch:{pose:[[228,.11,-325],-.696,-.16],time:{hour:8.41,elapsed:62}},
  corner:{pose:[[218.3,.26,-341],-.24,-.125],time:{hour:8.41,elapsed:62}},
  evening:{pose:[[218.3,.26,-341],-.24,-.125],time:{hour:17.25,elapsed:62}},
  night:{pose:[[218,8,-308],-.36,-.04],time:{hour:21.2,elapsed:54}},
  quarter:{pose:[[-36.174,.08,58.231],0,.146],time:{hour:8.807,elapsed:4}},
  high:{pose:[[218,8,-308],-.36,-.04],time:{hour:12.42,elapsed:54}}
};
const root='../work/ground-light';
const {values:q}=parseArgs({options:{
  base:{type:'string',default:'http://127.0.0.1:5178/'},
  output:{type:'string',default:root+'/a'},q:{type:'string',default:'2'},
  width:{type:'string',default:'1920'},height:{type:'string',default:'1080'},
  touch:{type:'boolean'},limited:{type:'boolean'},views:{type:'string',default:'front,across,near,foot,stem,street,porch,corner,evening,night,open,quarter'},
  count:{type:'string',default:'14'},timing:{type:'boolean'},hold:{type:'boolean'},travel:{type:'boolean'}
}});
const {browser,page,errors,requests,log}=await launch({url:null,touch:q.touch,width:+q.width,height:+q.height});
try{
  if(q.limited)await page.addInitScript(()=>{
    const p=WebGL2RenderingContext.prototype,get=p.getParameter;
    p.getParameter=function(id){
      const v=get.call(this,id);
      if(id===this.MAX_TEXTURE_IMAGE_UNITS||id===this.MAX_VERTEX_TEXTURE_IMAGE_UNITS)return Math.min(v,16);
      if(id===this.MAX_COMBINED_TEXTURE_IMAGE_UNITS)return Math.min(v,32);
      return v;
    };
  });
  const url=new URL(q.base);
  url.search='?freeze&q='+q.q;
  await mkdir(q.output,{recursive:true});
  await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:90000});
  await page.waitForFunction(()=>window.app,null,{timeout:95000});
  const display=await page.evaluate(()=>{
    const {time,settings,land,camera,renderer}=app;
    time.meter=time.snap=true;
    const gl=renderer.getContext(),info=gl.getExtension('WEBGL_debug_renderer_info');
    return {quality:settings.tier,compact:settings.compact,stats:land.city.stats.diffuse,fov:camera.fov,gardens:land.city.stats.gardens,
      gpu:info&&gl.getParameter(info.UNMASKED_RENDERER_WEBGL)};
  });
  console.log(display);
  assert.ok(display.stats?.refreshes?.every(v=>v>0),'The lighting update hook must run on a float-capable context');
  const report={display,views:{}};
  const shots=q.views?.startsWith('{')?JSON.parse(q.views):Object.fromEntries(q.views.split(',').map(k=>[k,views[k]]));
  if(q.timing){
    await page.evaluate(install);
    await page.evaluate(s=>app.groundMeter(s,1),views.front);
    if(q.hold){
      const {createInterface}=await import('node:readline/promises');
      const reader=createInterface({input:process.stdin,output:process.stdout});
      await reader.question('Ready. Press Enter to measure ');
      reader.close();
    }
  }
  if(q.travel){
    report.travel=await page.evaluate(async()=>{
      const {travel}=await import('/scripts/estate/ground-light/travel.js');
      return travel();
    });
    const {attempts,error,path}=report.travel;
    assert.equal(error,0);
    assert.ok(attempts.length===4&&attempts.every(a=>a.max===0),'Grid edge changed a light sample');
    const mean=path.slice(1,181).reduce((a,r)=>a+r.ms,0)/180;
    console.log('Grid overlap exact, mean update ms per 0.75m step',mean);
    await writeFile(resolve(q.output,'walk.json'),JSON.stringify(report.travel,null,2));
  }
  // In the lower market the high-density Strand field now replaces the
  // regional estimate. Keep the original camera and expose both stages.
  if(shots.front&&!q.timing)shots.regional=shots.front;
  for(const [name,shot] of Object.entries(shots)){
    if(!shot)throw Error('Unknown camera '+name);
    if(q.timing){
      const samples=await page.evaluate(([s,n])=>app.groundMeter(s,n),[shot,+q.count]);
      const median=a=>{
        a.sort((x,y)=>x-y);
        return (a[a.length>>1]+a[(a.length-1)>>1])/2;
      };
      const off=samples.filter(v=>!v[0]).map(v=>v[1]+v[2]);
      const on=samples.filter(v=>v[0]).map(v=>v[1]+v[2]);
      const delta=median(on.map((x,i)=>x-off[i]));
      const row=report.views[name]={baseline:median(off),enabled:median(on),delta,samples};
      console.log(name,row.baseline.toFixed(4),row.enabled.toFixed(4),delta.toFixed(4));
      await writeFile(resolve(q.output,'timings.json'),JSON.stringify(report,null,2));
      continue;
    }
    if(name==='regional')await page.evaluate(()=>{
      const ground=app.land.ground.parts[0].mesh.material.uniforms;
      const road=app.ways.roads.mesh.material.uniforms;
      if(!ground.uBasin?.value||road.uBasin!==ground.uBasin)throw Error('No shared Strand field');
      ground.uBasin.value=0;
    });
    const ev=await page.evaluate(shot=>{
      const {time,view,renderer,user,draw,land,ways}=app;
      const terrain=land.ground.parts[0].mesh.material;
      const paving=ways.roads.mesh.material;
      if(terrain.uniforms.uEstate!==paving.uniforms.uEstate)throw Error('Material mismatch');
      time.freeze=time.snap=time.meter=true;
      if(terrain.uniforms.uEstate)terrain.uniforms.uEstate.value.z=0;
      user.pose(...shot.pose);Object.assign(time,shot.time);user.align(0,true);
      draw(0);draw(0);
      const b=new Uint8Array(4);
      renderer.readRenderTargetPixels(view.transport.meter,0,0,1,1,b);
      const ev=(b[0]+b[1]/255)*8/255-3;
      time.meter=false;view.u.uGain.value=2**ev;
      return ev;
    },shot);
    const row={ev};
    for(const [suffix,weight]of [['-base',0],['',1],['-repeat',0]]){
      await page.evaluate(z=>{
        const u=app.land.ground.parts[0].mesh.material.uniforms.uEstate;
        if(u)u.value.z=z;
      },weight);
      row['frame'+suffix]=await capture(page,q.output+'/'+name+suffix+'.png',{});
    }
    Object.assign(row,await page.evaluate(()=>{
      const {land,renderer,camera,view,ways}=app;
      const gl=renderer.getContext(),units={};
      for(const m of [land.ground.parts[0].mesh.material,ways.roads.mesh.material]){
        const p=renderer.properties.get(m).currentProgram?.program;if(!p)continue;
        const count=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS),ss=[],labels=[];
        for(let i=0;i<count;i++){
          const {name,type}=gl.getActiveUniform(p,i);
          if(![gl.SAMPLER_2D,gl.SAMPLER_2D_ARRAY,gl.SAMPLER_2D_SHADOW,gl.UNSIGNED_INT_SAMPLER_2D,gl.SAMPLER_3D,gl.SAMPLER_CUBE].includes(type))continue;
          const value=gl.getUniform(p,gl.getUniformLocation(p,name));
          const size=gl.getActiveUniform(p,i).size;
          const k=name.replace(/\[0\]$/,'');
          labels.push([k,size]);
          if(size===1)ss.push(value);
          else for(let j=0;j<size;j++)ss.push(gl.getUniform(p,gl.getUniformLocation(p,k+'['+j+']')));
        }
        // A program may bind 32 texture units on minimum WebGL 2.
        // Count the vertex and fragment stage declarations separately.
        const stages={};
        for(const shader of gl.getAttachedShaders(p)){
          const source=gl.getShaderSource(shader);
          const role=gl.getShaderParameter(shader,gl.SHADER_TYPE)===gl.VERTEX_SHADER?'vertex':'fragment';
          stages[role]=labels.reduce((n,[label,size])=>n+(source.includes(label)?size:0),0);
        }
        units[m.name]=[ss.length,new Set(ss).size,Math.max(...ss),stages.vertex,stages.fragment];
      }
      return {eye:camera.position.toArray(),axis:camera.quaternion.toArray(),units,gl:gl.getError()};
    }));
    if(row.gl)errors.push('GL '+row.gl+' at '+name);
    for(const [count,unique,last,vert,frag] of Object.values(row.units)){
      assert.equal(count,unique);
      assert.ok(vert+frag>=count);
      if(q.limited)assert.ok(count<=16&&last<16&&vert<=16&&frag<=16,JSON.stringify(row.units));
    }
    assert.equal(row.frame.calls,row['frame-base'].calls);
    assert.equal(row.frame.tris,row['frame-base'].tris);
    row.pose=[...shot.pose,shot.time.hour];
    report.views[name]=row;
    console.log(name,row.ev.toFixed(2),row.frame.calls,row.frame.tris,row.units,row.gl);
  }
  await writeFile(resolve(q.output,'report.json'),JSON.stringify(report,null,2));
}finally{await browser.close()}
if(q.limited)assert.equal(log.filter(s=>/Trying to use .*texture units/i.test(s)).length,0);
if(errors.length||log.some(s=>s.includes('INVALID_OPERATION')))throw Error(errors.join(','));
