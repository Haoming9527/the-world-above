// These functions run inside a disposable Playwright document. No imports,
// exports or scene changes are required on the production side.
export function fixture(){
  const canvas=document.createElement('canvas'),gl=canvas.getContext('webgl2');
  if(!gl)throw Error('The allocation diagnostic requires WebGL2');
  const budget=window.__worldBudget;
  const textures=[];
  function bind(target){
    const t=gl.createTexture();
    gl.bindTexture(target,t);textures.push(t);
  }
  const test=(name,expected,actual)=>{
    if(expected!==actual)throw Error(name+' expected '+expected+' got '+actual);
  };
  bind(gl.TEXTURE_2D);
  gl.texStorage2D(gl.TEXTURE_2D,4,gl.RGBA8,8,4);
  gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,8,4,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(128));
  bind(gl.TEXTURE_CUBE_MAP);
  gl.texStorage2D(gl.TEXTURE_CUBE_MAP,3,gl.RGBA8,4,4);
  bind(gl.TEXTURE_3D);
  gl.texStorage3D(gl.TEXTURE_3D,3,gl.R8,4,4,4);
  bind(gl.TEXTURE_2D_ARRAY);
  gl.texStorage3D(gl.TEXTURE_2D_ARRAY,3,gl.R8,4,4,4);
  bind(gl.TEXTURE_2D);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,4,4,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  gl.generateMipmap(gl.TEXTURE_2D);
  const rb=gl.createRenderbuffer();
  gl.bindRenderbuffer(gl.RENDERBUFFER,rb);
  gl.renderbufferStorageMultisample(gl.RENDERBUFFER,4,gl.RGBA8,16,8);
  const vb=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,vb);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(8),gl.DYNAMIC_DRAW);
  gl.bufferSubData(gl.ARRAY_BUFFER,0,new Float32Array(8),1,2);
  const shot=budget.checkpoint('fixture');
  test('GL error',gl.NO_ERROR,gl.getError());
  test('2D, cube, 3D, array and mutable mips',172+504+73+84+84,shot.byKind.texture);
  test('4x MSAA',2048,shot.byKind.renderbuffer);
  test('buffer',32,shot.byKind.buffer);
  test('uploads',128+32+8,shot.uploaded);
  const bc=gl.getExtension('WEBGL_compressed_texture_s3tc_srgb');
  if(bc){
    bind(gl.TEXTURE_2D);
    const fmt=bc.COMPRESSED_SRGB_S3TC_DXT1_EXT;
    gl.texStorage2D(gl.TEXTURE_2D,3,fmt,16,8);
    gl.compressedTexSubImage2D(gl.TEXTURE_2D,0,0,0,16,8,fmt,new Uint8Array(64));
    const extra=budget.checkpoint('BC1');
    test('BC1 support',gl.NO_ERROR,gl.getError());
    test('compressed mips',64+16+8,extra.live-shot.live);
    test('compressed payload',64,extra.uploaded-shot.uploaded);
  }
  const bc7=gl.getExtension('EXT_texture_compression_bptc');
  if(bc7){
    bind(gl.TEXTURE_2D);
    const before=budget.checkpoint('BC7 control');
    const fmt=bc7.COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT;
    gl.texStorage2D(gl.TEXTURE_2D,3,fmt,16,8);
    gl.compressedTexSubImage2D(gl.TEXTURE_2D,0,0,0,16,8,fmt,new Uint8Array(128));
    const extra=budget.checkpoint('BC7');
    test('BC7 support',gl.NO_ERROR,gl.getError());
    test('BPTC mips',128+32+16,extra.live-before.live);
    test('BPTC payload',128,extra.uploaded-before.uploaded);
  }
  for(const t of textures)gl.deleteTexture(t);
  gl.deleteRenderbuffer(rb);gl.deleteBuffer(vb);
  test('balance',0,budget.checkpoint('end').live);
  test('coverage',0,budget.finish().warnings.length);
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return {bytes:shot.live,uploaded:shot.uploaded,bc1:!!bc,bc7:!!bc7};
}

export async function visit({frames=6,startupOnly=false}={}){
  const b=window.__worldBudget;
  const a=window.app;
  if(!a)throw Error(document.querySelector('#curtain')?.innerText||'Application failed to start');
  const {renderer,camera,settings,user,home,time,land,traffic,stations,railtime}=a;
  const gl=renderer.getContext();
  const debug=gl.getExtension('WEBGL_debug_renderer_info');
  const timer=gl.getExtension('EXT_disjoint_timer_query_webgl2');
  const tier=settings.tier;
  // Keep the real device resolution and terrain streaming policy. Only
  // suspend the camera simulation once the ordinary startup has run.
  Object.assign(time,{freeze:true,meter:true,snap:false});
  const device={
    renderer:debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):null,
    vendor:debug?gl.getParameter(debug.UNMASKED_VENDOR_WEBGL):null,
    version:gl.getParameter(gl.VERSION),maxSamples:gl.getParameter(gl.MAX_SAMPLES),
    maxTextureSize:renderer.capabilities.maxTextureSize,context:gl.getContextAttributes(),
    memoryGB:navigator.deviceMemory,cores:navigator.hardwareConcurrency,ua:navigator.userAgent,
    w:innerWidth,h:innerHeight,dpr:devicePixelRatio,timer:!!timer,settings:{...settings}
  };
  const now=()=>performance.now(),raf=()=>new Promise(r=>requestAnimationFrame(r));
  const first=now();
  const tileModes=()=>land.ground.parts.map(p=>{
    const t=p.u.uTile.value;
    return !t||t===land.ground.uniforms.uLand.value?'base':t.isCompressedTexture?'compressed':'original';
  });
  const tiles=()=>tileModes().filter(mode=>mode!=='base').length;
  const pending=async()=>{
    const promise=land.ground.pendingDetail;
    if(!promise?.then)return false;
    let expiry;
    try{
      const timeout=new Promise((resolve,reject)=>{
        expiry=setTimeout(()=>reject(Error('Terrain replacement timed out at Q'+settings.tier)),60000);
      });
      await Promise.race([promise,timeout]);
    }finally{clearTimeout(expiry)}
    return true;
  };
  device.dynamicTerrain='pendingDetail' in land.ground;
  await pending();
  if(!settings.compact&&renderer.capabilities.maxTextureSize>=4096){
    while(tiles()<4){
      if(now()-first>30000)throw Error('Waiting for terrain detail, '+tiles()+' tiles loaded');
      await raf();
    }
  }
  device.streamFinished=now();
  device.tiles=tiles();
  let previousPrograms=new Set(renderer.info.programs);
  async function stage(title,prepare=null,frame=null,n=frames){
    b.begin(title);
    const before=now();
    prepare?.();
    const setup=now()-before;
    const starts=[],cpu=[],queries=[],gpu=[];
    let disjoint=false;
    for(let i=0;i<n;i++){
      await raf();
      frame?.(i);
      const q=timer?gl.createQuery():null;
      if(q)gl.beginQuery(timer.TIME_ELAPSED_EXT,q);
      const start=now();
      starts.push(start);
      a.draw(1/60);
      cpu.push(now()-start);
      if(q){
        gl.endQuery(timer.TIME_ELAPSED_EXT);
        queries.push(q);
      }
    }
    // Keep the first few frames comparable. If this setting also replaces
    // textures asynchronously, draw once more when the new set is ready.
    const waitStart=now();
    let settleMs=0,afterSwap=null;
    if(await pending()){
      settleMs=now()-waitStart;
      await raf();
      const at=now();a.draw(1/60);afterSwap=now()-at;
    }
    // A fence at the end of each stage isolates delayed GPU work. Sample
    // asynchronously rather than forcing the device idle after each draw.
    const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
    gl.flush();
    const end=now();
    let ready=false;
    while(!ready){
      await raf();
      const status=gl.clientWaitSync(fence,0,0);
      if(status===gl.WAIT_FAILED||now()-end>5000)throw Error('Unresponsive GPU at '+title);
      ready=status!==gl.TIMEOUT_EXPIRED;
    }
    gl.deleteSync(fence);
    const drain=now()-end;
    while(queries.length&&!gl.getQueryParameter(queries.at(-1),gl.QUERY_RESULT_AVAILABLE)&&now()-end<3000)await raf();
    if(timer)disjoint=gl.getParameter(timer.GPU_DISJOINT_EXT);
    for(const q of queries){
      const valid=!disjoint&&gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE);
      gpu.push(valid?gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6:null);
      gl.deleteQuery(q);
    }
    const error=gl.getError();
    if(error||gl.isContextLost())throw Error('GL error '+error+' at '+title);
    const {render,memory,programs}=renderer.info;
    const linked=programs.filter(p=>!previousPrograms.has(p)).map(p=>p.name||p.type||'program');
    previousPrograms=new Set(programs);
    const identify=now();
    b.describe(a);
    b.sample(title,{
      setup,starts,cpu,gpu,disjoint,drain,linked,tagging:now()-identify,
      tileModes:tileModes(),settleMs,afterSwap,
      tier:settings.tier,w:gl.drawingBufferWidth,h:gl.drawingBufferHeight,
      calls:render.calls,triangles:render.triangles,programs:programs.length,
      textures:memory.textures,geometries:memory.geometries,
      eye:camera.position.toArray(),hour:time.hour,t:time.elapsed
    });
  }
  function stand(x,h,z,heading=0,pitch=.03){
    traffic.pinned=null;
    user.pose([x,h,z],heading,pitch);
    user.align(0,true);
  }
  function shop(name){
    const {frame}=name==='cafe'?a.ward.cafe:a.ward.market[name];
    const p=frame.intrinsic(0,0,-1.7);
    stand(p.x,.119,p.z,frame.a,.01);
  }
  function align(){
    user.world.copy(camera.position);
    const {x,y,z}=user.world;
    user.p.set(2560*Math.atan2(x,2560-y),2560-Math.hypot(x,2560-y)-1.62,z);
    camera.getWorldDirection(user.forward);
    user.up.set(0,1,0).applyQuaternion(camera.quaternion);
    camera.updateMatrixWorld(true);
  }
  function platform(){
    const st=stations.get('rim-tamarind');
    traffic.pinned=null;
    camera.position.copy(st.point(-5.046,9.76,1.62));
    camera.up.copy(camera.position).sub(st.point(-5.046,9.76,.62)).normalize();
    camera.lookAt(st.point(-2.15,-4,1.422));
    time.elapsed=129.85;
    align();
  }
  function train(t,inside=false){
    time.elapsed=t;
    traffic.pinned='R01';
    const train=railtime.train('R01',t),M=train.cars[train.leadIndex].matrix;
    camera.position.set(0,2.72,inside?3.45:6.25).applyMatrix4(M);
    camera.up.setFromMatrixColumn(M,1);
    const focus=camera.position.clone();
    if(inside)focus.set(.39,1.957,-.03);
    else focus.set(0,2.41,17);
    camera.lookAt(focus.applyMatrix4(M));
    align();
  }
  await stage('Initial streaming');
  if(startupOnly){await raf();return {device,...b.finish()}}
  await stage('Balcony',()=>{home.state.slide=1;stand(.16,54,-6.06,0,.24)});
  await stage('Gallery',()=>stand(.23,54,5.4,Math.PI,.04));
  await stage('Street',()=>stand(-1.6,.119,-16,.15,.03));
  for(const s of ['cafe','workshop','grafts','archive'])await stage(s,()=>shop(s));
  if(a.intake?.stops?.water)await stage('Intake',()=>{
    traffic.pinned=null;user.pose(...a.intake.stops.water);user.align(0,true);
  });
  await stage('Arrival',platform,i=>{time.elapsed=116.3+i*1.27},12);
  await stage('Platform',platform);
  await stage('River train',()=>train(52));
  await stage('Cabin',()=>train(52,true));
  await stage('Tunnel',()=>train(136));
  await stage('Platform again',platform);
  const high=tier===3?2:3;
  for(const [i,q] of [high,1,tier===0?2:0,tier,high,tier].entries()){
    await stage('Setting '+(i+1)+' Q'+q,()=>a.display.setTier(q));
  }
  await stage('Return home',()=>{traffic.pinned=null;user.reset();user.align(0,true)});
  await raf();
  return {device,...b.finish()};
}

// Optional A/B verification. Executed after all timings and allocations have
// been captured. Read the real texture handles without involving image decode
// or colour conversion on a canvas. Keep only one mip in JS at a time.
export async function terrainDigest(reupload=false){
  if(!crypto.subtle)throw Error('TILES=1 requires localhost or a secure context');
  const {renderer,land}=window.app;
  const gl=renderer.getContext();
  const prev=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING);
  const fb=gl.createFramebuffer(),out=[];
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER,fb);
  try{
    for(const {i,j,u} of land.ground.parts){
      const texture=u.uTile.value,image=texture.image;
      const src=image.currentSrc||image.src;
      if(!src||(!src.includes('/geography/land-')&&!src.startsWith('blob:')))throw Error('This A/B comparison requires desktop WebP tiles');
      if(reupload){
        // Exercise Three's recovery path from the retained image, after
        // any temporary bitmap is closed and its object URL revoked.
        texture.dispose();texture.needsUpdate=true;renderer.initTexture(texture);
      }
      const handle=renderer.properties.get(texture).__webglTexture;
      if(!handle)throw Error('Missing GPU tile');
      const levels=1+Math.floor(Math.log2(Math.max(image.width,image.height)));
      const digest=[];
      for(let level=0;level<levels;level++){
        gl.framebufferTexture2D(gl.READ_FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,handle,level);
        const status=gl.checkFramebufferStatus(gl.READ_FRAMEBUFFER);
        if(status!==gl.FRAMEBUFFER_COMPLETE)throw Error('Unavailable texture level '+level+' status '+status);
        const w=Math.max(1,image.width>>level),h=Math.max(1,image.height>>level);
        const bytes=new Uint8Array(w*h*4);
        gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
        if(gl.getError()!==gl.NO_ERROR)throw Error('Readback failed for '+i+j+' level '+level);
        const hash=await crypto.subtle.digest('SHA-256',bytes);
        const hex=Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('');
        digest.push({w,h,hex});
      }
      const url=src.startsWith('blob:')?'/geography/land-'+i+j+'.webp':new URL(src).pathname;
      out.push({url,digest});
    }
  }finally{
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER,prev);
    gl.deleteFramebuffer(fb);
  }
  return out;
}
