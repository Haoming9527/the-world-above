// Capture the real display chain, including its meter, during the standard
// approach to the rail. Survey positions and standing views share one clock.
import {walk} from '../../optics/walk.mjs';
import {capture} from '../../../tests/browser.mjs';
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';

const directory=resolve(process.argv[2]||'../private/checks/frontages');
const mode=process.argv[3]||'desktop';
const {browser,page,errors,hz,until,touch}=await walk(mode,directory,{unlimited:true});
try{
  const {frame,...data}=await page.evaluate(({hz,until})=>{
    const {renderer,land,canvas,camera,time:t}=app;
    const gl=renderer.getContext();
    for(let i=Math.round(.4*hz);i<until;i++)app.step(1/hz);
    const frame=canvas.toDataURL('image/png').slice(22);
    const raw=gl.getExtension('WEBGL_debug_renderer_info');
    const sensor=new Uint8Array(4);
    renderer.readRenderTargetPixels(app.view.transport.meter,0,0,1,1,sensor);
    const atlas=land.city.parcel.u.uLots.value.image;
    const {frontages}=land.city.parcel;
    return {
      frame,eye:camera.position.toArray(),q:camera.quaternion.toArray(),fov:camera.fov,
      hour:t.hour,elapsed:t.elapsed,ev:(sensor[0]+sensor[1]/255)*8/255-3,
      size:[canvas.width,canvas.height],atlas:[atlas.width,atlas.height],
      device:raw&&gl.getParameter(raw.UNMASKED_RENDERER_WEBGL),
      calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,
      entries:frontages?.count,bytes:frontages?.bytes,error:gl.getError()
    };
  },{hz,until});
  await writeFile(resolve(directory,'loggia.png'),Buffer.from(frame,'base64'));
  assert.equal(data.error,0);
  assert.ok(data.atlas[1]<4096);
  // The rest of the captures are stationary draws at zero elapsed
  // time, without advancing movement or metering.
  if(!touch)await page.keyboard.up('w');
  const positions=await page.evaluate(({hour,elapsed,ev})=>{
    app.settings.freeze=true;app.time.meter=false;
    const views={};
    function view(name,x,z,u,w,h,angle,t=hour,gain=2**ev){
      const ground=app.land.height(x,z);
      const pose=[[x,h??ground,z],Math.atan2(x-u,z-w),angle];
      views[name]={pose,time:{hour:t,elapsed},exposure:gain};
    }
    view('bluff',318,-448,478,-702,136,-.394);
    view('west',-473,-688,-519,-1019,129,-.396);
    view('broad',453,-417,564,-631,51,-.217,7.31,1.75);
    view('service',460,-665,497,-719,null,-.157,9.43,1.49);
    view('floor',474,-702,494,-712,null,-.292,8.51,1.68);
    view('yard',551,-578,566,-565,null,-.247,8.19,1.48);
    view('walk',454,-631,457,-612,null,-.236,7.93,1.59);
    return views;
  },data);
  data.views={};
  for(const [name,view] of Object.entries(positions)){
    await page.evaluate(config=>{
      const {time,user,view}=app;
      Object.assign(time,config.time);
      view.u.uGain.value=config.exposure;
      user.pose(...config.pose);user.align(0,true);
      for(let i=0;i<4;i++)app.draw(0);
    },view);
    const photo=await capture(page,resolve(directory,name+'.png'),{exposure:view.exposure});
    data.views[name]={view,photo};
  }
  if(mode==='desktop'){
    // Cross the open side of the common, its gravel bay, the through
    // street and the opposite stone walk using normal ground support.
    await page.evaluate(()=>{
      const {settings,user,time,land}=app;
      settings.freeze=false;
      user.pose([462,land.height(462,-702),-702],-Math.PI/2,-.167);
      Object.assign(time,{hour:8.12,elapsed:6.74166666667,meter:true,snap:true,rate:1});
      app.draw(0);time.snap=false;
      for(let j=0;j<9;j++)app.step(1/30);
    });
    await page.keyboard.down('w');
    const track=await page.evaluate(()=>{
      const changes=[],positions=[];
      for(let i=0;i<=420;i++){
        app.step(1/30);
        const {user,world}=app;
        const {title,surface}=world.describe(user);
        positions.push(user.p.toArray());
        if(surface!==changes.at(-1)?.surface)changes.push({frame:i,title,surface});
      }
      return {changes,positions};
    });
    await page.keyboard.up('w');
    data.crossing=track.changes;
    await writeFile(resolve(directory,'crossing.json'),JSON.stringify(track));
    assert.ok(track.positions.at(-1)[0]>483);
    assert.ok(track.positions.every(([x,h,z])=>Number.isFinite(x+h)&&Math.abs(z+702)<.02));
    if(data.entries)assert.deepEqual(data.crossing.map(c=>c.surface),['grass','gravel','concrete','tile']);
  }
  const status=await page.evaluate(()=>{
    const {renderer,land,rig}=app;
    const gl=renderer.getContext(),u=land.ground.parts[0].mesh.material.uniforms;
    return {gl:gl.getError(),lost:gl.isContextLost(),weather:u.uFrontRain===rig.uniforms.uWet};
  });
  Object.assign(data,{status,errors});
  await writeFile(resolve(directory,'record.json'),JSON.stringify(data,null,2));
  console.log(mode,data.device,data.size,'Atlas',data.atlas,'Views',Object.keys(data.views),status);
  assert.equal(status.gl,0);
  assert.equal(status.lost,false);
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
