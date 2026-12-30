// Exercise the installed eye, gauge, active time, collision geometry and
// inspection/return controller. Optional captures are the live canvas.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {launch} from '../../../tests/browser.mjs';

const touch=process.argv.includes('--touch'),out=process.env.OUT;
const root=process.env.WORLD_URL||'http://127.0.0.1:5178/';
if(out)await mkdir(out,{recursive:true});
const {page,browser,errors}=await launch({url:null,
  width:touch?390:1920,height:touch?844:1080,touch,dpr:touch?2:1});
try{
  if(touch)await page.addInitScript(()=>{
    const api=WebGL2RenderingContext.prototype,read=api.getParameter;
    api.getParameter=function(k){
      const n=read.call(this,k);
      if(k===this.MAX_TEXTURE_IMAGE_UNITS||k===this.MAX_VERTEX_TEXTURE_IMAGE_UNITS)return Math.min(n,16);
      if(k===this.MAX_COMBINED_TEXTURE_IMAGE_UNITS)return Math.min(n,32);
      return n;
    };
  });
  await page.goto(root+'?freeze&q='+(touch?0:2),{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.app,null,{timeout:60000});
  const log=await page.evaluate(async capture=>{
    const {renderer,canvas,world,user,land,barriers,actions,time,camera,settings}=app;
    const {instrument}=land.city.conduit;
    const {datum,line,bob}=instrument;
    settings.adaptive=false;time.snap=true;time.meter=true;
    const pictures={},states=[];
    const guard=ok=>{if(!ok)throw Error('Night store check '+states.length)};
    const expose=async(name,n=4)=>{
      for(let i=0;i<n;i++)app.draw(0);
      if(capture)pictures[name]=canvas.toDataURL('image/png').split(',')[1];
    };
    const p=datum.intrinsic(.026,0,2.107);
    p.y=world.height(p.x,p.z);
    const start=p.clone();
    barriers.resolve(p,world.obstacles(p));
    guard(p.distanceTo(start)<.0001);
    const entry=actions.all.get('night-store');
    const q=datum.intrinsic(0,0,.366);
    const length=Math.hypot(p.x-q.x,p.z-q.z),fov=camera.fov;
    user.pose(p.toArray(),Math.atan2(p.x-q.x,p.z-q.z),Math.atan2(q.y-p.y-1.62,length));
    const eye=camera.position.clone();
    const direction=camera.quaternion.clone();
    const near=[];
    const turn=()=>{
      for(let j=0;j<43;j++){
        user.align(0,true);
        actions.frame(1/60,fov);
        const local=camera.position.clone().applyMatrix4(datum.mat.clone().invert());
        near.push(local.z);
        guard(local.z>1.51);
      }
    };
    time.scrub(6.3);
    await expose('filter',6);
    guard(actions.gaze()===entry);
    guard(actions.use(entry));turn();
    guard(camera.position.distanceTo(entry.inspect.eye)<.00001);
    for(const [name,t] of [['morning',6.3],['delivery',8.614],['afternoon',14.39],['charge',23.866],['restart',6.3]]){
      time.scrub(t);
      await expose(name,6);
      const mark=line.getWorldPosition(line.position.clone()).project(camera);
      states.push({name,t,mark:mark.toArray(),level:bob.position.y+1.59});
      guard(Math.abs(mark.x)<.99&&Math.abs(mark.y)<.99&&Math.abs(mark.z)<1);
      guard(line.parent.visible&&line.position.y===bob.position.y);
    }
    guard(actions.use(entry));turn();
    const residual=Math.max(camera.position.distanceTo(eye),camera.quaternion.angleTo(direction));
    guard(!actions.focus&&residual<1e-6&&actions.gaze()===entry);
    const {conduit,wellLane}=await import('/src/land/estate/yards/strand/conduit.js');
    const {cutting}=await import('/src/land/estate/yards/strand/scarp.js');
    let probes=0,peak=0,worst=null;
    for(const lane of [conduit,wellLane])for(let i=1;i<lane.length;i++){
      const [u,v]=lane[i-1],[a,b]=lane[i];
      const d=Math.hypot(a-u,b-v),n=Math.ceil(d/.05);
      for(let j=0;j<=n;j++)for(const q of [-.32,0,.32]){
        const [x,z]=cutting(u+(a-u)*j/n+(b-v)*q/d,v+(b-v)*j/n-(a-u)*q/d);
        const pos=p.clone().set(x,world.height(x,z),z);
        const shift=barriers.resolve(pos.clone(),world.obstacles(pos)).distanceTo(pos);
        if(shift>peak){peak=shift;worst=pos.toArray()}
        probes++;
      }
    }
    const {inspectWaterworks}=await import('/scripts/estate/strand/light/inspect.js');
    const transfer=inspectWaterworks(app);
    return {transfer,pictures,states,peak,worst,probes,residual,approach:Math.min(...near),gl:renderer.getContext().getError()};
  },!!out);
  const {pictures,states,...metrics}=log;
  for(const [name,bytes] of Object.entries(pictures))
    await writeFile(out+'/'+name+'.png',Buffer.from(bytes,'base64'));
  console.log({touch,...metrics,levels:states.map(s=>s.level),marks:states.map(s=>s.mark[1])});
  assert.deepEqual(errors,[]);
  assert.equal(metrics.gl,0);
  const t=metrics.transfer;
  assert.ok(t.samples>1000000&&t.attached>9000&&t.batches>0);
  assert.ok(t.streets>0&&t.ground>0&&t.panels>0&&t.stone>0);
  assert.ok(t.samplers<=t.limit&&t.locations<=16&&t.combined<=32&&t.housing<=16);
  if(touch)assert.equal(t.limit,16);
  assert.ok(t.probe.max<.0003&&t.probe.rms<.00002);
  assert.ok(t.probe.wet>5000&&t.probe.edge>100&&t.probe.dark>100);
  assert.ok(metrics.peak<1e-5&&metrics.probes>9500);
  assert.ok(states[0].mark[1]>states[1].mark[1]&&states[1].mark[1]>states[2].mark[1]);
  assert.ok(states[3].mark[1]>states[2].mark[1]);
  assert.deepEqual(states[0].mark,states[4].mark);
}finally{await browser.close()}
