// Read the actual installed, uploaded and repacked charts in scene-linear
// units. Compare at the same UVs against both the full transport solve and
// an independent CPU reconstruction of each downloaded WebP.
import {readFile,writeFile} from 'node:fs/promises';
import {launch} from '../../../tests/browser.mjs';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
const touch=process.argv.includes('--touch');
const file=await readFile(resolve(process.argv[2]));
assert.equal(file.length,128*128*76*4);
const {browser,page,errors}=await launch({url:null,touch,width:touch?390:1600,height:touch?844:900});
try{
  const base=process.env.WORLD_URL||'http://127.0.0.1:5178/';
  const url=new URL('/measure-light.bin',base).href;
  await page.route(url,route=>route.fulfill({body:file,contentType:'application/octet-stream'}));
  if(process.env.FOLDER)await page.route(/\/light\/(?:index\.json|details\.bin|(?:compact\/)?(?:sky|sun|lamp|aux|fold)\.webp)(?:\?.*)?$/,async route=>{
    const path=new URL(route.request().url()).pathname.split('/light/')[1];
    await route.fulfill({path:resolve(process.env.FOLDER,path)});
  });
  await page.goto(new URL('?freeze&q='+(touch?0:3),base).href,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.app,{}, {timeout:90000});
  const result=await page.evaluate(async url=>{
    const T=await import('/tests/engine.js');
    const {staticFS}=await import('/src/light/lobes.js');
    const {panelGLSL}=await import('/src/light/panels.js');
    const {renderer:r,indirect,settings}=app;
    const gl=r.getContext();
    const supported=!!gl.getExtension('EXT_color_buffer_float');
    if(!supported)throw Error('The float instrument requires a floating-point attachment');
    const data=new Float32Array(await (await fetch(url)).arrayBuffer());
    const n=data.length/76;
    const coordinates=new Float32Array(n*2);
    for(let i=0;i<n;i++){
      coordinates[2*i]=data[i*76];
      coordinates[2*i+1]=data[i*76+1];
    }
    const uv=new T.DataTexture(coordinates,128,128,T.RGFormat,T.FloatType);
    uv.needsUpdate=true;
    const rt=new T.WebGLRenderTarget(128,128,{type:T.FloatType,depthBuffer:false});
    const original=r.getRenderTarget();
    const params={...indirect.uniforms,sites:{value:uv},
      skyEnergy:{value:new T.Vector3()},directEnergy:{value:new T.Vector3()},
      lampGain:{value:0},bounceGain:{value:1}};
    if(params.mapMore.value)throw Error('Chart assembly absent');
    const material=new T.RawShaderMaterial({
      name:'Measured solar chart',uniforms:params,glslVersion:T.GLSL3,
      depthWrite:false,depthTest:false,toneMapped:false,
      vertexShader:`
        in vec3 position;
        void main(){gl_Position=vec4(position,1.);}
      `,
      fragmentShader:`
        precision highp float;
        precision highp sampler2D;
        #define PANEL_LIGHT 1
        #define PACKED_IRRADIANCE 1
        #define texture2D texture
        uniform vec3 skyEnergy,directEnergy;
        uniform float lampGain,bounceGain;
        uniform sampler2D sites;
        vec2 giCoord;
        vec3 giAmbient=vec3(0.);
        out vec4 signal;
        ${panelGLSL}
        ${staticFS}
        void main(){
          giCoord=texelFetch(sites,ivec2(gl_FragCoord.xy),0).rg;
          signal=vec4(irradianceAt(),1.);
        }
      `
    });
    const screen=new T.OrthographicCamera(-1,1,1,-1,0,1);
    const face=new T.Mesh(new T.PlaneGeometry(2,2),material);
    const out=new Float32Array(4*n);
    r.setRenderTarget(rt);
    const rows=[];
    for(let b=0;b<8;b++){
      const j=b<6?b%2:b-4,gather=b<6?Math.floor(b/2)*.5:0;
      const weights=new T.Vector4(0,0,0,0).setComponent(j,1);
      indirect.panels.update(weights,gather);
      params.directEnergy.value.setScalar(.61+.22*gather);
      r.render(face,screen);
      r.readRenderTargetPixels(rt,0,0,128,128,out);
      let err=0,peak=0,signal=0,loss=0,power=0,total=0,response=0;
      for(let i=0;i<n;i++){
        if(out[4*i+3]!==1)throw Error('Missing reading');
        for(let c=0;c<3;c++){
          const same=76*i+3*b+c;
          const decoded=data[same+(settings.compact?52:28)],physical=data[same+4];
          const value=out[4*i+c];
          if(!Number.isFinite(value)||value<0)throw Error('Bad irradiance');
          peak=Math.max(peak,Math.abs(value-decoded));
          err+=(value-decoded)**2;signal+=decoded**2;
          loss+=(value-physical)**2;power+=physical**2;
          total+=physical;response+=value;
        }
      }
      rows.push({anchor:b,count:n,peak,cpu:Math.sqrt(err/signal),solve:Math.sqrt(loss/power),
        transfer:response/total,err,signal,loss,power});
    }
    r.setRenderTarget(original);
    rt.dispose();uv.dispose();material.dispose();face.geometry.dispose();
    const sum=k=>rows.reduce((a,r)=>a+r[k],0);
    const programs=[];
    for(const entry of r.info.programs){
      const p=entry.program;
      if(!gl.getUniformLocation(p,'flaxBeam'))continue;
      let samplers=0,slots=0;
      for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){
        const u=gl.getActiveUniform(p,i);
        if([gl.SAMPLER_2D,gl.SAMPLER_2D_SHADOW,gl.SAMPLER_CUBE,gl.SAMPLER_3D,
          gl.SAMPLER_2D_ARRAY,gl.UNSIGNED_INT_SAMPLER_2D].includes(u.type))samplers+=u.size;
      }
      for(const item of Object.values(entry.getAttributes()))slots+=item.locationSize;
      programs.push({samplers,slots});
    }
    return {compact:settings.compact,n,rows,cpu:Math.sqrt(sum('err')/sum('signal')),
      solve:Math.sqrt(sum('loss')/sum('power')),count:programs.length,
      samplers:Math.max(...programs.map(o=>o.samplers)),slots:Math.max(...programs.map(o=>o.slots)),gl:gl.getError()};
  },url);
  const {rows,...meta}=result;
  console.log(meta);
  console.table(rows.map(({peak,cpu,solve,transfer})=>({peak,cpu,solve,transfer})));
  if(process.env.OUT)await writeFile(process.env.OUT,JSON.stringify(result,null,2));
  assert.deepEqual(errors,[]);
  assert.equal(meta.gl,0);
  assert.equal(meta.compact,touch);
  assert.ok(meta.count>5&&meta.samplers<=16&&meta.slots<=16);
  assert.ok(meta.cpu<.015&&meta.solve<(touch?.16:.06));
  assert.ok(rows.every(v=>Math.abs(v.transfer-1)<.065));
}finally{await browser.close()}
