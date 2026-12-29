// Matched captures for small-angle camera motion, depth history and detail.
// Run on the development or production build with WORLD_URL set as needed.
import {launch} from './browser.mjs';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const dir=process.argv[2]||'../private/optics/sweep';
const {q=3,width=1920,height=1080,touch=false,full=false,save=true,cut=false,
       profile={},pan=.00046,frames=18,variants=['raw','film'],only,live=false}=JSON.parse(process.argv[3]||'{}');
const poses={
  bed:null,
  door:[[-1.224,54,.214],-.175,-.083],
  rail:[[.245,54,-4.866],-.031,.145],
  table:[[-.435,54,-.391],-.986,-.319],
  street:[[-12.25,.119,-14.507],1.165,-.032]
};
const {page,browser,errors}=await launch({width,height,touch,url:(process.env.WORLD_URL||'http://127.0.0.1:5178/')+'?freeze&q='+q});
await mkdir(dir,{recursive:true});
try{
  const meta=await page.evaluate(()=>{
    const {renderer:r,camera:c,view,user,home}=app;
    const gl=r.getContext();
    return {start:c.position.toArray(),p:c.projectionMatrix.elements.slice(),reverse:c.reversedDepth,
            real:[r.domElement.width,r.domElement.height],hash:app.indirect.hash,gl:gl.getError()};
  });
  console.log(meta);
  assert.ok(meta.reverse?meta.p[10]>=0:meta.p[10]<=-1);
  for(const [name,pose] of Object.entries(poses)){
    if(only&&!only.includes(name))continue;
    const folder=dir+'/'+name;
    await mkdir(folder,{recursive:true});
    for(const id of variants){
      await page.evaluate(async({pose,profile,id,name})=>{
        const {user,time,draw,view,home}=app;
        if(pose)user.pose(...pose);else user.reset();
        home.state.slide=name==='rail'?1:.789;
        if(view.emulsion)Object.assign(view.emulsion,profile,{enabled:id!=='raw'});
        time.snap=true;time.meter=true;time.hour=name==='street'?8.11:6.3;
        time.elapsed=name==='rail'?17:1.625;
        if(view.u.uLowPass)view.u.uLowPass.value=id==='raw'?0:1;
        draw(0);draw(0);
        time.snap=false;
        const x=user.yaw,hour=time.hour,secs=time.elapsed;
        window.sampleFrame=function(i,delta,dt,live,save,cut){
          const c=app.camera;
          user.yaw=x+delta*i;user.align(0,true);
          time.elapsed=secs+(live?i*dt:0);
          time.snap=cut;time.hour=hour;
          view.emulsion?.reset&&id==='spatial'&&view.emulsion.reset();
          // Keep the body and the traffic model fixed apart from the
          // requested pan. The optical exposure still sees the real dt.
          const start=app.view.render;
          app.view.render=function(_, ...args){start.call(this,dt,...args)};
          try{draw(live?dt:0)}finally{app.view.render=start}
          const canvas=app.renderer.domElement;
          const gl=app.renderer.getContext();
          return [save?canvas.toDataURL().slice(22):null,gl.getError(),c.projectionMatrix.elements.slice(),view.emulsion?.age];
        };
      },{id,pose,profile,name});
      for(let i=-9;i<frames;i++){
        const capture=save&&(full?i>=0:i===0||i===frames-1);
        const [base64,err,p,age]=await page.evaluate(args=>sampleFrame(...args),[i,pan,1/60,live,capture,cut]);
        assert.equal(err,0);
        assert.deepEqual(p,meta.p);
        if(base64)await writeFile(folder+'/'+id+'-'+String(i).padStart(3,'0')+'.png',Buffer.from(base64,'base64'));
        if(i===frames-1)console.log(name,id,'frames of history',age);
      }
    }
  }
  await writeFile(dir+'/settings.json',JSON.stringify({meta,q,pan,frames,variants,profile,live},null,2));
  assert.equal(errors.length,0);
}finally{await browser.close()}
