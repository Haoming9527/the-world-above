// WebGL2 study, with the production film curve, civic lighting, reflection
// probes and street-integrated diffuse transport. No images are loaded as sets.
import {chromium} from 'playwright-core';
import {existsSync} from 'node:fs';
import {mkdir,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {strict as assert} from 'node:assert';
const root=fileURLToPath(new URL('../../',import.meta.url));
const portrait=process.argv.includes('--portrait');
const compact=portrait||process.argv.includes('--compact');
const cache=process.env.LOOP_CACHE?resolve(process.env.LOOP_CACHE):null;
const capture=process.env.LOOP_CHECK_DIR;
if(capture)await mkdir(capture,{recursive:true});
const exe=process.env.CHROME||'/usr/bin/google-chrome';
const browser=await chromium.launch({executablePath:existsSync(exe)?exe:undefined,headless:true,
  args:['--enable-gpu','--ignore-gpu-blocklist','--use-gl=angle','--use-angle=gl']});
const inspect=[[-1.203,1.572,-.987],[-2.27,1.364,-1.37],53,8.15];
const frames=[
  ['front',[.173,1.587,1.488],[0,1.45,-2.954],53,8.17],
  ['entry',[.361,1.636,-.45],[-.27,1.253,-3.36],62,6.377],
  ['wheel',...inspect],['spinning',...inspect,'spin'],['slow',...inspect,7.666],['rest',...inspect,9.866],
  ['dial',[-1.717,1.356,-1.001],[-2.071,1.205,-1.07],29,9.17],
  ['courier',[-.139,1.551,-1.273],[-.166,1.195,-3.071],48,8.97],
  ['lift',[-1.606,1.55,-3.666],[-.083,1.271,-3.091],57,8.37],
  ['ticket',[.478,1.556,-2.436],[.166,1.448,-2.863],41,8.78],
  ['bench',[1.087,1.595,-2.669],[-.544,1.337,-4.857],58,8.87],
  ['tools',[-1.41,1.594,-3.787],[-1.309,1.547,-5.01],55,8.17],
  ['vice',[.432,1.557,-3.707],[.416,1.085,-4.88],44,7.78],
  ['desk',[1.78,1.556,-.62],[2.166,1.086,-1.631],39,8.43],
  ['intake',[1.223,1.56,-2.632],[2.16,1.052,-1.701],43,8.18],
  ['apron',[1.193,1.478,-2.58],[2.682,1.37,-2.895],57,8.01],
  ['rail',[1.47,1.578,-3.467],[2.697,1.66,-3.172],58,8.36],
  ['stock',[1.298,1.571,-3.04],[2.256,1.365,-4.815],55,8.37],
  ['rims',[-1.03,1.629,-3.43],[-2.7,1.59,-3.53],61,8.71],
  ['pressure',[-1.993,1.426,-3.568],[-2.118,1.226,-4.577],38,8.18],
  ['wheel-night',inspect[0],inspect[1],53,21.1],
  ['night',[.116,1.574,.509],[-.14,1.429,-2.87],61,21.18],
  ['proxy',[.173,1.587,1.488],[0,1.45,-2.954],53,8.17,'distant'],
  ['proxy-night',[.116,1.574,.509],[-.14,1.429,-2.87],61,21.18,'distant'],
  ['far',[.164,1.731,44],[.12,1.69,-3.134],6,8.11,'distant'],
];
const only=process.env.LOOP_VIEWS?.split(',');
const errors=[];
try{
  const page=await browser.newPage({isMobile:compact,hasTouch:compact,deviceScaleFactor:1,
    viewport:{width:portrait?390:compact?844:1536,height:portrait?844:compact?530:960}});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text());}});
  await page.route('**/*',async route=>{
    const {origin,pathname}=new URL(route.request().url());
    if(origin!=='http://loop.test')return route.abort();
    if(pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;overflow:hidden}canvas{display:block}</style><script type="importmap">{"imports":{"three":"/three/build/three.module.js","three/addons/":"/three/examples/jsm/"}}</script><canvas id="stage"></canvas>'});
    let file;
    if(/^\/(src|scripts\/workshop)\//.test(pathname))file=join(root,pathname);
    if(pathname.startsWith('/three/'))file=join(root,'node_modules',pathname);
    if(/^\/(cycles|fieldmats|surfaces|workshop)\//.test(pathname))file=join(root,'public',pathname);
    if(cache&&/^\/light\/workshop\/[a-z]+\.(webp|json|bin)$/.test(pathname)){
      file=join(cache,pathname.split('/').pop());
    }
    if(!file||(!file.startsWith(root)&&!(cache&&file.startsWith(cache)))||!existsSync(file)){
      errors.push(pathname);return route.abort();
    }
    return route.fulfill({path:file});
  });
  await page.goto('http://loop.test/');
  const report=await page.evaluate(async ({compact,cache})=>{
    const T=await import('three');
    const {assets}=await import('/src/base/assets.js');
    const {attention}=await import('/src/controls/attention.js');
    const {fixture,frame,definition}=await import('/scripts/workshop/fixture.js');
    const {lightRig}=await import('/src/base/day.js');
    const {getRenderer,film}=await import('/src/view/film.js');
    const {solar}=await import('/src/light/solar.js');
    const {softenShadows}=await import('/src/light/penumbra.js');
    const {streetShadow}=await import('/src/light/blocks.js');
    const {civicLight}=await import('/src/light/civic.js');
    const {loadCache}=await import('/src/light/interior.js');
    const {streetIntegral}=await import('/src/light/street-bake.js');
    const depot=assets(()=>{},compact);
    const canvas=document.querySelector('canvas'),renderer=getRenderer(canvas);
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(48,innerWidth/innerHeight,.033,26000);
    camera.up.applyQuaternion(frame.q);
    const rig=lightRig(),tier=compact?1:3,sun=solar(scene,renderer,rig,tier);
    const shadows=streetShadow(renderer,rig,tier);
    const lane=civicLight(scene,rig,shadows,renderer,sun,tier);
    softenShadows(tier);
    const view=film(renderer,scene,camera,rig,tier);
    const empty=new T.DataTexture(new Uint8Array([0,0,0,0]),1,1);
    empty.needsUpdate=true;
    view.clouds={render:()=>empty};view.resize(innerWidth,innerHeight);
    const [{shop,envelope,assemblyMs},maps]=await Promise.all([fixture({depot,compact,local:false}),
      cache?loadCache(depot,'/light/workshop'):Promise.resolve(null)]);
    const {room,distant}=shop;
    const batchStart=performance.now();
    const transfer=streetIntegral([room],definition,maps,rig,{gain:1.07,base:.368});
    const batchMs=performance.now()-batchStart;
    if(transfer.stale)throw Error('Local study GI is stale.');
    const site=new T.Group();site.add(room,envelope,distant);scene.add(site);
    lane.decorate(site);
    shadows.register(envelope);
    shadows.register(distant,o=>!o.material.transparent);
    await depot.ready();
    const gl=renderer.getContext(),dbg=gl.getExtension('WEBGL_debug_renderer_info');
    const pixel=new Uint8Array(4);
    function read(){gl.readPixels(innerWidth>>1,innerHeight>>1,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);}
    let spinTime=null;
    function stage({eye,target,fov,hour,set}){
      // These are absolute times in the test spin. A filtered capture list
      // can omit either preceding frame and still reach the same pose.
      if(set==='spin'||typeof set==='number'){
        const seconds=set==='spin'?.166:set;
        if(set==='spin'||spinTime===null||seconds<spinTime){
          shop.update(30);shop.spin();spinTime=0;
        }
        shop.update(seconds-spinTime);spinTime=seconds;
      }else{
        shop.update(30);spinTime=null;
      }
      room.visible=set!=='distant';
      distant.visible=!room.visible;
      camera.position.copy(frame.point(...eye));
      camera.fov=fov;
      if(camera.aspect<1){
        const horizontal=target[0]===shop.wheel[0]?shop.inspect.horizontal:45;
        camera.fov=Math.min(106,Math.max(fov,360/Math.PI*Math.atan(Math.tan(horizontal*Math.PI/360)/camera.aspect)));
      }
      camera.updateProjectionMatrix();
      camera.lookAt(frame.point(...target));camera.updateMatrixWorld(true);
      rig.set(hour,0);sun.update(camera.position);transfer.update();
      scene.background=rig.uniforms.uAir.value.clone().multiplyScalar(.84);
      scene.updateMatrixWorld(true);
      lane.update({motor:{h:54}});shadows.update(camera,true);lane.next(camera,true);
      view.render(.016,true,true);
    }
    window.shot=options=>{
      stage(options);
      const image=options.capture?canvas.toDataURL('image/png').split(',')[1]:null;
      read();
      return {image,center:[...pixel],glError:gl.getError(),omega:shop.state.omega,
        calls:renderer.info.render.calls,triangles:renderer.info.render.triangles};
    };
    // Exercise the shipped gaze, touch projection and inspection transition
    // in the standalone study before the full street route is installed.
    window.enterInspection=()=>{
      const actor={flight:false,velocity:new T.Vector3(0,0,.5),sway:.9,align(){}};
      const input=attention(actor,camera,{},{play(){}});
      const eye=frame.point(...shop.inspect.eye),target=frame.point(...shop.wheel);
      const start=frame.point(-.976,1.62,-.983);
      const up=new T.Vector3(0,1,0).applyQuaternion(frame.q);
      const inverse=frame.mat.clone().invert();
      const action='spin';
      const stop=()=>shop.update(30);
      stop();
      input.add({id:action,label:'Spin the wheel',point:target,reach:1.8,radius:.36,
        enabled:()=>camera.position.clone().applyMatrix4(inverse).z<-.18,
        use:shop.spin,inspect:{...shop.inspect,eye,target,up}});
      const pose=q=>{
        camera.position.copy(q);camera.lookAt(target);camera.fov=71;
        camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
      };
      pose(frame.point(-2.225,1.624,.14));
      const throughGlass=input.gaze()?.id;
      pose(start);
      const touch=input.projected(innerWidth*.5,innerHeight*.5);
      const gaze=input.gaze();
      const activated=input.use(compact?touch:gaze);
      const transition=()=>{
        for(let i=0;i<41;i++){input.frame(1/60,71);shop.update(1/60);}
      };
      transition();
      const positionError=eye.distanceTo(camera.position);
      const facing=camera.getWorldDirection(new T.Vector3()).dot(target.clone().sub(eye).normalize());
      const turning=shop.running(),stopped=actor.velocity.length()===0&&actor.sway===0;
      const fov=camera.fov;
      input.back();transition();
      const returnError=start.distanceTo(camera.position);
      stop();
      return {throughGlass,touch:touch?.id,gaze:gaze?.id,activated,positionError,
        facing,turning,stopped,fov,returnError};
    };
    // Compare the same instant with the physical wires and with the optical
    // exposure. An empty wheel supplies the reference for actual RGB support.
    window.optics=()=>{
      shop.update(30);
      stage({eye:shop.inspect.eye,target:shop.wheel,fov:shop.inspect.vertical,hour:8.15,set:'spin'});
      const wires=room.getObjectByName('Thirty-two crossed spokes');
      const trail=room.getObjectByName('Time-integrated spokes');
      function snap(sharp,blur) {
        wires.visible=sharp;trail.visible=blur;
        view.render(1/60,false,true);
        const pixels=new Uint8Array(innerWidth*innerHeight*4);
        gl.readPixels(0,0,innerWidth,innerHeight,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
        return pixels;
      }
      const empty=snap(false,false);
      function changes(pixels){
        let sum=0,area=0,peak=0;
        for(let i=0;i<empty.length;i+=4){
          const d=Math.max(Math.abs(empty[i]-pixels[i]),
            Math.abs(empty[i+1]-pixels[i+1]),Math.abs(empty[i+2]-pixels[i+2]));
          sum+=d*d;
          if(d>=2)area++;
          peak=Math.max(peak,d);
        }
        return {area,rms:Math.sqrt(sum/(innerWidth*innerHeight)),peak};
      }
      const sharp=changes(snap(true,false)),blurred=changes(snap(false,true));
      shop.update(30);
      // A turned brass bell at the counter provides a curved specular probe.
      const target=[1.551,1.107,-1.460];
      const setBell=x=>stage({eye:[x,1.285,-.946],target,fov:31,hour:8.07});
      function patch(){
        view.render(1/60,false,true);
        const r=Math.max(12,Math.floor(.025*camera.projectionMatrix.elements[5]*innerHeight/
          camera.position.distanceTo(frame.point(...target))));
        const n=r*2+1,pixels=new Uint8Array(n*n*4);
        gl.readPixels((innerWidth>>1)-r,(innerHeight>>1)-r,n,n,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
        let sum=0,peak=0,centroid=0,mass=0,count=0;
        for(let y=-r;y<=r;y++)for(let x=-r;x<=r;x++){
          if(x*x+y*y>r*r)continue;
          const i=((y+r)*n+x+r)*4;
          const L=.2126*pixels[i]+.7152*pixels[i+1]+.0722*pixels[i+2];
          sum+=L;peak=Math.max(peak,L);count++;
          const w=(L/255)**6;
          centroid+=x*w;mass+=w;
        }
        return {average:sum/count,peak,highlight:centroid/(mass*r)};
      }
      setBell(1.769);
      const reflected=patch();
      const weight=lane.u.uMewsWeight.value;
      lane.u.uMewsWeight.value=0;
      const ambient=patch();
      lane.u.uMewsWeight.value=weight;
      setBell(1.27);
      const moved=patch();
      return {sharp,blurred,reflected,ambient,moved,glError:gl.getError()};
    };
    window.speed=()=>{
      const track=[];
      stage({eye:shop.inspect.eye,target:shop.wheel,fov:53,hour:8.15});
      for(const mode of ['empty','parked','spin']){
        room.visible=mode!=='empty';
        shop.update(30);
        if(mode==='spin')shop.spin();
        const t=[];
        for(let i=-8;i<32;i++){
          const a=performance.now();
          shop.update(1/60);
          camera.position.copy(frame.point(...shop.inspect.eye));camera.position.z+=.093*Math.sin(i*.122);
          camera.lookAt(frame.point(...shop.wheel));camera.updateMatrixWorld(true);
          transfer.update();view.render(1/60,false,true);read();
          if(i>=0)t.push(performance.now()-a);
        }
        t.sort((x,y)=>x-y);
        track.push([mode,t[16],t[30],gl.getError()]);
      }
      return track;
    };
    return {hash:transfer.meta?.hash,assemblyMs,batchMs,dimensions:[innerWidth,innerHeight],
      gpu:dbg?gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)};
  },{compact,cache:!!cache});
  console.log(report);
  for(const [name,eye,target,fov,hour,set] of frames){
    if(only&&!only.includes(name))continue;
    const result=await page.evaluate(options=>window.shot(options),{eye,target,fov,hour,set,capture:!!capture});
    assert.equal(result.glError,0);assert.equal(result.center[3],255);
    if(name==='spinning')assert.ok(result.omega>8);
    if(name==='rest')assert.equal(result.omega,0);
    if(capture)await writeFile(join(capture,name+'.png'),Buffer.from(result.image,'base64'));
    console.log(name,result.center.join(','),result.calls,result.triangles,result.omega.toFixed(2));
  }
  if(process.argv.includes('--optics')){
    const optics=await page.evaluate(()=>window.optics());
    console.log('Optical exposure and bell',optics);
    assert.equal(optics.glError,0);
    assert.ok(optics.sharp.area>0 && optics.blurred.area>0);
    assert.ok(optics.blurred.rms<optics.sharp.rms);
    assert.ok(optics.blurred.area>optics.sharp.area);
    assert.ok(Math.abs(optics.reflected.average-optics.ambient.average)>1);
    assert.ok(Math.abs(optics.reflected.highlight-optics.moved.highlight)>.01);
  }
  if(process.argv.includes('--perf')){
    const times=await page.evaluate(()=>window.speed());
    for(const step of times)assert.equal(step[3],0);
    console.log('Isolated median, p95 and GL status',times);
  }
  const nav=await page.evaluate(()=>window.enterInspection());
  console.log('Inspection',nav);
  assert.equal(nav.throughGlass,undefined);
  assert.equal(nav.gaze,'spin');assert.equal(nav.touch,'spin');
  assert.ok(nav.activated&&nav.turning&&nav.stopped);
  assert.ok(nav.positionError<1e-6&&nav.returnError<1e-6&&nav.facing>.999999);
  assert.ok(nav.fov>=53&&nav.fov<=106);
  assert.deepEqual(errors,[]);
}finally{await browser.close();}
