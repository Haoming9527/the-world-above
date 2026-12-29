// At near-normal incidence a touch approach once produced three non-finite
// channels on one pane. Check the raw forward result before water, film,
// or display conversion can spread or hide the error.
import assert from 'node:assert/strict';
import {launch} from './browser.mjs';

const url=(process.env.WORLD_URL||'http://127.0.0.1:5178/')+'?freeze&q=0';
// Check both the exact historical subpixel phase and the active raster.
for(const historical of [true,false]){
  const {page,browser,errors}=await launch({url,width:390,height:844,dpr:2,touch:true});
  try{
    await page.evaluate(historical=>{
      const {time,user,view,settings}=app;
      settings.freeze=false;
      settings.adaptive=settings.reduce=false;
      app.display.resize();
      // Retain this optical sample even if a new release changes the spread.
      if(historical){
        view.resize(app.canvas.width,app.canvas.height);
        view.emulsion.stagger=.82;
      }
      Object.assign(time,{meter:true,snap:true,elapsed:1.625,hour:6.3,rate:1});
      user.reset();app.draw(0);time.snap=false;
      for(let i=0;i<12;i++)app.step(1/30);
    },historical);
    const input=await page.context().newCDPSession(page);
    for(const [type,y] of [['touchStart',614],['touchMove',564]]){
      await input.send('Input.dispatchTouchEvent',{type,touchPoints:[{x:99,y,id:1,force:1}]});
    }
    const report=await page.evaluate(()=>{
      const {view,renderer,camera}=app;
      for(let i=12;i<58;i++)app.step(1/30);
      const {river}=view,render=river.render;
      let result;
      river.render=function(c,target,...rest){
        const {width,height}=target;
        const x=Math.floor(124.5*width/499),y=Math.floor(518.5*height/1080);
        const r=Math.ceil(4*height/1080),side=2*r+1,centre=4*(r*side+r);
        const pixels=new Uint16Array(side*side*4);
        renderer.readRenderTargetPixels(target,x-r,height-1-y-r,side,side,pixels);
        const invalid=pixels.filter(v=>(v&0x7c00)===0x7c00).length;
        const rgb=[...pixels.subarray(centre,centre+3)];
        result={size:[width,height],phase:view.emulsion.phase.toArray(),
          eye:camera.position.toArray(),invalid,rgb};
        return render.call(this,c,target,...rest);
      };
      try{app.step(1/30)}finally{river.render=render}
      return {...result,gl:renderer.getContext().getError()};
    });
    console.log(report);
    assert.deepEqual(errors,[]);
    assert.equal(report.gl,0);
    if(historical){
      assert.deepEqual(report.size,[499,1080]);
      assert.deepEqual(report.phase,[.25625,.05125]);
    }else{
      assert.ok(report.size[0]>=499&&report.size[1]>=1080);
    }
    assert.equal(report.invalid,0);
    assert.ok(report.rgb.every(v=>v>0&&v<0x7c00),'Expected positive finite radiance');
  }finally{await browser.close()}
}
