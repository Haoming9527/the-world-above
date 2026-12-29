/** Exercise the public furniture controls in the actual unmodified application. */
import {launch} from '../../tests/browser.mjs';
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {groundContacts} from './contacts.mjs';

const compact=process.argv.includes('--mobile');
const out=process.env.CIVIC_DIR||'../private/civic/journey';
const base=process.env.CIVIC_URL||'http://127.0.0.1:5178';
const {browser,page,errors,requests,log}=await launch({url:base+'/?freeze',width:compact?844:1520,height:compact?528:950,touch:compact});
try{
  await mkdir(out,{recursive:true});
  const info=await page.evaluate(async()=>{
    const {civicFrame,civicTap,civicSeats}=await import('/src/civic/index.js');
    const {user,camera,civic,time,draw,actions,renderer}=app;
    const byKind=kind=>civic.sites.find(site=>site.kind===kind);
    time.freeze=true;time.meter=true;time.hour=8.21;time.snap=true;
    const font=byKind('fountain'),chair=byKind('bench');
    const approach=(site,eye,at)=>{
      actions.reset();
      const f=civicFrame(site),p=f.intrinsic(...eye),q=f.point(...at);
      user.pose(p.toArray(),site.yaw,0);
      const a=camera.position.distanceTo(q);
      const b=q.clone().sub(camera.position).applyQuaternion(user.flightQuat.clone().invert());
      user.pose(p.toArray(),Math.atan2(-b.x,-b.z),Math.asin(b.y/a));
      const fov=54;
      actions.frame(0,fov,true);
      time.snap=true;draw(0);
      return actions.gaze()?.id;
    };
    const capture=(dt=0)=>{
      time.elapsed+=dt;
      draw(dt);
      const gl=renderer.getContext();
      return {image:renderer.domElement.toDataURL('image/png').split(',')[1],error:gl.getError(),
        stats:civic.stats,point:camera.position.toArray()};
    };
    window.verifyCivic=(step)=>{
      let status='';
      if(step==='tap'){
        status=approach(font,[.083,0,1.023],civicTap.press);
      }else if(step==='drinking'||step==='summitTap'){
        status=actions.use(actions.gaze());
      }else if(step==='closed'||step==='summitOff'){
        status='release';
      }else if(step==='summit'){
        const top=civic.sites.filter(s=>s.kind==='fountain'&&s.managed).sort((a,b)=>b.h-a.h)[0];
        if(!top)return null;
        status=approach(top,[.985,0,1.231],[0,.66,0]);
      }else if(step==='seat'){
        const [x,y,z]=civicSeats.bench[0];
        status=approach(chair,[x,0,1.267],[x,y+.132,z+.008]);
      }else if(step==='seated'){
        status=actions.use(actions.gaze());actions.frame(1,54,true);
      }else if(step==='rise'){
        status=actions.back(true);actions.frame(0,54,true);
      }else{
        const [kind,d]=step.split('/');
        const site=byKind(kind);
        if(!site)return null;
        status=approach(site,[.856,0,Number(d)],[0,kind==='parcel'?1:.638,0]);
      }
      const dt=({drinking:.548,closed:civicTap.duration,summitTap:.646,summitOff:civicTap.duration})[step]??0;
      return {...capture(dt),status,
        running:civic.group.children.find(o=>o.name.includes('Timed tap'))?.visible,focused:!!actions.focus};
    };
    return {sites:civic.sites.length,font,chair,tier:app.settings?.tier};
  });
  console.log('Live street',info);
  const report={info,steps:{}};
  for(const name of ['tap','drinking','closed','seat','seated','rise','cart/1.98','bicycle/2.36','rack/3.18','recycle/2.42','parcel/2.7','cafe/2.59','summit','summitTap','summitOff']){
    if((name==='summitTap'||name==='summitOff')&&!report.steps.summit)continue;
    const step=await page.evaluate(step=>verifyCivic(step),name);
    if(!step)continue;
    const {image,...state}=step;
    await writeFile(join(out,name.split('/')[0]+'.png'),Buffer.from(image,'base64'));
    report.steps[name]=state;
    console.log(name,state.status,state.stats.visible,'items',state.stats.triangles,'triangles');
    assert.equal(state.error,0);
  }
  report.profile=await page.evaluate(async()=>{
    const {civicFrame}=await import('/src/civic/index.js');
    const {civic,camera}=app;
    const view=camera.clone(),sites=civic.sites,stats=civic.stats;
    // Precompute bent poses. Only the streamer's updates are timed.
    const samples=sites.map((site,i)=>{
      const f=civicFrame(site),angle=12.477*i;
      return [f.point(Math.sin(angle)*1.4,1.58,2.23+1.1*Math.cos(angle)),f.point(0,.62,0)];
    });
    function place([p,q]){view.position.copy(p);view.lookAt(q);view.updateMatrixWorld();}
    const sum={visible:0,instances:0,batches:0,triangles:0,uploads:0};
    const peak={...sum};
    for(const sample of samples){
      place(sample);civic.update(view,0);
      for(const key in sum){sum[key]+=stats[key];peak[key]=Math.max(peak[key],stats[key]);}
    }
    for(const key in sum)sum[key]=Number((sum[key]/samples.length).toFixed(3));
    const cameras=samples.map(sample=>{place(sample);return view.clone();});
    const timings=[],batch=160;
    for(let block=0;block<36;block++){
      const start=performance.now();
      for(let i=0;i<batch;i++)civic.update(cameras[(block*batch+i)%samples.length],0);
      timings.push((performance.now()-start)/batch);
    }
    timings.sort((a,b)=>a-b);
    civic.update(camera,0);
    return {cells:stats.cells,poses:samples.length,samples:timings.length*batch,
      mean:sum,peak,msPerPose:{p50:timings[18],p95:timings[34]}};
  });
  console.log('Real placement sweep',report.profile);
  report.contacts=await page.evaluate(groundContacts);
  console.log('Estate contacts in millimetres',report.contacts);
  await writeFile(join(out,'journey.json'),JSON.stringify(report,null,2));
  assert.deepEqual(errors,[]);
  if(report.contacts){
    const {final,decks,orchard}=report.contacts;
    if(orchard)assert.ok(orchard.maxGap<.20&&orchard.maxBurial<.20,'A garden fixture missed its support');
    if(decks)assert.ok(decks.maxGap<.05&&decks.maxBurial<.05,'A quarter fixture missed its exact construction plane');
    assert.ok(final.maxMiss<33,'Water misses the drain');
    assert.ok(final.maxLow<=0&&final.maxGap<1.2,'A support lost contact with the ground');
    assert.ok(final.maxBurial<12,'Excessive settlement of a foot');
  }
  const stale=log.filter(s=>/Static light cache for LOOP|Refresh (cycle lighting|moving cycle joints|the repair joints)|Regenerate civic lighting/.test(s));
  assert.deepEqual(stale,[],'A change in cycle geometry invalidated one of the workshop, street or vehicle caches');
  const {tap,drinking,closed,seat,seated,rise}=report.steps;
  if(report.steps.summit){
    assert.ok(report.steps.summitTap.status&&report.steps.summitTap.running);
    assert.equal(report.steps.summitOff.running,false);
  }
  assert.equal(tap.status,info.font.id);
  assert.ok(drinking.status&&drinking.running);
  assert.equal(closed.running,false);
  assert.equal(seat.status,info.chair.id+'-0');
  assert.ok(seated.status&&seated.focused);
  assert.ok(rise.status&&!rise.focused);
  assert.ok(requests.filter(url=>url.includes('/civic/')).length>=5);
}finally{await browser.close();}
