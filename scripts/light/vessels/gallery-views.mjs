// Read all three GL irradiance volumes and exercise both galleries with
// the active wind and camera. Optional staging replaces just six requests.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {launch,capture} from '../../../tests/browser.mjs';

const output=resolve(process.argv[2]);
const base=process.env.WORLD_URL||'http://127.0.0.1:5178/';
const stage=process.env.GALLERY_STAGE;
const touch=!!process.env.TOUCH;
await mkdir(output,{recursive:true});
const {browser,page,errors,requests,log}=await launch({
  url:null,touch,width:touch?414:1920,height:touch?896:1080,dpr:touch?2:1
});
function look([x,y,z],[a,b,c],hour){
  return {pose:[[x,54,z],Math.atan2(x-a,z-c),Math.atan2(b-y,Math.hypot(a-x,c-z)),y],
    time:{hour,elapsed:7.32,meter:true,snap:true}};
}
const views={
  cross:[[.22,1.62,5.04],[-.73,1.34,9.11]],
  door:[[-2.53,1.62,6.31],[-4.94,.949,5.006]],
  ledge:[[-4.04,.784,5.451],[-4.956,.399,4.924]],
  east:[[3.766,1.61,6.08],[4.968,1.14,5.024]],
  riser:[[4.134,.692,5.292],[4.991,.39,4.883]],
  glass:[[-3.076,1.52,6.682],[-4.26,.71,7.437]],
  foot:[[-4.205,.422,6.58],[-4.257,.132,7.412]]
};
try{
  if(stage)await page.route('**/light/gallery/**',route=>{
    const key=new URL(route.request().url()).pathname.split('/light/gallery/')[1];
    return route.fulfill({path:resolve(stage,key)});
  });
  await page.goto(base+'?q='+(touch?0:3)+'&freeze',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.app,null,{timeout:90000});
  const info=await page.evaluate(()=>{
    const {plants,gallery,transfer}=app.quay;
    const rooms=[];
    app.home.room.traverse(o=>{if(o.userData.botanical)rooms.push(o.geometry)});
    const seen=[];
    gallery.root.traverse(o=>{
      if(!o.userData.botanical)return;
      if(!o.material.defines?.GALLERY_LIGHTS||o.material.defines.ANCHOR_LIGHTS)throw Error('Missing independent garden light');
      if(rooms.includes(o.geometry)||seen.includes(o.geometry))throw Error('Lighting aliases another mesh');
      seen.push(o.geometry);
    });
    return {count:seen.length,anchors:plants.anchors,meta:transfer.meta};
  });
  assert.equal(info.count,6);
  assert.equal(info.anchors.count,info.meta.anchors.count);
  const report={info,touch,states:{}};
  for(const hour of [6.3,11.8,17.7,22.3,6.3]){
    const state={shots:{}};
    const label=report.states[hour]?'return':hour;
    for(const [id,view] of Object.entries(views)){
      if(label==='return'&&id!=='cross')continue;
      if((hour===11.8||hour===17.7)&&!['cross','east','glass'].includes(id))continue;
      state.shots[id]=await capture(page,resolve(output,label+'-'+id+'.png'),look(...view,hour));
    }
    state.grids=await page.evaluate(()=>{
      const {renderer,quay}=app;
      const gl=renderer.getContext();
      const framebuffer=gl.createFramebuffer();
      const old=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING);
      const hdr=gl.getExtension('EXT_color_buffer_float');
      const data=quay.plants.grids.map(g=>{
        const tex=g.map,buf=tex.image.data;
        // Flush pending updates even when a mount was outside the frustum.
        renderer.initTexture(tex);
        const handle=renderer.properties.get(tex).__webglTexture;
        if(!handle)throw Error('Missing uploaded grid');
        if(hdr){
          const {width:w,height:h,depth:d}=tex.image;
          gl.bindFramebuffer(gl.READ_FRAMEBUFFER,framebuffer);
          const slice=new Float32Array(w*h*4);
          for(let z=0;z<d;z++){
            gl.framebufferTextureLayer(gl.READ_FRAMEBUFFER,gl.COLOR_ATTACHMENT0,handle,0,z);
            if(gl.checkFramebufferStatus(gl.READ_FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)
              throw Error('Missing irradiance layer');
            gl.readPixels(0,0,w,h,gl.RGBA,gl.FLOAT,slice);
            for(let i=0;i<slice.length;i++){
              const v=buf[z*slice.length+i],e=(v>>10)&31;
              const linear=(v&32768?-1:1)*((v&1023)+(e?1024:0))*2**(Math.max(e,1)-25);
              if(Math.abs(slice[i]-linear)>1e-7)throw Error('Uploaded texel mismatch at '+[z,i]);
            }
          }
        }
        let digest=2166136261,energy=0;
        for(let i=0;i<buf.length;i++){
          digest=Math.imul(digest^buf[i],16777619);
          if(i%4!==3){
            const e=(buf[i]>>10)&31;
            if(e===31)throw Error('Invalid half-float');
            energy+=((buf[i]&1023)+(e?1024:0))*2**(Math.max(e,1)-25);
          }
        }
        return {digest,energy:energy/(buf.length*.75)};
      });
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER,old);
      gl.deleteFramebuffer(framebuffer);
      if(gl.getError()!==0)throw Error('GL error');
      return data;
    });
    for(const row of state.grids)assert.ok(row.energy>0);
    assert.equal(new Set(state.grids.map(g=>g.digest)).size,3);
    report.states[label]=state;
    console.log(label,state.grids.map(g=>Number(g.energy.toPrecision(6))));
  }
  const states=report.states;
  for(let i=0;i<3;i++){
    assert.equal(new Set([6.3,11.8,17.7,22.3].map(h=>states[h].grids[i].digest)).size,4);
    assert.ok(states[11.8].grids[i].energy>states[22.3].grids[i].energy);
  }
  assert.deepEqual(states.return.grids,states[6.3].grids);
  const calls=requests.filter(s=>s.includes('/light/gallery/'));
  assert.equal(calls.length,6);
  assert.equal(calls.filter(s=>s.includes('/compact/')).length,touch?4:0);
  assert.ok(!log.some(s=>/out of date|Check the anchored/.test(s)));
  assert.deepEqual(errors,[]);
  await writeFile(resolve(output,'report.json'),JSON.stringify(report,null,2));
}finally{await browser.close()}
