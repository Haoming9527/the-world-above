// Run with PYTHON=/path/to/python CHROME=/path/to/chrome node scripts/windows/check-browser.mjs
import {chromium} from 'playwright-core';
import {execFileSync} from 'node:child_process';
import {mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join, resolve, sep} from 'node:path';
import {fileURLToPath} from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const project = resolve(here,'../..');
const directory = resolve(process.argv[2] || join(project,'public/windows/court'));
const work = mkdtempSync(join(tmpdir(),'window-rays-'));
const rays = join(work,'reference.bin');
let browser;
try {
  execFileSync(process.env.PYTHON || 'python3',
    ['-B',join(here,'check.py'),'--root',directory,'--rays',rays],{stdio:'inherit'});
  browser = await chromium.launch({
    executablePath: process.env.CHROME || '/usr/bin/google-chrome',
    headless:true,
    args:['--enable-gpu','--ignore-gpu-blocklist','--use-gl=angle','--use-angle='+(process.env.WINDOW_ANGLE||'gl')]
  });
  const page = await browser.newPage();
  page.on('console',message=>{if(message.type()==='error') console.error(message.text())});
  // Route only these local files in memory. No listening socket or public server.
  await page.route('**/*',async route=>{
    const path = new URL(route.request().url()).pathname;
    if (path==='/') return route.fulfill({contentType:'text/html',body:
      '<!doctype html><script type="importmap">{"imports":{"three":"/three/build/three.module.js"}}</script>'});
    if (path==='/src/base/binary.js'||path==='/src/base/transfer.js') return route.fulfill({path:join(project,path)});
    if (path==='/reference') return route.fulfill({path:rays});
    if (path==='/benchmark.mjs') return route.fulfill({path:join(here,'benchmark.mjs')});
    for (const [prefix,root] of [['/three/',join(project,'node_modules/three')],
      ['/src/windows/',process.env.WINDOW_SRC || join(project,'src/windows')],['/windows/court/',directory]]) {
      if (!path.startsWith(prefix)) continue;
      const file=resolve(root,path.slice(prefix.length));
      if (file.startsWith(root+sep)) return route.fulfill({path:file});
    }
    return route.abort();
  });
  await page.goto('http://127.0.0.1/');
  const report = await page.evaluate(async()=>{
    const T = await import('three');
    const {loadWindows,windowGLSL} = await import('/src/windows/index.js');
    const renderer = new T.WebGLRenderer({antialias:false});
    if (!renderer.extensions.has('EXT_color_buffer_float')) throw Error('Float readback unavailable');
    const gl=renderer.getContext();
    const camera = new T.OrthographicCamera(-1,1,1,-1,-1,1);
    const raw = new Float32Array(await (await fetch('/reference')).arrayBuffer());
    const cols = 256, rows = Math.ceil(raw.length/(cols*12));
    const packed = new Float32Array(cols*rows*12);
    packed.set(raw);
    const reference = new T.DataTexture(packed,3*cols,rows,T.RGBAFormat,T.FloatType);
    reference.needsUpdate = true;
    const vertexShader = 'varying vec2 vQ; void main(){vQ=uv;gl_Position=vec4(2.*uv-1.,0.,1.);}';
    const fragmentShader = `
      #include <common>
      varying vec2 vQ;
      uniform highp sampler2D uReference;
      uniform int uMode,uUnit;
      uniform float uPixel,uEyeX;
      uniform vec3 uSun;
      ${windowGLSL}
      void main(){
        if(uMode==0) {
          ivec2 c=ivec2(gl_FragCoord.xy)*ivec2(3,1);
          vec4 A=texelFetch(uReference,c,0);
          vec4 B=texelFetch(uReference,c+ivec2(1,0),0);
          vec4 C=texelFetch(uReference,c+ivec2(2,0),0);
          int id=int(A.w);
          vec4 room=dwRow(id,0);
          DwHit hit=dwTrace(id,room.xyz,int(room.w),A.xyz,B.xyz);
          gl_FragColor=vec4(hit.t,float(hit.slot+hit.face),dot(C.xyz,hit.N),1.);
          return;
        }
        vec2 cell=floor(vQ*16.);
        vec2 q=fract(vQ*16.);
        float seed=dwRand(uint(13.*cell.x+271.*cell.y+129.)).x;
        vec2 aperture=uUnit==0?vec2(2.56,2.12):uUnit==1?vec2(4.21,2.848):vec2(3.058,3.31);
        vec2 brief=uUnit==0?vec2(-1.,0.):uUnit==1?vec2(.027,0.):vec2(.933,1.);
        vec3 eye=vec3(0.,0.,100.);
        vec3 sky=vec3(.56,.70,.87), power=vec3(8.7,7.74,6.4);
        float night=0.;
        if(uMode==2||uMode==4){sky=vec3(.019,.028,.052);power=vec3(0.);night=1.;}
        if(uMode==3)power=vec3(0.);
        if(uMode==4){
          // The first plan has an opal pendant. Seed 71 selects it, lit and uncovered.
          seed=71./16384.;
          q=vQ;
          eye=vec3(vec2(uEyeX,0.)-(q-.5)*aperture,3.6);
        }
        vec3 light=behindWindow(q,aperture,eye,sky,power,uSun,night,seed,uPixel*aperture,brief);
        gl_FragColor=vec4(light,1.);
      }`;
    const material = new T.ShaderMaterial({vertexShader,fragmentShader,uniforms:{
      uReference:{value:reference},uMode:{value:0},uUnit:{value:0},uPixel:{value:.02},uEyeX:{value:0},uSun:{value:new T.Vector3()}
    }});
    const mesh = new T.Mesh(new T.PlaneGeometry(),material);
    mesh.frustumCulled=false;
    const target = new T.WebGLRenderTarget(cols,cols,{type:T.FloatType,depthBuffer:false});
    const pixels = new Float32Array(cols*cols*4);
    const read=()=>{
      renderer.setRenderTarget(target);
      renderer.render(mesh,camera);
      renderer.readRenderTargetPixels(target,0,0,target.width,target.height,pixels);
      if(gl.getError()!==gl.NO_ERROR)throw Error('WebGL error');
    };
    const results=[],motion=[];
    for (const compact of [false,true]) {
      const manager = new T.LoadingManager();
      const tables=await loadWindows({manager,loader:new T.TextureLoader(manager),compact});
      const u=material.uniforms;
      Object.assign(u,tables);
      target.setSize(cols,rows);
      u.uMode.value=0;
      read();
      let maxError=0;
      for(let i=0;i<raw.length/12;++i){
        const delta=Math.abs(pixels[4*i]-raw[12*i+7]);
        if (!(delta<.00015 && pixels[4*i+1]===raw[12*i+11] && pixels[4*i+2]>.9999))
          throw Error('Mismatch at ray '+i+' from room '+raw[12*i+3]+' by '+delta+' m');
        maxError=Math.max(maxError,delta);
      }
      target.setSize(cols,cols);
      function energy(mode,pixel,z){
        u.uMode.value=mode;u.uPixel.value=pixel;u.uSun.value.set(.32,.42,z).normalize();
        read();
        let Y=0;
        for(let i=0;i<pixels.length;i+=4){
          if(!(pixels[i]>=0&&pixels[i+1]>=0&&pixels[i+2]>=0))throw Error('Negative or NaN radiance');
          Y+=.2126*pixels[i]+.7152*pixels[i+1]+.0722*pixels[i+2];
        }
        return Y/(cols*cols);
      }
      for(const [i,variant] of ['regular','balcony','arcade'].entries()){
        u.uUnit.value=i;
        const day=energy(1,.02,.9), shadow=energy(1,.02,-.9), indirect=energy(3,.02,-.9);
        const night=energy(2,.02,.9), distant=energy(1,.61,.9), nightFar=energy(2,.61,.9);
        const result={compact,variant,rays:raw.length/12,maxError,day,shadow,night,distant,nightFar};
        if(!(day>shadow && shadow>0 && Math.abs(shadow-indirect)<1e-5 && night>0))
          throw Error('Irradiance check failed '+JSON.stringify(result));
        if(!(Math.abs(distant/day-1)<.14 && Math.abs(nightFar/night-1)<.15))
          throw Error('Filtered radiance check failed '+JSON.stringify(result));
        results.push(result);
      }
      // Fit the depth of a visible interior light from its apparent motion across
      // the pane. This measures actual shader output after fitting and mirroring.
      u.uUnit.value=0;
      u.uMode.value=4;
      u.uPixel.value=1/cols;
      let xx=0,xm=0,previous=-Infinity;
      for(let i=-12;i<=12;i++){
        const x=i*.05;
        u.uEyeX.value=x;
        read();
        let area=0,moment=0;
        for(let j=0;j<pixels.length;j+=4){
          const weight=Math.min(1,Math.max(0,pixels[j]-1));
          area+=weight;
          moment+=weight*(((j/4)%cols+.5)/cols-.5)*2.56;
        }
        const center=moment/area;
        if(!(area>500&&center>previous))throw Error('Non-monotonic lamp motion at x='+x);
        previous=center;
        xx+=x*x;
        xm+=x*center;
      }
      const slope=xm/xx, measured=3.6*slope/(1-slope);
      // Perspective displaces the centre of a projected spheroid relative to
      // the projection of its centre. Use the depth radius, in fitted metres.
      // Fixed fixture: the Reader plan, with the fourth PCG sample of key 71.
      const fit=.899+.225*(10830604/16777216),depth=1.94*fit,radius=.231*fit;
      const expected=depth-radius*radius/(3.6+depth);
      const error=Math.abs(measured-expected);
      if(!(error<.012))throw Error('Lamp projection error of '+error+' m');
      motion.push({compact,depth,expected,measured,error});
      for(const uniform of Object.values(tables))uniform.value.dispose();
    }
    renderer.dispose();
    return {results,motion};
  });
  console.table(report.results);
  console.table(report.motion);
  if (process.env.WINDOW_PROFILE==='1') {
    const timing=await page.evaluate(async()=> (await import('/benchmark.mjs')).benchmark());
    console.log(timing.gpu);
    console.table(timing.rows);
  }
} finally {
  if (browser) await browser.close();
  rmSync(work,{recursive:true,force:true});
}
