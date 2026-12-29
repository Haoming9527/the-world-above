// Compare the unmodified batches to the exact same camera after selection.
// Every depth byte, including the receiver-slope code in alpha, must agree.
import {launch} from './browser.mjs';
import {strict as assert} from 'node:assert';
const q=Number(process.env.Q??2),touch=q===0;
const {browser,page,errors}=await launch({width:touch?390:1920,height:touch?844:1080,
  dpr:touch?2:1,touch,url:(process.env.WORLD_URL||'http://127.0.0.1:5178/')+'?q='+q+'&freeze'});
try{
  const report=await page.evaluate(async n=>{
    const {renderer:r,camera:c,shadows,rig,time,user}=app;
    const gl=r.getContext(),ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');
    const {waterfront:b}=shadows,{filter:f,target}=b;
    const source=rig.uniforms.uAperture.value;
    const pending=[];
    const tick=()=>new Promise(r=>requestAnimationFrame(r));
    const plates=[0,1].map(()=>new Uint8Array(target.width*target.height*4));
    const stats=a=>{
      const b=[...a].sort((a,b)=>a-b);
      return [0.1,.5,.9].map(q=>Number(b[Math.floor(b.length*q)]?.toFixed(4)));
    };
    function projection(mode,data,query=false){
      f.off=!mode;
      const {calls,triangles}=r.info.render;
      const mark=query&&ext?gl.createQuery():null;
      if(mark)gl.beginQuery(ext.TIME_ELAPSED_EXT,mark);
      const t=performance.now();
      b.render(shadows.scene,source,c.position);
      data.cpu=performance.now()-t;
      if(mark){gl.endQuery(ext.TIME_ELAPSED_EXT);pending.push([mark,data])}
      data.calls=r.info.render.calls-calls;
      data.tris=r.info.render.triangles-triangles;
      if(mode)data.rewrite=f.stats.uploads;
    }
    function drain(){
      if(!pending.length)return;
      const bad=gl.getParameter(ext.GPU_DISJOINT_EXT);
      while(pending.length&&gl.getQueryParameter(pending[0][0],gl.QUERY_RESULT_AVAILABLE)){
        const [q,sample]=pending.shift();
        if(!bad)sample.gpu=gl.getQueryParameter(q,gl.QUERY_RESULT)*1e-6;
        gl.deleteQuery(q);
      }
    }
    const poses={rail:[[.245,54,-4.866],-.031,.145],boat:[[13.,-1.50,-137.824],.757,-.09],
        promenade:[[43,.119,-125.36],.337,-.23],other:[[-106,.119,-114.46],1.073,-.031]};
    const records=[];
    let bytes=0,compared=0,different=0,bad=[];
    const {Color}=await import('/tests/engine.js');
    const before=r.getRenderTarget(),auto=r.autoClear,colour=r.getClearColor(new Color()),alpha=r.getClearAlpha();
    app.settings.freeze=false;app.settings.adaptive=false;app.display.resize();
    for(const [key,pose] of Object.entries(poses)){
      user.pose(...pose);
      for(const h of [6.301185,7.418,9.117,12,15.32,17.93]){
        f.off=true;time.snap=true;time.elapsed+=2.718;time.hour=h;
        shadows.dirty();app.draw(0);time.snap=false;
        r.autoClear=false;r.setClearColor(0xffffff,1);
        const rows=[{},{}];
        for(let mode=0;mode<2;mode++){
          projection(mode,rows[mode]);
          r.readRenderTargetPixels(target,0,0,target.width,target.height,plates[mode]);
        }
        const [a,b]=plates;let wrong=0,ink=0;
        for(let i=0;i<a.length;i++){if(a[i]!==b[i])wrong++;if(a[i]!==255)ink++}
        if(wrong||ink<500)bad.push([key,h,wrong,ink]);
        compared++;different+=wrong;bytes+=a.length;
        if(h===6.301185){
          const pairs=[];
          for(let i=-9;i<n;i++){
            const pair=[{},{}];
            for(const mode of i%2?[0,1]:[1,0])projection(mode,pair[mode],i>=0);
            if(i>=0)pairs.push(pair);
            if(i%5===0){await tick();drain()}
          }
          for(let i=0;i<40&&pending.length;i++){await tick();drain()}
          const valid=pairs.filter(a=>a.every(t=>t.gpu!==undefined));
          records.push({key,rows,selection:{...f.stats},
             medianCPU:pairs.length?[0,1].map(m=>stats(pairs.map(a=>a[m].cpu))[1]):null,
             count:valid.length,gpu:valid.length?[0,1].map(m=>stats(valid.map(a=>a[m].gpu))):null,
             change:valid.length?stats(valid.map(a=>a[1].gpu-a[0].gpu)):null});
        }
        r.autoClear=auto;r.setClearColor(colour,alpha);r.setRenderTarget(before);
      }
    }
    f.off=false;
    return {bytes,compared,different,bad,records,error:gl.getError()};
  },Number(process.env.FRAMES??51));
  console.log(JSON.stringify(report));
  assert.equal(report.error,0);assert.deepEqual(report.bad,[]);assert.deepEqual(errors,[]);
}finally{await browser.close()}

