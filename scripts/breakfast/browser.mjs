// Optional isolated WebGL2 photometry and timing test. The deployed experience
// supplies its own light transport, cameras, shadows and colour transform.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {chromium} from 'playwright-core';

const root=fileURLToPath(new URL('../../',import.meta.url));
const browser=await chromium.launch({
  executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',
  args:['--enable-gpu','--ignore-gpu-blocklist',...(process.platform==='linux'?['--use-angle=gl']:[])]
});
try {
  const page=await browser.newPage({viewport:{width:1200,height:900}});
  const failures=[];
  page.on('pageerror',err=>failures.push(String(err)));
  page.on('console',msg=>{if(msg.type()==='error')failures.push(msg.text())});
  // Neither a running app server nor a connection to a CDN is required.
  await page.route('**/*',async route=>{
    const {origin,pathname}=new URL(route.request().url());
    if(origin!=='https://table.test')return route.abort();
    if(pathname==='/')return route.fulfill({
      contentType:'text/html',body:`<!doctype html><script type="importmap">
      {"imports":{"three":"/node_modules/three/build/three.module.js",
      "three/addons/":"/node_modules/three/examples/jsm/"}}</script>`
    });
    const image=/^\/(breakfast|surfaces|chaircast)\//.test(pathname)||
      /^\/home\/carded(?:-small)?\.webp$/.test(pathname);
    if(!image&&!/^\/(src|node_modules\/three)\//.test(pathname))return route.abort();
    const filename=path.join(root,image?'public':'',pathname);
    const type=pathname.endsWith('.bin')?'application/octet-stream':
      image?(pathname.endsWith('.jpg')?'image/jpeg':'image/webp'):'text/javascript';
    return route.fulfill({body:await readFile(filename),contentType:type});
  });
  await page.goto('https://table.test/');
  const sample=await page.evaluate(async compact=>{
    const T=await import('three');
    const {RoomEnvironment}=await import('three/addons/environments/RoomEnvironment.js');
    const {createSurfaces}=await import('/src/surfaces/index.js');
    const {createBreakfast}=await import('/src/breakfast/index.js');
    const w=1200,h=900;
    const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
    renderer.setSize(w,h);
    renderer.toneMapping=T.ACESFilmicToneMapping;
    renderer.toneMappingExposure=1.1;
    renderer.shadowMap.enabled=true;
    renderer.shadowMap.type=T.PCFShadowMap;
    const gl=renderer.getContext(),debug=gl.getExtension('WEBGL_debug_renderer_info');
    const scene=new T.Scene(),cam=new T.PerspectiveCamera(31,w/h,.008,30);
    scene.environment=new T.PMREMGenerator(renderer).fromScene(new RoomEnvironment(),.1).texture;
    scene.environmentIntensity=.38;
    scene.background=new T.Color(0xdedbd3);
    const sun=new T.DirectionalLight(0xffe4c3,5);
    sun.target.position.set(0,.42,0);
    sun.castShadow=true;
    sun.shadow.mapSize.setScalar(4096);
    Object.assign(sun.shadow.camera,{left:-1.6,right:1.6,top:1.5,bottom:-1.5,near:.5,far:9});
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.radius=2;
    sun.shadow.bias=-.000045;
    sun.shadow.normalBias=.00062;
    scene.add(sun,sun.target,new T.HemisphereLight(0xdbecff,0xdabda2,.75));
    const manager=new T.LoadingManager(),loader=new T.TextureLoader(manager);
    const ready=new Promise((resolve,reject)=>{manager.onLoad=resolve;manager.onError=reject});
    const surface=createSurfaces(loader,{compact});
    const {chair,table}=await createBreakfast({surface,loader,compact});
    const floor=new T.Mesh(new T.PlaneGeometry(8,8),surface('floor'));
    const uv=floor.geometry.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*8,uv.getY(i)*8);
    floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;
    chair.position.set(.36,0,-.788);chair.rotation.y=-.52;
    scene.add(floor,chair,table);
    await ready;
    const metrics={compact,renderer:debug&&gl.getParameter(debug.UNMASKED_RENDERER_WEBGL)};
    const timer=gl.getExtension('EXT_disjoint_timer_query_webgl2');
    sun.position.set(1.66,2.7,-3.85);
    if(timer){
      const queries=[],ms=[];
      cam.fov=36;cam.updateProjectionMatrix();
      for(let i=-8;i<56;i++){
        const angle=.78+.008*i;
        cam.position.set(-2*Math.cos(angle),1.13,2*Math.sin(angle));
        cam.lookAt(0,.38,-.28);
        const q=gl.createQuery();
        gl.beginQuery(timer.TIME_ELAPSED_EXT,q);
        renderer.render(scene,cam);
        gl.endQuery(timer.TIME_ELAPSED_EXT);
        if(i>=0)queries.push(q);else gl.deleteQuery(q);
      }
      gl.flush();
      const start=performance.now();
      while(queries.length){
        await new Promise(resolve=>setTimeout(resolve,12));
        if(performance.now()-start>5000||gl.getParameter(timer.GPU_DISJOINT_EXT))throw Error('Invalid GPU timing');
        while(queries.length&&gl.getQueryParameter(queries[0],gl.QUERY_RESULT_AVAILABLE)){
          const q=queries.shift();
          ms.push(gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6);
          gl.deleteQuery(q);
        }
      }
      ms.sort((a,b)=>a-b);
      metrics.gpuMs={samples:ms.length,median:ms[28],p90:ms[50]};
    }
    // Compare the brightest half percent of the fired glaze with fixed camera
    // and two source positions. A third pass isolates the dark teapot by UV tile.
    chair.visible=false;
    cam.fov=31;cam.updateProjectionMatrix();
    cam.position.set(-.33,.619,.114);cam.lookAt(-.094,.52,-.11);
    function pixels(){
      renderer.render(scene,cam);
      const data=new Uint8Array(w*h*4);
      gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,data);
      return data;
    }
    const a=pixels();
    sun.position.x*=-1;
    const b=pixels();
    renderer.shadowMap.enabled=false;
    scene.background=new T.Color(0);
    const maskMaterial=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false});
    scene.traverse(p=>{
      if(!p.isMesh)return;
      const active=p.material.name==='Stoneware and orchard';
      const g=p.geometry,uv=g.attributes.uv,value=new T.BufferAttribute(new Float32Array(3*uv.count),3);
      if(active)for(let k=0;k<uv.count;k++){
        if(Math.floor(3*uv.getX(k))===1&&Math.floor(3*uv.getY(k))===2)value.setXYZ(k,1,1,1);
      }
      g.setAttribute('color',value);
      p.material=maskMaterial;
    });
    const mask=pixels();
    function centroid(data){
      const bins=new Uint32Array(766);
      let count=0;
      for(let i=0;i<mask.length;i+=4)if(mask[i]===255){
        bins[data[i]+data[i+1]+data[i+2]]++;count++;
      }
      let threshold=765,hits=bins[765];
      while(hits<count*.005)hits+=bins[--threshold];
      let x=0,y=0;
      for(let i=0;i<mask.length;i+=4){
        if(mask[i]===255&&data[i]+data[i+1]+data[i+2]>=threshold){
          x+=i/4%w;y+=Math.floor(i/4/w);
        }
      }
      return [x/hits,y/hits,count];
    }
    const [x,y,count]=centroid(a),[X,Y]=centroid(b);
    metrics.glazePixels=count;
    metrics.glintTravelPx=Math.hypot(x-X,y-Y);
    return metrics;
  },process.argv.includes('--compact'));
  assert.deepEqual(failures,[]);
  assert(sample.glazePixels>200000&&sample.glintTravelPx>50,'Check camera coverage and lighting response');
  console.log(sample);
} finally {
  await browser.close();
}
