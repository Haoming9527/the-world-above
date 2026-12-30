// Render the actual development site. The ID pass measures fully
// exposed masonry samples before the optical and water passes.
import {launch} from '../../tests/browser.mjs';
import {bench} from './frames.js';
import {HalfFloatType} from 'three';
import assert from 'node:assert/strict';
import {writeFile,mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';

const poses={
  loggia:null,
  boat:[[-135,0.33,-222],[-53,0.74,-334],8.35,0.8],
  shelf:[[-77,-0.58,-322],[-80,-0.84,-329],9.9,0.79],
  board:[[18.52,-0.57,-329.92],[18.88,-0.61,-331.7],10.22,0.753],
  amber:[[-158,1.625,-335.41],[-148,0.3,-332],16.73,0.784]
};

async function aim(pose){
  const {toXYZ,upAt}=await import('/src/base/space.js');
  const {user,camera,time,view,draw,renderer}=window.app;
  time.freeze=true;
  // Replay the sightline and exposure at frame 307 of the desktop walk.
  camera.fov=57.79118661180094;camera.updateProjectionMatrix();
  if(!pose){
    user.pose([-.19951987641206972,53.9905,-4.728580279980367],-.0740314599864001,.17561771434497803);
    user.align(0,true);
    camera.position.set(-.20286286910294907,55.594993039999494,-4.7288282197331695);
    time.hour=6.301421296296374;time.elapsed=6.7416666666666485;view.u.uGain.value=.9338715878508266;
  }else{
    const [[s,h,z],at,hour,gain]=pose;
    user.pose([s,h-1.62,z],0,0);
    upAt(s,camera.up);camera.lookAt(toXYZ(...at));
    time.hour=hour;time.elapsed=17;view.u.uGain.value=gain;
  }
  camera.updateMatrixWorld(true);
  time.snap=false;
  draw(0);draw(0);
  const gl=renderer.getContext();
  return {dimensions:[gl.drawingBufferWidth,gl.drawingBufferHeight],samples:view.target.samples,
    draws:renderer.info.render.calls,triangles:renderer.info.render.triangles,
    textures:renderer.info.memory.textures,error:gl.getError()};
}

function exposure(halfFloatType){
  const {land,view,renderer,time,draw}=window.app;
  // Compare alternate shading on exactly the same terrain batches.
  window.app.portals.hills.split=false;
  const overrides=[];
  const mark='gl_FragColor=vec4(lightThroughAir(col,vP),1.);';
  const label='if(loc.x>-190.&&loc.x<73.&&loc.y< -331.1&&loc.y> -332.05&&vHeight<-.05&&vHeight>-2.5)gl_FragColor=vec4(1.,0.,1.,1.);';
  try{
    for(const m of new Set(land.ground.parts.map(part=>part.mesh.material))){
      const src=m.fragmentShader;
      if(!src.includes(mark))throw Error('Terrain colour output missing');
      overrides.push([m,src]);
      m.fragmentShader=src.replace(mark,mark+label);
      m.needsUpdate=true;
    }
    time.snap=true;
    draw(0);
    const target=view.target,{width,height}=target;
    const half=target.texture.type===halfFloatType;
    const Type=half?Uint16Array:Uint8Array,unit=half?0x3c00:255;
    const data=new Type(width*height*4);
    renderer.readRenderTargetPixels(target,0,0,width,height,data);
    let pixels=0,span=0,run=0;
    const columns=new Uint16Array(width);
    for(let i=0;i<data.length;i+=4){
      if(data[i]!==unit||data[i+1]!==0||data[i+2]!==unit)continue;
      pixels++;columns[(i/4)%width]++;
    }
    for(const v of columns){
      run=v>=4?run+1:0;
      span=Math.max(span,run);
    }
    return {pixels,span,error:renderer.getContext().getError()};
  }finally{
    for(const [m,src] of overrides){m.fragmentShader=src;m.needsUpdate=true}
  }
}

const site=process.env.LOCAL_URL||'http://127.0.0.1:5178/';
const touch=!!process.env.COMPACT;
const directory=process.argv[2]?resolve(process.argv[2]):null;
if(directory)await mkdir(directory,{recursive:true});
const {browser,page,errors}=await launch({url:null,width:touch?390:1920,height:touch?844:1080,
  touch,dpr:touch?2:1,wait:false,unlimited:true});
const result={};
try{
  await page.goto(site+'?freeze&q='+(touch?0:2),{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.app||document.querySelector('.problem'),null,{timeout:180000});
  const timer=await page.evaluate(()=>{
    const a=window.app;
    a.settings.adaptive=false;a.settings.freeze=false;a.display.resize();a.settings.freeze=true;
    return !!a.renderer.getContext().getExtension('EXT_disjoint_timer_query_webgl2');
  });
  for(const pose of Object.values(poses))await page.evaluate(aim,pose);
  for(const [name,pose] of Object.entries(poses)){
    const base=await page.evaluate(aim,pose);
    assert.equal(base.error,0);
    const measured=timer?await page.evaluate(bench,24):null;
    if(measured)assert.equal(measured.err,0);
    result[name]={...base,measured};
    console.log(name,base.dimensions,base.draws,'draws, whole GPU ms',measured?.full??'unavailable');
  }
  await page.evaluate(aim,null);
  const wall=result.exposed=await page.evaluate(exposure,HalfFloatType);
  assert.equal(wall.error,0);
  assert.ok(wall.pixels>0,'No exposed wall samples');
  assert.deepEqual(errors,[]);
  console.log('Central masonry',wall);
  if(directory)await writeFile(resolve(directory,'results.json'),JSON.stringify(result,null,2)+'\n');
}finally{await browser.close()}

