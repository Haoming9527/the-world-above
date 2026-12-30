// Same physical input sequence as scripts/optics/walk.mjs. Bring both
// test pages to the starting line before the paired GPU window. The
// timer includes app.step and the full film pipeline on every sample.
import {strict as assert} from 'node:assert';

export async function stride({page,q,errors}){
  const touch=q===0,hz=touch?30:60,until=touch?128:307;
  await page.evaluate(({hz})=>{
    const {time,user,settings,display}=app;
    settings.freeze=false;settings.adaptive=false;settings.reduce=false;
    display.resize();time.meter=true;time.snap=true;user.reset();
    app.draw(0);time.snap=false;time.rate=1;
    for(let i=0;i<Math.round(.4*hz);i++)app.step(1/hz);
  },{hz});
  let cdp;
  if(touch){
    cdp=await page.context().newCDPSession(page);
    for(const [type,y] of [['touchStart',614],['touchMove',564]])
      await cdp.send('Input.dispatchTouchEvent',{type,touchPoints:[{x:99,y,id:1,force:1}]});
  }else await page.keyboard.down('w');
  const result=await page.evaluate(async({hz,until})=>{
    const {camera,renderer:r,time,view,canvas}=app;
    const gl=r.getContext(),ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');
    const raw=gl.getExtension('WEBGL_debug_renderer_info');
    const pixel=new Uint8Array(4);
    const sync=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
    const samples=[],queries=[];
    sync();
    if(ext)gl.getParameter(ext.GPU_DISJOINT_EXT);
    const start=performance.now();
    for(let i=Math.round(.4*hz);i<until;i++){
      if(ext){
        const query=gl.createQuery();queries.push(query);
        gl.beginQuery(ext.TIME_ELAPSED_EXT,query);
      }
      const before=performance.now();
      app.step(1/hz);
      const cpu=performance.now()-before;
      if(ext)gl.endQuery(ext.TIME_ELAPSED_EXT);
      const {calls,triangles}=r.info.render;
      samples.push({frame:i+1,calls,triangles,cpu});
    }
    sync();
    const wall=(performance.now()-start)/samples.length;
    if(ext){
      const pending=()=>!gl.getQueryParameter(queries.at(-1),gl.QUERY_RESULT_AVAILABLE);
      for(let i=0;i<320&&pending();i++)await new Promise(resolve=>setTimeout(resolve,4));
      if(pending())throw Error('Unresolved timer');
      if(gl.getParameter(ext.GPU_DISJOINT_EXT))throw Error('Disjoint timing');
      queries.forEach((query,i)=>{
        samples[i].gpu=gl.getQueryParameter(query,gl.QUERY_RESULT)*1e-6;
        gl.deleteQuery(query);
      });
    }
    return {hz,until,samples,wall,gl:gl.getError(),device:raw&&gl.getParameter(raw.UNMASKED_RENDERER_WEBGL),
      size:[view.target.width,view.target.height],screen:[canvas.width,canvas.height],
      endpoint:[...camera.position.toArray(),...camera.quaternion.toArray(),camera.fov,time.hour,time.elapsed]};
  },{hz,until});
  if(touch){
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await cdp.detach();
  }else await page.keyboard.up('w');
  await page.evaluate(()=>{
    app.settings.freeze=true;app.time.snap=true;app.home.state.slide=1;
  });
  assert.deepEqual(errors,[]);
  assert.equal(result.gl,0);
  assert.equal(result.samples.length,until-Math.round(.4*hz));
  assert.ok(result.endpoint[2]<(touch?-3.5:-4.7),'Input did not reach balcony');
  return result;
}
