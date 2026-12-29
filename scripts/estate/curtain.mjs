// Check the real framebuffer after the normal 307-frame loggia walk.
// The restored local ray is compared to the setting-out drawing in Node.
import {measure} from './survey.mjs';
import {design} from '../../src/land/estate/near.js';
import {seat} from '../../src/land/estate/folds.js';
import {cladding as F} from '../../src/land/estate/plans.js';
import {Vector3} from 'three';
import {R} from '../../src/base/space.js';
import {launch} from '../../tests/browser.mjs';
import {mkdir,writeFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
const width=1920,height=1080,q=2;
const root=process.env.OUT||'../private/estate/curtain';
await mkdir(root,{recursive:true});
const {page,browser,errors}=await launch({width,height,touch:false,dpr:1,url:(process.env.WORLD_URL||'http://127.0.0.1:5178/')+'?freeze&q='+q});
try{
  await page.evaluate(()=>{
    app.settings.freeze=false;app.settings.adaptive=false;app.settings.reduce=false;
    app.display.resize();app.time.meter=true;
    app.time.snap=true;app.user.reset();app.draw(0);
    app.time.snap=false;app.time.rate=1;
    window.walkFrame=n=>{
      for(let i=0;i<n;i++)app.step(1/60);
      return [app.renderer.domElement.toDataURL().slice(22),app.camera.position.toArray(),app.renderer.getContext().getError()];
    };
  });
  let i=0;
  for(const n of [24,22,32,103,73,53]){
    const [data,last,error]=await page.evaluate(n=>walkFrame(n),n);
    if(i===0)await page.keyboard.down('w');
    assert.equal(error,0);i+=n;
    if(i===307){console.log('loggia',i,last);await writeFile(root+'/loggia.png',Buffer.from(data,'base64'))}
  }
  const report=await page.evaluate(async()=>{
    const WebGLRenderTarget=app.view.target.constructor;
    const {renderer:r,camera,land:{city}}=app;
    const W=app.canvas.width,H=app.canvas.height;
    const target=new WebGLRenderTarget(W,H,{depthBuffer:true,type:1015,minFilter:1003,magFilter:1003});
    const materials=new Set();
    city.group.traverse(o=>{
      if(o.isMesh&&o.material?.fragmentShader?.includes('float coarse='))materials.add(o.material);
      else if(o.isMesh)o.visible=false;
    });
    const state={value:1};let changed=0;
    const infos=[];
    const uniforms=Array.from(materials)[0].uniforms;
    const lighting=Object.fromEntries(['uSkylight','uFlux','uAir','uMist','uHour','uNight','uTime','uAperture','uExtinction','sFoot'].map(k=>[k,uniforms[k].value?.toArray?.()??uniforms[k].value]));
    for(const m of materials){
      const anchor='gl_FragColor=vec4(lightThroughAir(max(vec3(0.),col),vP),1.);';
      const source=m.fragmentShader;
      if(!source.includes(anchor))continue;
      m.uniforms.uAudit=state;
      m.fragmentShader=source.replace('void main(){','uniform int uAudit;\nvoid main(){')
        .replace('  float alpha=leaseRand(vec2(key,56.));','  vec3 incoming=vec3(.0);\n  float alpha=leaseRand(vec2(key,56.));')
        .replace('col+=glass*fr*reflected;', 'incoming=reflected;col+=glass*fr*reflected;')
        .replace(anchor,`
          if(uAudit==1)gl_FragColor=vec4(int(vReflect.z+.5)-1,kind,vInfo2.z,key);
          if(uAudit==2)gl_FragColor=vec4(vP,glass);
          if(uAudit==3)gl_FragColor=vec4(eyeRay,film.g);
          if(uAudit==4)gl_FragColor=vec4(vReflect.xy,plane,float(PROFILE));
          if(uAudit==5)gl_FragColor=vec4(incoming,through.g);
        `);
      m.needsUpdate=true;changed++;
    }
    r.shadowMap.autoUpdate=false;
    const clips=[[0,312,399,442],[1440,238,480,499]];
    const passes=5;
    window.captureLens=async n=>{
      const output=[];
      for(let k=1;k<=passes;k++){
        const b=clips[n];
        state.value=k;
        r.setRenderTarget(target);r.setClearColor(0,0);r.clear();r.render(city.group,camera);
        const radians=new Float32Array(b[2]*b[3]*4);
        r.readRenderTargetPixels(target,b[0],H-b[1]-b[3],b[2],b[3],radians);
        output.push(radians);
      }
      let bytes=new Uint8Array(await new Response(new Blob(output).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
      let str='';for(let i=0;i<bytes.length;i+=0x4000)str+=String.fromCharCode(...bytes.subarray(i,i+0x4000));
      return btoa(str);
    };
    r.setRenderTarget(target);r.render(city.group,camera);
    const gl=r.getContext();for(const p of r.info.programs??[]){
      const name=p.name;if(!name?.includes('Housing'))continue;
      const program=p.program,N=gl.getProgramParameter(program,gl.ACTIVE_UNIFORMS);
      let samplers=[];
      for(let k=0;k<N;k++){const u=gl.getActiveUniform(program,k);
        if([gl.SAMPLER_2D,gl.SAMPLER_2D_SHADOW,gl.SAMPLER_3D,gl.SAMPLER_CUBE,gl.SAMPLER_2D_ARRAY].includes(u.type))samplers.push(u.name)}
      infos.push([name,samplers]);
    }
    return {W,H,clips,passes,changed,infos,lighting,camera:camera.matrixWorld.toArray(),projection:camera.projectionMatrix.toArray(),errors:gl.getError()};
  });
  assert.ok(report.infos.length>0);
  for(const [name,samplers] of report.infos)assert.ok(samplers.length<=16,name);
  assert.ok(report.changed>0);
  assert.equal(report.errors,0);
  assert.deepEqual(errors,[]);
  const survey=measure(),drawings=new Map();
  const eye=new Vector3().fromArray(report.camera,12);
  const P=new Vector3(),T=new Vector3(),N=new Vector3(),U=new Vector3(),V=new Vector3(),D=new Vector3();
  report.checks=[];
  for(let k=0;k<report.clips.length;k++){
    const bytes=Buffer.from(await page.evaluate(i=>captureLens(i),k),'base64');
    const raw=gunzipSync(bytes);
    const [, ,w,h]=report.clips[k];
    const b=w*h*4;
    const data=new Float32Array(raw.buffer,raw.byteOffset,raw.byteLength/4);
    assert.equal(data.length,b*report.passes);
    let worst=0,miss=0,flat=0,drum=0,dim=Infinity,bright=0;
    for(let i=0;i<b;i+=4){
      const id=data[i],kind=data[i+1],face=data[i+2],tenant=data[i+3];
      if(kind!==F.tower||data[b+i+3]<.42||data[3*b+i+2]!==0)continue;
      if(data[3*b+i+3]!==0&&data[3*b+i+3]!==3)continue;
      if(!drawings.has(id))drawings.set(id,design(survey,id));
      const {a,X,Y,facades}=drawings.get(id);
      const f=facades.find(f=>f.side===face&&f.kind===kind&&Math.abs((f.tenant??a.seed)-tenant)<1.e-5);
      assert.ok(f,'missing tenant '+id+'/'+face);
      P.fromArray(data,b+i);D.fromArray(data,2*b+i);
      // The search offset is expressed in the owner tangent frame before yaw.
      const x=X*P.x+Y*(P.y-R),z=P.z-a.z;
      miss=Math.max(miss,Math.abs(x-data[3*b+i]),Math.abs(z-data[3*b+i+1]));
      // Vector normal to the real unit, independent of the far fragment code.
      N.set(X*f.sin,Y*f.sin,f.cos);
      T.set(X*f.cos,Y*f.cos,-f.sin);
      U.set(-Y,X,0);
      if(face>=4){
        const h=f.opening.height;
        N.addScaledVector(U,seat(h)/h);drum++;
      }else{
        const w=f.opening.width;
        N.addScaledVector(T,-seat(w)/w);flat++;
      }
      V.subVectors(P,eye).normalize().reflect(N.normalize());
      worst=Math.max(worst,V.angleTo(D)*180/Math.PI);
      const reflectance=data[2*b+i+3];
      assert.ok(reflectance>.25&&reflectance<.38);
      const light=data[4*b+i+1];
      dim=Math.min(dim,light);bright=Math.max(bright,light);
    }
    const stats={flat,drum,metres:miss,degrees:worst,dim,bright};
    report.checks.push(stats);
    console.log('Clip',k,stats);
    assert.ok(flat+drum>500&&miss<.004&&worst<2.2);
    assert.ok(dim>=0&&bright>.1&&Number.isFinite(bright));
  }
  assert.ok(report.checks.some(v=>v.drum>300)&&report.checks.some(v=>v.flat>300));
  await writeFile(root+'/audit.json',JSON.stringify(report,null,2));
  assert.equal(await page.evaluate(()=>app.renderer.getContext().getError()),0)
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
