import * as T from 'three';
import {crossing} from './walk.mjs';
import {S,Z,grade} from '../../src/fold/route.js';

const locations=[
  ['balcony',.32,54,-5.67,-.31,-.22],
  ['approach',82.764,.119,-127,-.084,.011],
  ['hanger',84.542,4.401,-186,-.04,.139],
  ['mesh',85.13,5.069,-219,-1.242,-.49],
  ['landing',82.454,.119,-347,3.12,-.11],
  ['bench',80.937,.119,-333.71,.746,-.18]
];

function look(a,[name,s,h,z,yaw,pitch,eye=1.62],hour=6.3){
  a.time.elapsed=49.85;a.time.choose(hour,0);a.time.snap=true;
  a.user.pose([s,h,z],yaw,pitch,eye);
  const c=a.camera;
  c.fov=innerWidth<innerHeight?79:58;c.updateProjectionMatrix();
  a.draw(.016);a.draw(.016);
  const matrix=new T.Matrix4().multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse);
  const f=new T.Frustum().setFromProjectionMatrix(matrix,c.coordinateSystem,c.reversedDepth);
  let draws=0,triangles=0;
  a.bridge.group.traverseVisible(o=>{
    if(!o.isMesh||!f.intersectsObject(o))return;
    ++draws;
    const n=o.geometry.index?.count??o.geometry.attributes.position.count;
    triangles+=(o.isInstancedMesh?o.count:1)*n/3;
  });
  const error=a.renderer.getContext().getError();
  if(error)throw Error('GL error '+error+' at '+name);
  return {name,draws,triangles};
}

function inputs(a){
  const {user,world,input}=a;
  const key=(code,on)=>dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code,bubbles:true,cancelable:true}));
  const poll=n=>{for(let i=0;i<n;i++)user.tick(1/30,input.poll(1/30),world,true)};
  user.pose([S,.119,-128],0,0);
  key('KeyW',true);key('ShiftLeft',true);poll(124);
  key('KeyW',false);key('ShiftLeft',false);poll(15);
  const run=-128-user.p.z;
  user.pose([S,grade(66),Z(66)],0,-.172);
  const send=(event,dy)=>a.canvas.dispatchEvent(new PointerEvent(event,{
    pointerType:'touch',pointerId:71,clientX:126,clientY:innerHeight*.667+dy,
    bubbles:true,button:0,cancelable:true
  }));
  send('pointerdown',0);send('pointermove',-91);poll(60);
  send('pointerup',-91);poll(15);
  const touch=Z(66)-user.p.z;
  if(run<14||touch<2.6)throw Error('Motion failed '+[run,touch]);
  return {run,touch};
}

// The river and lens process half-float results. Check the source, the
// water composite and the scattered-light pyramid before display mapping.
function scan(a){
  const views=[
    [0,-3.23,.15,-.91,1.94],[5,-2.55,1.2,-.3,1.62],[40,2.55,-.96,-.26,1.62],
    [92,-2.569,1.45,-.362,1.032],[86,-2.569,.446,-.124,1.032],[83,2.546,-.49,-.239,1.18],
    [128,2.5,-1.72,-.337,1.22],[111,0,3.55,.49,1.62],[214.95,-.217,3.12,-.11,1.62],
    [208,.026,1.09,-.39,1.62],[200.3,2.22,2.981,-.832,1.62],[154,-2.51,1.23,-.84,1.62]
  ];
  const {renderer,view}=a;
  let frames=0,targets=0;
  const storage=new Map();
  for(const [t,x,yaw,pitch,eye] of views)for(const hour of [6.3,12,17.7,22]){
    look(a,['grazing',S+x,grade(t),Z(t),yaw,pitch,eye],hour);
    frames++;
    for(const target of [view.target,view.u.uFrame.value.renderTarget,view.u.uScattered.value.renderTarget,view.field.targets.frame]){
      if(!target||target.texture.type!==T.HalfFloatType)continue;
      const {width,height}=target;
      const size=width*height*4;
      if(!storage.has(size))storage.set(size,new Uint16Array(size));
      const pixels=storage.get(size);
      renderer.readRenderTargetPixels(target,0,0,width,height,pixels);
      for(let j=0;j<size;j+=4){
        if(((pixels[j]&32767)>=31744)||((pixels[j+1]&32767)>=31744)||((pixels[j+2]&32767)>=31744)){
          throw Error('Invalid RGB at station '+t+', hour '+hour+', pixel '+(j/4));
        }
      }
      ++targets;
    }
  }
  return {frames,targets};
}

// Project the manufactured diameter perpendicular to each hanger's
// apparent axis. Report in final display pixels at the balcony.
function diameters({camera,bridge,canvas}){
  let rods;
  bridge.group.traverse(o=>{if(o.material?.userData.hanger)rods=o});
  const p=new T.Matrix4().multiplyMatrices(camera.matrixWorldInverse,rods.matrixWorld);
  const m=new T.Matrix4();
  const project=point=>{
    const {x,y}=point.applyMatrix4(camera.projectionMatrix);
    return new T.Vector2(.5*x*canvas.width,.5*y*canvas.height);
  };
  const values=[];
  for(let i=0;i<rods.count;i++){
    rods.getMatrixAt(i,m).premultiply(p);
    const centre=new T.Vector3().setFromMatrixPosition(m);
    const along=new T.Vector3().setFromMatrixColumn(m,1);
    const r=.5*new T.Vector3().setFromMatrixColumn(m,0).length();
    const offset=centre.clone().cross(along).setLength(r);
    const line=project(centre.clone().addScaledVector(along,.5)).sub(project(centre.clone())).normalize();
    const span=project(centre.clone().add(offset)).sub(project(centre.clone().sub(offset)));
    values.push(Math.abs(line.cross(span)));
  }
  if(values.length!==76||!values.every(x=>Number.isFinite(x)&&x>0))throw Error('Invalid hanger projections');
  return {min:Math.min(...values),max:Math.max(...values)};
}

// At low sample counts each thin surface still draws exactly once.
// The light camera keeps access to the physical cylinders. A reset,
// camera turn or change of quality must not leak a different layer mask,
// sampler, blending mode or target into the next frame.
function layers(a){
  const {renderer,bridge,view}=a;
  look(a,locations[2]);
  const wires=[];
  bridge.group.traverse(o=>{
    if(o.material?.userData.hanger||o.name==='Tensioned diamond wire')wires.push(o);
  });
  if(wires.length!==2)throw Error('Missing hanger or guard surface');
  const target=view.target,plate=view.field.targets.frame;
  const source=target.samples,integration=view.emulsion.enabled;
  const captures=wires.map(o=>({o,layer:o.layers.mask,before:o.onBeforeRender}));
  const counts=[];
  // Blending takes place on a plate with axial depth in alpha. Depth
  // belongs to the background sample used by the next exposure.
  const layer=view.filaments,draw=layer.draw;
  let affected=0;
  layer.draw=function(r,camera,target,plate){
    const {width,height}=plate;
    const read=()=>{
      const data=new Uint16Array(width*height*4);
      renderer.readRenderTargetPixels(plate,0,0,width,height,data);
      return data;
    };
    const before=read();
    draw.call(this,r,camera,target,plate);
    const after=read();
    for(let i=0;i<after.length;i+=4){
      if(after[i+3]!==before[i+3])throw Error('Thin surface modified axial depth');
      if(after[i]!==before[i]||after[i+1]!==before[i+1]||after[i+2]!==before[i+2])affected++;
    }
  };
  function setSamples(n){
    if(n!==target.samples){target.dispose();target.samples=n}
  }
  try{
    for(const samples of new Set([source,view.samples[0],0]))for(const enabled of [false,true]){
      setSamples(samples);affected=0;
      view.emulsion.enabled=enabled;
      const hits=[];
      for(const {o,before} of captures){
        o.onBeforeRender=function(...args){
          before.apply(this,args);
          const dest=renderer.getRenderTarget();
          if(dest===plate||dest===target)hits.push([o,dest]);
        };
      }
      const clear=renderer.autoClear,shadow=renderer.shadowMap.autoUpdate;
      view.render(.016,false,true,false,null);
      const after=view.u.uUseFilm.value&&samples<4;
      if(clear!==renderer.autoClear||shadow!==renderer.shadowMap.autoUpdate)throw Error('Lighting state leaked');
      for(const {o,layer} of captures){
        if(o.layers.mask!==layer||o.material.blending!==T.NormalBlending)throw Error('Wire state leaked');
        const events=hits.filter(entry=>entry[0]===o);
        if(events.length!==1||events[0][1]!==(after?plate:target))throw Error('Unexpected wire pass '+o.name);
      }
      if(renderer.getContext().getError())throw Error('GL error in surface test');
      if((affected>0)!==after)throw Error('Missing foreground light');
      counts.push({samples,enabled,after,affected});
    }
  }finally{
    layer.draw=draw;
    for(const {o,before} of captures)o.onBeforeRender=before;
    setSamples(source);view.emulsion.enabled=integration;
    view.emulsion.reset();
  }
  return counts;
}

async function samples(gl,clock,draw){
  const queries=[];
  for(let i=0;i<8;i++)draw();
  gl.finish();
  try{
    for(let i=0;i<85;i++){
      const q=gl.createQuery();
      gl.beginQuery(clock.TIME_ELAPSED_EXT,q);draw();gl.endQuery(clock.TIME_ELAPSED_EXT);
      queries.push(q);
    }
    gl.flush();
    const end=performance.now()+15000;
    while(!gl.getQueryParameter(queries.at(-1),gl.QUERY_RESULT_AVAILABLE)){
      if(performance.now()>end)throw Error('GL timer timeout');
      await new Promise(r=>setTimeout(r,4));
    }
    if(gl.getParameter(clock.GPU_DISJOINT_EXT))throw Error('Disjoint GPU query');
    const ms=queries.map(q=>gl.getQueryParameter(q,gl.QUERY_RESULT)*1e-6).sort((a,b)=>a-b);
    return {median:ms[42],p95:ms[80]};
  }finally{
    for(const q of queries)gl.deleteQuery(q);
  }
}

// Measure the cost of the component, including the target clear. These
// timings exclude the neighbourhood, post-processing and shadow renders.
async function timing(a){
  const {renderer,scene,camera,bridge,view}=a;
  const gl=renderer.getContext();
  const clock=gl.getExtension('EXT_disjoint_timer_query_webgl2');
  if(!clock)return 'Timer queries unavailable';
  const list=[];
  for(const pose of locations){
    const record=look(a,pose);
    const visible=scene.children.map(o=>[o,o.visible]);
    const previous=renderer.getRenderTarget(),shadows=renderer.shadowMap.autoUpdate;
    try{
      renderer.shadowMap.autoUpdate=false;
      for(const [o] of visible)if(o!==bridge.group&&!o.isLight&&o!==a.sun.key.target)o.visible=false;
      renderer.setRenderTarget(view.target);
      const draw=()=>{
        const thin=view.u.uUseFilm.value?view.filaments?.prepare(camera,view.target):null;
        renderer.setRenderTarget(view.target);
        try{renderer.render(scene,camera)}finally{thin?.restore()}
        thin?.draw(renderer,camera,view.target,view.field.targets.frame);
      };
      bridge.group.visible=false;
      const clear=await samples(gl,clock,draw);
      bridge.group.visible=true;
      const bridgeTime=await samples(gl,clock,draw);
      list.push({...record,empty:clear.median,...bridgeTime});
    }finally{
      renderer.setRenderTarget(previous);renderer.shadowMap.autoUpdate=shadows;
      for(const [o,value] of visible)o.visible=value;
    }
  }
  return list;
}

export async function observe(app,{tier,hdr,gpu}){
  const gl=app.renderer.getContext(),info=gl.getExtension('WEBGL_debug_renderer_info');
  // Match the viewer's adaptive-off display density after the frozen
  // startup frame. This matters on high-density touch emulation.
  app.settings.freeze=false;app.settings.adaptive=false;
  app.display.resize();
  const {width,height,samples}=app.view.target;
  const result={
    adapter:info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),
    width,height,samples,tier,reversed:app.renderer.capabilities.reversedDepthBuffer,display:[app.canvas.width,app.canvas.height]
  };
  app.fleet?.depart(0);
  result.walk=crossing(app);
  result.controls=inputs(app);
  result.tiers=[];
  for(const n of [0,1,2,3,tier]){
    app.display.setTier(n);
    const deck=look(app,locations[2]),balcony=look(app,locations[0]);
    if(deck.draws>=38||balcony.draws>=15||deck.draws<1)throw Error('Unexpected draw count at tier '+n);
    result.tiers.push({n,deck,balcony});
  }
  result.diameters=diameters(app);
  result.layers=layers(app);
  if(hdr)result.hdr=scan(app);
  if(gpu)result.gpu=await timing(app);
  return result;
}
