// Capture the visitor on real keyboard and touch approaches. Inspect the
// half-floats before the river can reflect a bad sample into another pixel.
import assert from 'node:assert/strict';
import {launch} from '../../tests/browser.mjs';

const argv=process.argv.slice(2);
const compact=argv.includes('--compact'),wide=argv.includes('--4k');
const exact=compact&&argv.includes('--original-phase');
const url=new URL(argv.find(a=>!a.startsWith('--'))||process.env.WORLD_URL||'http://127.0.0.1:5178/');
url.searchParams.set('freeze','1');
url.searchParams.set('q',compact?'0':wide?'3':'2');
const width=compact?390:wide?3840:1920,height=compact?844:wide?2160:1080;
const {browser,page,errors}=await launch({touch:compact,dpr:compact?2:1,width,height,url:url.href,wait:false});
try{
  await page.waitForFunction(()=>window.app?.visitor?.mesh,null,{timeout:120000});
  await page.evaluate(async ({compact,exact})=>{
    const T=await import('/tests/engine.js');
    const {view,user,time,renderer,visitor,settings}=window.app;
    const bird=visitor.mesh;
    settings.freeze=false;settings.adaptive=false;settings.reduce=false;
    app.display.resize();
    if(view.target.texture.type!==T.HalfFloatType)throw Error('Expected a half-float HDR target');
    // Keep a repro of the two-sample offset that exposed the defect even
    // when the default exposure sequence changes.
    if(exact){
      view.resize(app.canvas.width,app.canvas.height);
      view.emulsion.stagger=.82;
    }
    Object.assign(time,{meter:true,snap:true,elapsed:1.625,hour:6.3,rate:1});
    user.reset();app.draw(0);time.snap=false;
    let frame=0;
    const stops=compact?[12,128,155]:[24,307];
    const dt=1/(compact?30:60);
    window.advance=n=>{while(frame<n){frame++;app.step(dt)}};
    window.samples=[];
    const get=bird.onAfterRender;
    let vane=false;
    bird.onAfterRender=function(...args){
      if(args[0].getRenderTarget()===view.target&&args[4].name==='Flight feathers')vane=true;
      get.apply(this,args);
    };
    const next=view.river.render.bind(view.river);
    view.river.render=(camera,forward,...rest)=>{
      // The eight phases sample each edge from different positions.
      if(stops.some(stop=>frame<=stop&&frame>stop-8)){
        const {width:w,height:h}=forward;
        const center=new T.Vector3(0,34,0).applyMatrix4(bird.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
        const radius=Math.ceil(.148*h*camera.projectionMatrix.elements[5]/(-2*center.z-.296))+2;
        center.applyMatrix4(camera.projectionMatrix);
        const x=Math.max(0,Math.floor((center.x+1)*w*.5)-radius);
        const y=Math.max(0,Math.floor((center.y+1)*h*.5)-radius);
        const aw=Math.min(w-x,radius*2),ah=Math.min(h-y,radius*2);
        const pixels=new Uint16Array(4*aw*ah);
        renderer.readRenderTargetPixels(forward,x,y,aw,ah,pixels);
        let invalid=0;
        for(const u of pixels)if((u&0x7c00)===0x7c00)invalid++;
        const sample={frame,phase:view.emulsion.phase.toArray(),size:[w,h],vane,invalid,channels:pixels.length};
        if(compact&&frame===128&&w===499&&h===1080){
          // A nearly edge-on feather used to extrapolate a negative blue
          // pigment here. Check this sample and every channel around it.
          const ix=226-x,iy=h-1-713-y;
          if(ix<0||ix>=aw||iy<0||iy>=ah)throw Error('Check the touch approach');
          const i=4*(ix+iy*aw);
          sample.track=[...pixels.slice(i,i+4)].map(T.DataUtils.fromHalfFloat);
        }
        samples.push(sample);
      }
      vane=false;
      return next(camera,forward,...rest);
    };
  },{compact,exact});
  await page.evaluate(n=>advance(n),compact?12:24);
  if(compact){
    const cdp=await page.context().newCDPSession(page);
    for(const [type,y] of [['touchStart',614],['touchMove',564]]){
      await cdp.send('Input.dispatchTouchEvent',{type,touchPoints:[{x:99,y,id:1,force:1}]});
    }
  }else await page.keyboard.down('w');
  const result=await page.evaluate(n=>{advance(n);return {samples,gl:app.renderer.getContext().getError()}},compact?155:307);
  const {samples}=result,track=samples.find(s=>s.track);
  const invalid=samples.filter(s=>s.invalid||!s.vane);
  console.log({size:samples[0]?.size,frames:samples.length,channels:samples.reduce((n,s)=>n+s.channels,0),track,invalid});
  assert.deepEqual(errors,[]);assert.equal(result.gl,0);
  assert.equal(samples.length,compact?24:16);
  if(!compact)assert.deepEqual(samples[0].size,[width,height]);
  assert.equal(new Set(samples.map(s=>s.phase.join(','))).size,8);
  assert.deepEqual(invalid,[]);
  if(track)assert(track.track.length===4&&track.track.every(Number.isFinite));
  if(exact){
    assert(track,'The compact reproduction requires a 499 × 1080 internal buffer');
    assert(Math.abs(track.phase[0]-.35875)<1e-6&&Math.abs(track.phase[1]+.35875)<1e-6);
  }
}finally{await browser.close()}
