// Survey the actual visible terrain on the approach to Spindle Bridge.
// Keep the original material discards, depth, occluding meshes and shadow
// maps. Negative alpha identifies the ground in a linear floating target
// before atmospheric attenuation and display reconstruction.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {walk} from '../../optics/walk.mjs';

const mode=process.argv.includes('--touch')?'touch':'desktop';
const directory=process.env.OUT+'/'+mode;
if(!process.env.OUT)throw Error('Set OUT to the capture directory');
await mkdir(directory,{recursive:true});
const {page,browser,errors,hz,until}=await walk(mode,directory,{unlimited:true});
try{
  const camera=await page.evaluate(async({hz,until})=>{
    const {canvas,camera,view,time,renderer:r,land}=app;
    for(let i=Math.round(.4*hz);i<until;i++)app.step(1/hz);
    const frame=canvas.toDataURL('image/png').slice(22);
    const gl=r.getContext(),raw=gl.getExtension('WEBGL_debug_renderer_info');
    const sensor=new Uint8Array(4);
    r.readRenderTargetPixels(view.transport.meter,0,0,1,1,sensor);
    const {width:w,height:h}=view.target;
    const screen=[canvas.width,canvas.height];
    const {uFlux,uSkylight}=land.ground.parts[0].mesh.material.uniforms;
    const atlas=land.city.parcel.u.uLots.value.image;
    const ww=screen[0],hh=screen[1];
    const crop=hz===60?[1035,706,884,193]:[0,585,ww,144];
    const {stats}=land.city.riverFront;
    return {frame,w,h,screen,crop,ev:(sensor[0]+sensor[1]/255)*8/255-3,stats,
      flux:uFlux.value.toArray(),sky:uSkylight.value.toArray(),atlas:[atlas.width,atlas.height],
      device:raw&&gl.getParameter(raw.UNMASKED_RENDERER_WEBGL),calls:r.info.render.calls,triangles:r.info.render.triangles,
      eye:camera.position.toArray(),q:camera.quaternion.toArray(),fov:camera.fov,time:[time.hour,time.elapsed],gl:gl.getError()};
  },{hz,until});
  const frame=Buffer.from(camera.frame,'base64');
  delete camera.frame;
  await writeFile(directory+'/walk.png',frame);
  console.log(mode,camera);
  assert.deepEqual(errors,[]);assert.equal(camera.gl,0);
  const result=await page.evaluate(async({w,h,crop,screen})=>{
    const {scene,camera,view,renderer:r,land}=app;
    const buffer=new view.target.constructor(w,h,{depthBuffer:true,type:1015,minFilter:1003,magFilter:1003});
    const mats=new Set(land.ground.parts.map(({mesh})=>mesh.material));
    const select={value:0};
    for(const m of mats){
      const src=m.fragmentShader;
      const key='gl_FragColor=vec4(lightThroughAir(col,vP),1.);';
      if(!src.includes(key))throw Error('Lost final terrain output');
      m.uniforms.uApronTest=select;
      m.fragmentShader=src.replace('void strandFloor(', 'uniform int uApronTest;\nfloat apronClass=1.;\nvoid strandFloor(')
        .replace('sky*=1.-fade*smp.z;',`
          sky*=1.-fade*smp.z;
          if(edge<0.)apronClass=central>.5?2.:home>.5?3.:turning>.5?4.:5.;
          if(soilLine<0.&&edge>0.)apronClass=weights.w>.5?6.:7.;
        `)
        .replace(key,`
          ${key}
          if(uApronTest==1)gl_FragColor=vec4(loc,vHeight,-apronClass);
          if(uApronTest==2)gl_FragColor=vec4(col,-apronClass);
          if(uApronTest==3)gl_FragColor=vec4(base,-apronClass);
          if(uApronTest==4)gl_FragColor=vec4(light,max(0.,dot(norm,incident)),sky.g,-apronClass);
        `);
      m.needsUpdate=true;
    }
    const [x,y,dx,dy]=crop;
    const left=Math.floor(x*w/screen[0]),top=Math.floor(y*h/screen[1]);
    const width=Math.min(w-left,Math.ceil(dx*w/screen[0])),height=Math.min(h-top,Math.ceil(dy*h/screen[1]));
    const bytes=new Float32Array(width*height*4);
    const gl=r.getContext();
    r.shadowMap.autoUpdate=false;
    r.setRenderTarget(buffer);
    for(const [i,name] of ['zone','radiance','substrate','lighting'].entries()){
      select.value=i+1;
      r.clear();r.render(scene,camera);
      r.readRenderTargetPixels(buffer,left,h-top-height,width,height,bytes);
      if(gl.getError())throw Error('Float target readback failed');
      const res=await fetch('/__sensor/'+name+'.f32',{method:'POST',body:bytes});
      if(!res.ok)throw Error('Failed to write '+name);
    }
    r.setRenderTarget(null);buffer.dispose();
    return {left,top,width,height,mats:mats.size,gl:gl.getError()};
  },camera);
  Object.assign(camera,{raw:result});
  await writeFile(directory+'/camera.json',JSON.stringify(camera,null,2));
  if(process.argv.includes('--structures')){
    const {structures}=await import('./structures.mjs');
    await structures(page,directory,camera);
  }
  assert.deepEqual(errors,[]);assert.equal(result.gl,0);
}finally{await browser.close()}
