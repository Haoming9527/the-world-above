import {ahead} from '../base/loader.js';
import {packArchitecture} from './pack.js';
import {Group,InstancedMesh,Mesh,SkinnedMesh,MeshDepthMaterial,DoubleSide,BackSide,FrontSide} from 'three';

// compile() visits color finishes, whereas the shadow renderer chooses
// depth programs at draw time. Submit one representative of each common
// caster without rendering a shadow map or uploading any geometry.
function casters(scene){
  const batch=new Group(),seen=new Set();
  const sides=[BackSide,FrontSide,DoubleSide];
  scene.traverse(o=>{
    const face=o.material;
    if(!o.isMesh||!face||Array.isArray(face))return;
    if(o.isSkinnedMesh&&!o.customDepthMaterial?.isMeshDepthMaterial)return;
    let depth=o.customDepthMaterial;
    const alphaTest=face.alphaToCoverage ? .5 : face.alphaTest;
    if(depth){
      if((!depth.isMeshDepthMaterial&&!depth.isShaderMaterial)||seen.has(depth))return;
      // WebGLShadowMap applies this cut even when a grove replaces the
      // fragment discard in onBeforeCompile. It still changes the key.
      depth.alphaTest=alphaTest;
      // Three's shadow pass honours the caster's explicit shadow side
      // even when the object supplies its own depth material.
      if(depth.isMeshDepthMaterial&&face.shadowSide!=null)depth.side=face.shadowSide;
      if(o.isSkinnedMesh){
        depth.map=face.map;
        depth.side=face.shadowSide??sides[face.side];
      }
      seen.add(depth);
    }else{
      if(!o.castShadow||face.transparent||face.displacementMap||face.alphaMap)return;
      const side=face.shadowSide??sides[face.side];
      // The balcony exposes single-sided rigid casters with positions only.
      // Three keys these separately from meshes that also carry normals.
      const normals=o.geometry.hasAttribute('normal');
      if(!normals&&(!o.userData.depthOnly||side!==BackSide||o.isInstancedMesh))return;
      const key=[side,normals,!!o.isInstancedMesh,!!o.instanceColor,!!face.map,!!alphaTest].join();
      if(seen.has(key))return;
      seen.add(key);
      depth=new MeshDepthMaterial({map:face.map||null,side,alphaTest:alphaTest||0});
    }
    const sample=o.isSkinnedMesh?new SkinnedMesh(o.geometry,depth):
      o.isInstancedMesh?new InstancedMesh(o.geometry,depth,0):new Mesh(o.geometry,depth);
    if(o.instanceColor)sample.instanceColor=o.instanceColor;
    batch.add(sample);
  });
  return batch;
}

// The railway cuts and street shaders now share their final terrain.
// Link this group while the station, promenade and gardens are built.
export function firstPass(app,peninsula){
  const {renderer,scene,camera,view,depot}=app;
  scene.traverse(o=>{
    if(o.isMesh&&!o.userData.depthOnly&&!o.userData.peninsulaIgnore)peninsula.attach(o.material);
  });
  if(!app.settings?.stream){
    const before=renderer.getRenderTarget();
    renderer.setRenderTarget(view.target);
    try{renderer.compile(scene,camera)}
    finally{renderer.setRenderTarget(before)}
  }

  // Pack completed static finishes while the link queue runs. No draw or
  // geometry submission has occurred yet, so there is only one GPU copy.
  packArchitecture(app);

  // The late housing atlas would otherwise wait for the link queue inside
  // texSubImage2D. Transfer it once that queue retires, before any draw.
  const upload=depot.uploadPlate,pending=[];
  depot.uploadPlate=t=>pending.push(t);
  return ()=>{
    depot.uploadPlate=upload;
    for(const t of pending)upload(t);
    pending.length=0;
  };
}

const tick=()=>new Promise(resolve=>setTimeout(resolve,10));
// Only request shader permutations belonging to the opening room. The
// normal render pass requests the exterior programs as they come into view.
// Keep the same light set, layer masks, material keys and colour target.
async function roomPrograms({renderer,scene,camera,view,home,land,settings},progress){
  const count=settings.parallel*5;
  const gl=renderer.getContext(),batch=new Group(),seen=new Set(),meshes=[];
  home.room.traverseVisible(o=>{
    if(!o.isMesh||o.userData.depthOnly||seen.has(o.material))return;
    seen.add(o.material);meshes.push(o);
  });
  for(let i=0;i<meshes.length&&!gl.isContextLost();i+=count){
    batch.children=meshes.slice(i,i+count);
    const before=renderer.getRenderTarget();
    renderer.setRenderTarget(view.target);
    try{renderer.compile(batch,camera,scene)}
    finally{renderer.setRenderTarget(before)}
    gl.flush();
    progress?.(i/meshes.length);
    await tick();
  }
  land.survey.fieldTracks?.(0,0);
}
export async function preflight(app,progress){
  if(app.settings?.stream)return roomPrograms(app,progress);
  const {renderer,scene,camera,view,quay,land,fleet,orchard,shadows,depot}=app;
  const before=renderer.getRenderTarget();
  const gl=renderer.getContext();
  renderer.setRenderTarget(view.target);
  try{
    renderer.compile(scene,camera);
    renderer.compile(casters(scene),camera,scene);
    quay.light.prepare();
    fleet.prepare();
    orchard.snyder.prepare();
    // Simplified solar proxies can have positions alone. Their program
    // omits HAS_NORMAL, even if another caster uses the same material.
    const bare=new Set();
    for(const proxy of shadows.scene.children){
      if(!proxy.isMesh||proxy.isInstancedMesh||proxy.geometry.hasAttribute('normal')||bare.has(proxy.material))continue;
      renderer.compile(proxy,camera);
      bare.add(proxy.material);
    }
  }finally{renderer.setRenderTarget(before)}

  // The close bicycle shader first appears when a visitor summons or
  // borrows a bike. Link it while the district programs are queued.
  // Streamed and low-memory boots keep the original on-demand path.
  if(app.bikes?.prepareWorkshop&&!app.settings?.compact&&!gl.isContextLost()){
    const bike=await app.bikes.prepareWorkshop();
    renderer.setRenderTarget(view.target);
    try{
      renderer.compile(bike,camera,scene);
      renderer.compile(casters(bike),camera,scene);
    }finally{renderer.setRenderTarget(before)}
  }

  // The first KHR completion poll can wait behind queued work on ANGLE.
  // Give that queue time to drain, including the first CPU chart read.
  let release;
  const start=new Promise(go=>{release=go});
  const warm=depot?.loader?.warm?.(renderer,start,progress);
  const pending=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
  if(pending)try{
    gl.flush();
    land.survey.fieldTracks?.(0,0);
    const stop=performance.now()+12000;
    do{
      await tick();
      if(gl.clientWaitSync(pending,0,0)!==gl.TIMEOUT_EXPIRED)break;
    }while(performance.now()<stop);
  }finally{gl.deleteSync(pending)}

  // Three r188's first getUniforms resolves both reflection tables. Access
  // only after completion. Future renderers can retain their own wait.
  progress?.(0);release();await warm;
  const programs=renderer.info.programs;
  if(!programs?.every(p=>p.isReady&&p.getUniforms)){
    renderer.setRenderTarget(view.target);
    try{await renderer.compileAsync(scene,camera)}
    finally{renderer.setRenderTarget(before)}
    return;
  }
  const stop=performance.now()+12000;
  while(!gl.isContextLost()&&programs.some(p=>!p.isReady())){
    if(performance.now()>=stop)return;
    await tick();
  }
  if(!gl.isContextLost())for(const p of programs)p.getUniforms();
}

// Keep GL allocation demand-driven. Reserve a bitmap's pixels during
// decode and release them on upload or expiry. On compact, the first five
// sources fit together. The café normals can follow as space comes free.
function nearbyTransfers({renderer,user,quay,ward},tiles){
  if(!tiles?.length)return;
  const {well}=quay,{motor}=well;
  const capacity=4*1024*1024;
  let expires=0,free=capacity;
  return ()=>{
    if(!tiles.length)return;
    if(!expires){
      const riding=motor.phase==='moving'&&motor.target===0&&well.aboard();
      const near=ward.market.grafts.group.visible&&(user.flight||user.p.y<motor.stops[1]-2);
      if(!riding&&!near)return;
      // Allow the full walking window after the actual 54 m ride.
      expires=performance.now()+18000+1000*motor.seconds;
    }
    const keep=expires-performance.now();
    if(keep<=0){tiles.length=0;return}
    while(tiles.length){
      const t=tiles.at(-1);
      const area=(t.image?.width||0)*(t.image?.height||0);
      if(!area||area>capacity||renderer.properties.has(t)&&renderer.properties.get(t).__webglTexture){
        tiles.pop();continue;
      }
      if(area>free)return;
      tiles.pop();
      free-=area;
      const release=()=>{free+=area};
      ahead(renderer,t,keep,release).then(ok=>{if(!ok)release()});
      return;
    }
  };
}

// A flight to the water can put the shops into a reflection probe
// before the first lift ride. Start warming that district between
// frames once the opening settles. A drawing material always has
// an ordinary image available if it beats the queue.
function districtTransfers({renderer,settings,user,home,quay},tiles,nearby){
  const ready=t=>renderer.properties.has(t)&&renderer.properties.get(t).__webglTexture;
  const {well}=quay;
  let elapsed=0,delay=0,queue,preparing=false;
  const idle=(action,maximum)=>{
    if(globalThis.requestIdleCallback)return requestIdleCallback(action,{timeout:maximum});
    return setTimeout(action,4);
  };
  function initialise(){
    const area=t=>(t.image?.width||0)*(t.image?.height||0);
    queue=tiles.filter(t=>area(t)>0&&!ready(t)).sort((a,b)=>area(a)-area(b));
    tiles.length=0;
  }
  async function next(){
    while(queue.length){
      const t=queue.pop();
      if(ready(t))continue;
      await ahead(renderer,t);
      if(ready(t)||typeof ImageBitmap!=='function'||!(t.image instanceof ImageBitmap))continue;
      // Decoding finishes on its own clock. Wait for a fresh idle period
      // instead of competing with the main render on promise resolution.
      idle(()=>{
        try{
          if(t.image instanceof ImageBitmap&&!ready(t)&&settings.tier>=2&&!renderer.getContext().isContextLost())
            renderer.initTexture(t);
        }finally{preparing=false}
      },160);
      return;
    }
    preparing=false;
  }
  return (dt=0)=>{
    if(!dt||settings.tier<2)return;
    if(queue?.length===0&&!preparing)return nearby?.();
    elapsed+=Math.min(.125,dt);
    const close=user.flight||home.state.door||well.motor.phase==='moving'&&well.motor.target===0;
    if(!close&&elapsed<3.4)return;
    if(preparing)return;
    if(delay>0){delay--;return}
    if(!queue)initialise();
    if(!queue.length)return;
    preparing=true;
    delay=close?0:1;
    idle(next,close?42:160);
  };
}

// The descending passenger brings the shops into the reflection probe.
// Spread their first texture transfers over the ride without creating
// substitute materials or another source image.
export function streetTransfers(app){
  const {quay,ward,civic,herbs,renderer,settings}=app;
  const tiles=app.depot?.loader?.district;
  const nearby=nearbyTransfers(app,app.depot?.loader?.nearby);
  if(tiles?.length&&!settings.compact)return districtTransfers(app,tiles,nearby);
  if(nearby)return nearby;
  const {well}=quay,{motor}=well;
  let pending,queued=false;
  const prepared=new Map();
  const ready=t=>renderer.properties.has(t)&&renderer.properties.get(t).__webglTexture;
  function collect(){
    const batch=new Set(),{grafts,archive,workshop}=ward.market;
    const add=t=>{
      if(t?.image instanceof HTMLImageElement&&t.image.width*t.image.height>=196608&&!ready(t))batch.add(t);
    };
    for(const root of [grafts.room,archive.room,ward.cafe.room,workshop.room,civic.group])root.traverse(o=>{
      const m=o.material;
      if(m){add(m.map);add(m.normalMap);add(m.roughnessMap)}
    });
    const foliage=herbs?.group?.children[0]?.material?.uniforms?.herbarium?.value;
    if(foliage&&!ready(foliage))ahead(renderer,foliage);
    if(settings.compact){
      for(const t of batch)ahead(renderer,t);
      pending=[];
      return;
    }
    pending=[...batch].sort((x,y)=>x.image.width*x.image.height-y.image.width*y.image.height);
    prepare();
  }
  // Two outstanding decodes overlap the next idle callback. Keep the GL
  // transfers to one per drawn frame. Each completed upload frees its bitmap.
  function prepare(){
    for(const t of pending.slice(-2))if(!prepared.has(t)&&!ready(t))prepared.set(t,ahead(renderer,t));
  }
  async function next(){
    while(pending.length){
      const t=pending.pop();
      if(ready(t))continue;
      await (prepared.get(t)??ahead(renderer,t));
      if(!ready(t))renderer.initTexture(t);
      break;
    }
    prepare();
    queued=false;
  }
  return ()=>{
    if(pending?.length===0||queued||(!settings.compact&&settings.tier<2)||
       motor.phase!=='moving'||motor.target!==0||!well.aboard())return;
    if(!pending)collect();
    if(!pending.length)return;
    queued=true;
    if(globalThis.requestIdleCallback)requestIdleCallback(next,{timeout:24});
    else setTimeout(next,0);
  };
}
