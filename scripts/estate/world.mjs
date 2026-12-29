// Exercise the real application, using the optional draft town entry only
// in this Playwright context. Nothing in production is replaced on disk.
import {estateRoutes} from './routes.mjs';
import {launch} from '../../tests/browser.mjs';
import {poses} from './poses.js';
import {parseArgs} from 'node:util';
import {mkdir,writeFile} from 'node:fs/promises';

const {values:q}=parseArgs({options:{
  base:{type:'string',default:'http://127.0.0.1:5178/'},
  output:{type:'string',default:'../private/estate/world'},
  width:{type:'string',default:'1920'},height:{type:'string',default:'1080'},
  q:{type:'string',default:'2'},touch:{type:'boolean'},draft:{type:'boolean'},plan:{type:'string'},override:{type:'string'},
  views:{type:'string',default:'wake,rail,after,upper,tower,stone,door,shop,night,flight'}
}});
const {page,browser,errors,requests,log}=await launch({
  url:null,width:+q.width,height:+q.height,touch:!!q.touch,wait:false
});
try{
  const base=new URL(q.base);
  base.search='?q='+q.q+'&freeze&adaptive=0';
  await estateRoutes(page,q);
  await mkdir(q.output,{recursive:true});
  await page.goto(base.href,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.app||/unable/i.test(document.getElementById('curtain')?.innerText),null,{timeout:145000});
  const display=await page.evaluate(async()=>{
    if(!window.app)throw Error(document.getElementById('curtain').innerText);
    const {land,scene,user,time,camera,renderer,home,draw,settings,woods,view}=app;
    const coords=await import('/src/base/space.js');
    function aim(eye,target){
      const world=([s,h,z])=>coords.toXYZ(s,h+land.height(s,z),z);
      const [s,h,z]=eye;
      const line=world(target).sub(world(eye));
      const x=line.dot(coords.tangentAt(s)),y=line.dot(coords.upAt(s));
      const yaw=Math.atan2(-x,-line.z),pitch=Math.atan2(y,Math.hypot(x,line.z));
      user.pose([s,h+land.height(s,z)-1.62,z],yaw,pitch);
    }
    const gl=renderer.getContext(),gpu=gl.getExtension('WEBGL_debug_renderer_info');
    window.estateShot=async(name,pose)=>{
      time.freeze=true;time.snap=true;time.meter=true;
      time.elapsed=42.735;time.hour=6.3;
      home.state.slide=1;
      if(name==='wake'){home.state.slide=0;user.reset()}
      else if(name==='rail'||name==='after'){
        user.pose([.16,54,-6.06],0,.217);
        if(name==='after')time.hour=21.29;
      }else{
        const [eye,target,hour,fov]=pose;
        aim(eye,target);time.hour=hour;
        if(fov){camera.fov=fov;camera.updateProjectionMatrix()}
      }
      // First draw primes probes, streamed surfaces and tier selection.
      draw(0);await new Promise(r=>requestAnimationFrame(r));
      draw(0);
      const bytes=new Uint8Array(4);
      renderer.readRenderTargetPixels(view.transport.meter,0,0,1,1,bytes);
      const ev=(bytes[0]+bytes[1]/255)*8/255-3;
      const image=renderer.domElement.toDataURL('image/png');
      const {calls,triangles}=renderer.info.render;
      return {image,record:{pose,hour:time.hour,eye:user.p.toArray(),heading:user.yaw,pitch:user.pitch,
        ev,fov:camera.fov,calls,triangles,city:land.city.stats,glError:gl.getError()}};
    };
    return {display:[renderer.domElement.width,renderer.domElement.height],tier:settings.tier,
      gpu:gpu&&gl.getParameter(gpu.UNMASKED_RENDERER_WEBGL),
      plots:land.city.stats.built,plantings:land.city.stats.gardens,sites:land.city.stats.maxCell,courts:land.city.stats.courts,
      trees:woods.grove.stats.total};
  });
  console.log(display);
  if(q.plan&&!display.courts)throw Error('Court plan missing');
  if(q.draft&&!display.sites)throw Error('Draft was not loaded');
  const shots=q.views.startsWith('{')?JSON.parse(q.views):Object.fromEntries(q.views.split(',').map(k=>[k,poses[k]??null]));
  const report={display,views:{}};
  for(const [name,pose] of Object.entries(shots)){
    const {image,record}=await page.evaluate(([k,p])=>window.estateShot(k,p),[name,pose]);
    await writeFile(q.output+'/'+name+'.png',Buffer.from(image.split(',')[1],'base64'));
    report.views[name]=record;
    console.log(name,'EV',record.ev.toFixed(2),'draws',record.calls,'triangles',record.triangles);
    if(record.glError)errors.push('WebGL '+record.glError);
  }
  report.errors=errors;
  report.requests=requests.length;
  report.warnings=log.filter(s=>/sampler|exceeds|shader error|invalid_operation/i.test(s));
  await writeFile(q.output+'/report.json',JSON.stringify(report,null,2));
  if(errors.length||report.warnings.length)throw Error('Browser errors '+errors.join(',')+report.warnings.join(','));
}finally{
  await browser.close();
}

