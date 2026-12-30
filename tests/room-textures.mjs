// DIST=dist node tests/room-textures.mjs
// Run against an isolated production bundle. Compare complete GPU levels,
// including the smallest mips, before departure and after two returns.
import {strict as assert} from 'node:assert';
import {resolve} from 'node:path';
import {preview} from 'vite';
import {launch} from './browser.mjs';
import {installLedger} from './memory-gl.mjs';

const server=await preview({configFile:false,build:{outDir:resolve(process.env.DIST||'dist')},
  preview:{host:'127.0.0.1',port:0,open:false}});
const url='http://127.0.0.1:'+server.httpServer.address().port+'/?q=0&adaptive=0&freeze';
const {browser,page,errors}=await launch({width:390,height:844,dpr:2,touch:true,url:null});
try{
  await page.addInitScript(installLedger);
  await page.goto(url,{waitUntil:'domcontentloaded',timeout:120000});
  await page.waitForFunction(()=>window.app,null,{timeout:120000});
  const results=await page.evaluate(async()=>{
    const {renderer:r,user,home,settings,display,draw,ui,quay}=app;
    const gl=r.getContext(),budget=window.__worldBudget;
    const check=(ok,message)=>{if(!ok)throw Error(message)};
    // Keep the simulation clock fixed while using the real touch raster.
    settings.freeze=false;
    display.resize();
    user.reset();draw();
    check(settings.compact&&settings.mobile,'Expected compact touch profile');
    const texture=t=>r.properties.has(t)&&r.properties.get(t).__webglTexture;
    const originals=new Map();
    home.room.traverse(o=>{
      const m=o.material;
      if(!m?.isMeshStandardMaterial)return;
      for(const key in m){
        const t=m[key];
        if(!t?.isTexture||t.isRenderTargetTexture||!t.generateMipmaps||!texture(t))continue;
        const image=t.image;
        if(!(image instanceof HTMLImageElement||image instanceof ImageBitmap))continue;
        if(!originals.has(t))originals.set(t,[]);
        originals.get(t).push({m,key});
      }
    });
    const fb=gl.createFramebuffer();
    async function levels(t){
      const handle=texture(t);
      check(handle,'Missing texture handle');
      const {width,height}=t.image,values=[];
      const last=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING);
      try{
        for(let i=0;i<=Math.floor(Math.log2(Math.max(width,height)));i++){
          gl.bindFramebuffer(gl.READ_FRAMEBUFFER,fb);
          gl.framebufferTexture2D(gl.READ_FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,handle,i);
          check(gl.checkFramebufferStatus(gl.READ_FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE,'Incomplete mip '+i);
          const w=Math.max(1,width>>i),h=Math.max(1,height>>i),raw=new Uint8Array(w*h*4);
          gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,raw);
          check(gl.getError()===gl.NO_ERROR,'Bad read at mip '+i);
          const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',raw));
          values.push(w+'x'+h+' '+hash.join('.'));
        }
      }finally{gl.bindFramebuffer(gl.READ_FRAMEBUFFER,last)}
      return values;
    }
    const reference=new Map();
    for(const [t] of originals)reference.set(t,await levels(t));
    function changed(){
      return [...originals].filter(([t,links])=>links.some(({m,key})=>m[key]!==t));
    }
    let count=0;
    const rows=[];
    for(let lap=0;lap<2;lap++){
      const depart='departure '+lap,back='return '+lap;
      budget.begin(depart);
      user.pose([-1.6,.119,-16],.15,.03);
      for(let i=0;i<60;i++){
        draw();
        check(changed().length<=i+1,'Batch of texture copies on departure');
      }
      // Looking up through the balcony must not bring the fine levels back.
      user.pose([-1.6,.119,-16],Math.PI,1.29);
      draw();
      const distant=changed();
      check(distant.length>0&&(!lap||distant.length===count),'Unstable camera residency');
      count=distant.length;
      let reduced=0,restored=0;
      for(const [t,links] of distant){
        const small=links[0].m[links[0].key];
        check(!texture(t)&&small!==t&&links.every(({m,key})=>m[key]===small),'Incomplete switch');
        const actual=await levels(small);
        check(actual.join()===reference.get(t).slice(2).join(),'Distant mip mismatch '+t.name);
        reduced+=actual.length;
      }
      budget.begin(back);
      if(!lap)ui.home();
      else{
        const {well}=quay;
        well.motor.reset(0,true);
        user.pose([well.x,.119,well.z+1.2],0,0);
        check(well.aboard()&&well.motor.request(1),'Boarding failed');
        for(let i=0;i<24;i++){well.update(.095);user.align(0,true)}
        check(well.motor.phase==='moving','Lift failed to move');
      }
      let pending=count;
      for(let i=0;i<60&&pending;i++){
        await new Promise(requestAnimationFrame);
        draw();
        const left=changed().length;
        check(left===pending||left===pending-1,'Unexpected transfer rate on return');
        pending=left;
      }
      check(!pending,'Return left an image at reduced resolution');
      for(const [t] of distant){
        const actual=await levels(t);
        check(actual.join()===reference.get(t).join(),'Restored mip mismatch '+t.name);
        restored+=actual.length;
      }
      rows.push({depart,back,count,reduced,restored});
    }
    gl.deleteFramebuffer(fb);
    const {objects,warnings,contextLoss}=budget.finish();
    check(!gl.getError()&&!contextLoss&&!warnings.length,'WebGL error or incomplete allocation accounting');
    const bytes=xs=>xs.reduce((n,x)=>n+x.last,0);
    for(const row of rows){
      const stores=objects.filter(o=>o.kind==='texture'&&!o.renderTarget);
      const released=stores.filter(o=>o.dead===row.depart);
      const small=stores.filter(o=>o.created===row.depart&&o.dead===row.back);
      check(released.length===row.count&&small.length===row.count,'Unbalanced number of image stores');
      row.saved=bytes(released)-bytes(small);
    }
    return rows;
  });
  console.log(results);
  assert.ok(results[0].saved>0);
  assert.equal(results[0].saved,results[1].saved);
  assert.deepEqual(errors,[]);
}finally{await browser.close();await server.close()}
