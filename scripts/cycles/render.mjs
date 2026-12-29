/** Isolated WebGL2 check using the production sunlight, camera and local pavers. */
import { chromium } from 'playwright-core';
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { strict as assert } from 'node:assert';
const root=fileURLToPath(new URL('../../',import.meta.url));
const compact=process.argv.includes('--compact');
const civic=process.argv.includes('--civic');
const capture=process.env.CYCLE_CHECK_DIR;
const sky=process.env.CYCLE_REFLECTION!=='off';
if(capture) await mkdir(capture,{recursive:true});
const exe=process.env.CHROME||'/usr/bin/google-chrome';
const browser=await chromium.launch({executablePath:existsSync(exe)?exe:undefined,headless:true,
  args:['--enable-gpu','--ignore-gpu-blocklist','--use-gl=angle','--use-angle=gl']});
const frames=[
  ['side',[2.41,.872,.58],[0,.549,.536],36,8.22,'market'],
  ['three-quarter',[1.45,1.3,-1.46],[0,.524,.37],40,6.79,'market'],
  ['fork',[.7,.884,-.422],[0,.592,-.061],49,7.33,'market'],
  ['drive',[.746,.499,.934],[.021,.381,.867],42,7.48,'market'],
  ['seat',[.325,1.16,1.26],[0,.86,.854],42,7.81,'market'],
  ['controls',[-.38,1.505,.646],[0,1.015,.136],45,8.09,'market'],
  ['courier',[-2.176,1.2,1.76],[0,.532,.592],39,7.7,'courier'],
  ['pannier',[-.826,1.047,1.572],[-.048,.67,1.175],35,7.37,'courier'],
  ['lamp',[-.385,1.09,-.484],[0,.749,.1],45,6.72,'courier'],
  ['rack',[2.55,1.59,-2.57],[0,.46,.17],44,8.2,'row'],
  ['rear',[-2.51,1.4,3.3],[0,.53,.671],43,6.4,'row'],
  ['street',[1.8,1.62,8.6],[0,.56,.54],33,8.1,'row'],
  ['distance',[-3.45,1.53,-21],[0,.6,.33],25,8.1,'row'],
  ['night',[-1.451,1.726,-2.73],[0,.446,.389],42,22.1,'row'],
];
const cold=process.env.CYCLE_VIEWS?.split(',');
const errors=[];
try{
  const page=await browser.newPage({isMobile:compact,hasTouch:compact,deviceScaleFactor:1,
    viewport:{width:compact?844:1536,height:compact?530:960}});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.route('**/*',async route=>{
    const {origin,pathname}=new URL(route.request().url());
    if(origin!=='http://cycles.test')return route.abort();
    if(pathname==='/')return route.fulfill({contentType:'text/html',body:`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;overflow:hidden}canvas{display:block}</style><script type="importmap">{"imports":{"three":"/three/build/three.module.js","three/addons/":"/three/examples/jsm/"}}</script><canvas id="stage"></canvas>`});
    let file;
    if(pathname.startsWith('/src/'))file=join(root,pathname);
    if(pathname.startsWith('/three/'))file=join(root,'node_modules',pathname);
    if(/^\/(cycles|fieldmats|surfaces)\//.test(pathname))file=join(root,'public',pathname);
    if(!file||!file.startsWith(root)||!existsSync(file)){errors.push(pathname);return route.abort();}
    return route.fulfill({path:file});
  });
  await page.goto('http://cycles.test/');
  const report=await page.evaluate(async ({compact,sky,civic})=>{
    const T=await import('three');
    const {createCycles}=await import('/src/cycles/index.js');
    const {lightRig}=await import('/src/base/day.js');
    const {solar}=await import('/src/light/solar.js');
    const {softenShadows}=await import('/src/light/penumbra.js');
    const {createFieldSurfaces}=await import('/src/fieldmats/index.js');
    const {createSurfaces}=await import('/src/surfaces/index.js');
    const {getRenderer,film}=await import('/src/view/film.js');
    const {finishes}=await import('/src/home/shell.js');
    const manager=new T.LoadingManager(),loader=new T.TextureLoader(manager);
    const ready=new Promise((resolve,reject)=>{ manager.onLoad=resolve; manager.onError=reject; });
    const field=createFieldSurfaces(loader,{compact});
    const materialBook=finishes(createSurfaces({load:()=>new T.Texture()}));
    const canvas=document.querySelector('canvas'),renderer=getRenderer(canvas);
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(40,innerWidth/innerHeight,.038,26000);
    const rig=lightRig(),tier=compact?1:3,sun=solar(scene,renderer,rig,tier);
    const shadows=civic?(await import('/src/light/blocks.js')).streetShadow(renderer,rig,tier):null;
    const lane=civic?(await import('/src/light/civic.js')).civicLight(scene,rig,shadows,renderer,sun,tier):null;
    // The civic shader's central region is sheltered under the apartment.
    // Put this test court on an open part of the promenade.
    const east=civic?42:0,site=new T.Group(),world=([x,y,z])=>[x+east,y,z];
    site.position.x=east;scene.add(site);
    const view=film(renderer,scene,camera,rig,tier);
    softenShadows(tier);
    const empty=new T.DataTexture(new Uint8Array([0,0,0,0]),1,1);
    empty.needsUpdate=true;
    view.clouds={render:()=>empty};view.resize(innerWidth,innerHeight);
    const paint=field('paving');
    const floor=new T.PlaneGeometry(72,72);
    const uv=floor.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setXY(i,(uv.getX(i)-.5)*72,(uv.getY(i)-.5)*72);
    const paved=new T.Mesh(floor,paint);paved.rotation.x=-Math.PI/2;paved.receiveShadow=true;site.add(paved);
    // The reference stage has a neutral plaster return to show reflected color.
    const walls=field('stucco');
    for(const s of [-1,1]){
      const wallGeo=new T.BoxGeometry(.45,3.2,12);
      const wallUV=wallGeo.attributes.uv;
      for(let i=0;i<wallUV.count;i++)wallUV.setXY(i,wallUV.getX(i)*12,wallUV.getY(i)*3.2);
      const wall=new T.Mesh(wallGeo,walls);
      wall.position.set(s*5.5,1.6,1.0);wall.receiveShadow=true;site.add(wall);
      if(civic)shadows.add(wall);
    }
    const bench=new T.Group();site.add(bench);
    const start=performance.now(),ticks=[start];
    let frame;
    function tick(){ticks.push(performance.now());frame=requestAnimationFrame(tick);}
    frame=requestAnimationFrame(tick);
    const cycles=await createCycles({manager,field,loader,compact},materialBook);
    const factoryEnd=performance.now();
    const five=cycles.rack(5);
    for(const [i,p] of five.userData.slots.entries()){
      if(i===1)continue;
      const bike=cycles.bicycle(i===0?1:i);
      bike.position.fromArray(p);five.add(bike);
    }
    const one=i=>{const rack=cycles.rack(1);rack.add(cycles.bicycle(i));return rack;};
    const sets={market:one(0),courier:one(1),row:five};
    cancelAnimationFrame(frame);
    const end=performance.now(),generated=end-start;
    ticks.push(end);
    const setup={factoryMs:factoryEnd-start,placementMs:end-factoryEnd,callbacks:ticks.length-2,
      largestGapMs:Math.max(...ticks.slice(1).map((v,i)=>v-ticks[i]))};
    bench.add(...Object.values(sets));
    await ready;
    if(civic)lane.decorate(site);
    const pmrem=new T.PMREMGenerator(renderer);
    let environment;
    function stage({eye,target,fov,hour,set}){
      for(const [key,node] of Object.entries(sets))node.visible=key===set;
      camera.position.fromArray(world(eye));camera.fov=fov;camera.updateProjectionMatrix();camera.lookAt(...world(target));
      camera.updateMatrixWorld(true);
      rig.set(hour,0);sun.update(camera.position);
      // Keep the sun vector and shadow footprint, translating the apartment
      // focus down to the origin of this isolated street sample.
      const to=new T.Vector3(east,.59,.41), delta=to.clone().sub(sun.key.target.position);
      sun.key.target.position.copy(to);sun.key.position.add(delta);
      scene.background=rig.uniforms.uAir.value.clone().multiplyScalar(.84);
      if(civic){
        scene.updateMatrixWorld(true);
        lane.update({motor:{h:54}});
        shadows.update(camera,true);
        if(sky)lane.next(camera,true);
      }else if(sky){
        scene.environment=null;
        bench.visible=false;
        environment?.dispose();
        environment=pmrem.fromScene(scene,0,.055,50,{position:new T.Vector3(0,1.2,.49),size:128});
        scene.environment=environment.texture;
        scene.environmentIntensity=.60;
        bench.visible=true;
      }
      scene.updateMatrixWorld(true);
      view.render(.016,true,true);
    }
    window.framesForCycles=({eye,target,fov,hour,set,capture})=>{
      stage({eye,target,fov,hour,set});
      const image=capture?canvas.toDataURL('image/png').split(',')[1]:null;
      const gl=renderer.getContext(),sample=new Uint8Array(4);
      gl.readPixels(Math.floor(innerWidth*.5),Math.floor(innerHeight*.5),1,1,gl.RGBA,gl.UNSIGNED_BYTE,sample);
      return {image,center:[...sample],glError:gl.getError(),calls:renderer.info.render.calls,triangles:renderer.info.render.triangles};
    };
    window.distanceForCycles=distance=>{
      camera.position.set(east+distance,.001,0);
      camera.lookAt(east,0,0);camera.updateMatrixWorld(true);
      for(const child of sets.market.children)if(child.isLOD){child.update(camera);return child.getCurrentLevel();}
    };
    const gl=renderer.getContext(),dbg=gl.getExtension('WEBGL_debug_renderer_info');
    const round=x=>Math.round(x*100)/100;
    window.reflectionForCycles=()=>{
      const shot={eye:[-.38,1.505,.646],target:[0,1.015,.136],hour:8.09,fov:45,set:'market'};
      stage(shot);
      const bell=new T.Vector3(east-.133,1.100,.167);
      const meter=new T.Vector3(east,1.095,.204);
      function region(p,r){
        const d=Math.max(2,Math.floor(r*camera.projectionMatrix.elements[5]*innerHeight*.5/camera.position.distanceTo(p)));
        const ndc=p.clone().project(camera),s=2*d+1,pixels=new Uint8Array(s*s*4);
        const x=Math.round((ndc.x+1)*innerWidth*.5),y=Math.round((ndc.y+1)*innerHeight*.5);
        gl.readPixels(x-d,y-d,s,s,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
        let sum=0,n=0,peak=0,mx=0,my=0,e=0;
        for(let dy=-d;dy<=d;dy++)for(let dx=-d;dx<=d;dx++){
          if(dx*dx+dy*dy>d*d)continue;
          const k=((dy+d)*s+dx+d)*4;
          const l=pixels[k]*.2126+pixels[k+1]*.7152+pixels[k+2]*.0722;
          sum+=l;peak=Math.max(l,peak);n++;
          const q=(l/255)**8;
          mx+=q*dx/d;my+=q*dy/d;e+=q;
        }
        return {mean:round(sum/n),peak:round(peak),highlight:[round(mx/e),round(my/e)]};
      }
      function sample(){
        view.render(.016,false,true);
        return {bell:region(bell,.019),screen:region(meter,.019)};
      }
      const reflected=sample(),intensity=scene.environmentIntensity,weight=lane?.u.uMewsWeight.value;
      scene.environmentIntensity=0;
      if(civic)lane.u.uMewsWeight.value=0;
      const without=sample();
      scene.environmentIntensity=intensity;
      if(civic)lane.u.uMewsWeight.value=weight;
      camera.position.set(east+.25,1.505,.635);camera.lookAt(...world(shot.target));camera.updateMatrixWorld(true);
      return {reflected,without,moved:sample(),glError:gl.getError()};
    };
    // Rendering and readback are timed together. The one-pixel read serializes
    // the CPU and the GPU, so these are wall-clock costs, independent of vsync.
    window.performanceForCycles=()=>{
      const data={},pixel=new Uint8Array(4),count=36;
      for(const [label,distance,visible] of [['empty',2.3,false],['detail',2.3,true],['street',8,true],['distant',21,true]]){
        stage({eye:[0,1.16,-distance],target:[0,.51,.38],hour:8.22,fov:72,set:'row'});
        bench.visible=visible;
        const times=[];
        for(let i=-8;i<count;i++){
          const t=performance.now();
          camera.position.x=east+Math.sin(i*.125)*.10;camera.lookAt(east,.51,.38);camera.updateMatrixWorld(true);
          view.render(1/60,true,false);
          gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
          if(i>=0)times.push(performance.now()-t);
        }
        times.sort((a,b)=>a-b);
        data[label]={medianMs:round((times[count/2-1]+times[count/2])*.5),
          p95Ms:round(times[Math.ceil(.95*count)-1]),samples:count,
          draws:renderer.info.render.calls,triangles:renderer.info.render.triangles};
        bench.visible=true;
      }
      return {times:data,glError:gl.getError()};
    };
    return {renderer:dbg?gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),
      generated,setup,compact,sky,civic,viewport:[innerWidth,innerHeight]};
  },{compact,sky,civic});
  report.views={};
  assert.deepEqual(report.viewport,compact?[844,530]:[1536,960]);
  for(const [name,eye,target,fov,hour,set] of frames) {
    if(cold&&!cold.includes(name))continue;
    const frame=await page.evaluate(data=>window.framesForCycles(data),{eye,target,fov,hour,set,capture:!!capture});
    assert.equal(frame.glError,0);
    if(capture)await writeFile(join(capture,name+'.png'),Buffer.from(frame.image,'base64'));
    delete frame.image;
    report.views[name]=frame;
  }
  report.levels=await page.evaluate(()=>[.45,7,25,100].map(window.distanceForCycles));
  report.reflection=await page.evaluate(()=>window.reflectionForCycles());
  assert.equal(report.reflection.glError,0);
  const {reflected,without,moved}=report.reflection;
  if(sky)assert.notEqual(reflected.bell.mean,without.bell.mean);
  else assert.equal(reflected.bell.mean,without.bell.mean);
  assert.ok(Math.abs(reflected.bell.highlight[0]-moved.bell.highlight[0])>.15);
  if(process.argv.includes('--perf')){
    report.performance=await page.evaluate(()=>window.performanceForCycles());
    assert.equal(report.performance.glError,0);
    const {detail,street,distant,empty}=report.performance.times;
    assert.ok(detail.triangles>street.triangles&&street.triangles>distant.triangles&&distant.triangles>empty.triangles);
  }
  assert.deepEqual(errors,[]);
  assert.deepEqual(report.levels,[0,1,2,3]);
  console.log(JSON.stringify(report,null,2));
}finally{
  await browser.close();
}
