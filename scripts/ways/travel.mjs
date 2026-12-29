import {launch} from '../../tests/browser.mjs';
import {writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';

const opts=JSON.parse(process.argv[3]||'{}');
const url=(opts.url??'http://127.0.0.1:5527/')+'scripts/ways/fixture.html?'+
  (opts.query??'q=2&cold&detail&forest&tracks');
const {page,browser,errors}=await launch({url,width:opts.w??1280,height:opts.h??720,touch:opts.touch,wait:false});
try{
  await page.waitForFunction(()=>window.app,{}, {timeout:60000});
  const data=await page.evaluate(async()=>{
    const a=window.app,{user,world,ways,actions,camera,renderer}=a,gl=renderer.getContext();
    const {toSHZ,upAt}=await import('/src/base/space.js');
    const {routes,stats}=ways;
    const ticks=[],failures=[],landings=[],levels=[],intervals=[],memory=[];
    const near=(x,y)=>Math.abs(x-y)<.0001;
    const pose=(r,t,q=0,h=0)=>user.pose([r.S(t,q),r.h(t,q)+h,r.Z(t,q)],Math.atan2(-r.ds,-r.dz),-.18);
    const East=routes.find(r=>r.east),ramp=routes.find(r=>r.ramp);
    const draw=(time=0,hour=8)=>{
      a.draw({time,hour});
      const error=gl.getError();
      if(error)failures.push('GL error '+error);
    };
    let elapsed=0;
    function walk(r,start,end,q,run,dt,keep=false){
      if(!keep)pose(r,start,q);
      const sign=Math.sign(end-start);
      const count=Math.ceil((Math.abs(start-end)/(run?4.28:1.54)+3)/dt);
      const input={x:0,z:-1,run};
      user.yaw=Math.atan2(-r.ds*sign,-r.dz*sign);
      let maxDrift=0,maxHeight=0,at=start,progress=0,steps=0,next=1,sample=0;
      for(let i=0;i<count;i++){
        user.tick(dt,input,world,false);
        const [t,offset]=r.from(user.p.x,user.p.z);
        maxDrift=Math.max(maxDrift,Math.abs(offset-q));
        maxHeight=Math.max(maxHeight,Math.abs(r.h(t,offset)-user.p.y));
        at=t;progress+=user.distance;steps++;elapsed+=dt;
        if(i%15===0)ways.update(camera);
        if(progress>=next){
          draw(elapsed,run?8:20);
          next+=117;
          sample++;
        }
        if(sign*t>=sign*end)break;
      }
      const state={id:r.id,start,end,run,dt,at,maxDrift,maxHeight,progress,steps,sample};
      ticks.push(state);
      if(sign*at<sign*end||maxHeight>.002||maxDrift>.68)failures.push(state);
    }
    for(const r of routes){
      walk(r,.22,r.length-.39,0,true,.089);
      walk(r,r.length-.14,.33,-r.radius*.38,false,.062);
    }
    pose(East,326.5);
    walk(East,326.5,353,0,true,.044);
    user.velocity.set(0,0,0);
    walk(ramp,-4,23.64,0,true,.057,true);
    for(const r of routes){
      const t=r.length*.496;
      pose(r,t,0,63);
      user.fly(true,world);
      for(let i=0;i<400&&user.p.y>r.grade(t)+5;i++){
        user.tick(.043,{x:0,z:0,vertical:-1,run:false},world,true);
        if(i%44===0)draw(elapsed+i*.043,17.3);
      }
      const ok=user.fly(false,world),tag=world.describe(user);
      const [u,q]=r.from(user.p.x,user.p.z);
      const row={id:r.id,ok,name:tag.title,h:user.p.y,error:user.p.y-r.h(u,q)};
      landings.push(row);
      if(!ok||tag.title!==r.name||Math.abs(row.error)>.002)failures.push(row);
      draw(elapsed,17.31);
    }
    // Acquire the bench through the same projected centre as a touch or the
    // eye reticle, hold the seated gaze, then restore the observer's pose.
    pose(East,160,-2.409);
    const seat=actions.all.get('east-river-seat'),before=camera.position.clone(),fov=camera.fov;
    upAt(user.p.x,camera.up);camera.lookAt(seat.p());camera.updateMatrixWorld(true);
    const target=actions.projected(innerWidth/2,innerHeight/2);
    const used=actions.use(target);
    for(let i=0;i<16;i++)actions.frame(.05,fov,false);
    const bench={id:target?.id,used,height:toSHZ(camera.position).y,userHeight:user.p.y,back:actions.focus?.back};
    actions.look(4.43,-2.77);
    actions.frame(.064,fov,false);draw(elapsed,6.3);
    bench.pan=actions.focus?.pan;bench.tilt=actions.focus?.tilt;
    actions.back();
    for(let i=0;i<16;i++)actions.frame(.05,fov,false);
    bench.restored=camera.position.distanceTo(before);
    if(bench.id!==seat.id||!used||!near(bench.restored,0)||!near(bench.pan,-1.46)||!near(bench.tilt,.72))
      failures.push(bench);
    for(const q of [0,3,1,2,a.settings.tier]){
      ways.setQuality(q);
      const extent=[280,388,488,570][q];
      for(const d of [-20,4,96,136,10,-1]){
        pose(East,158,0,extent+d-1.62);
        draw(elapsed,9.56);
        const item=ways.crossings.find(i=>i.r.east);
        const low=item.low.visible,high=!!item.walk?.group.visible;
        const row={tier:q,offset:d,low,high,cached:stats.cached};
        levels.push(row);
        if(low===high||high!==(d<0))failures.push(row);
      }
    }
    for(let loop=0;loop<3;loop++){
      for(const r of routes){
        pose(r,r.length*.4,.16);
        const start=performance.now();
        draw(elapsed,9.6);
        intervals.push({id:r.id,ms:performance.now()-start});
      }
      const {geometries,textures}=renderer.info.memory;
      memory.push({geometries,textures,programs:renderer.info.programs.length,cached:stats.cached});
    }
    if(memory[2].geometries>memory[1].geometries+2||memory[2].textures>memory[1].textures+1)failures.push(memory);
    return {width:innerWidth,height:innerHeight,stats,ticks,landings,bench,levels,intervals,memory,failures};
  });
  if(process.argv[2])await writeFile(process.argv[2],JSON.stringify({opts,data,errors},null,2));
  console.log({width:data.width,height:data.height,walks:data.ticks.length,
    totalMetres:data.ticks.reduce((s,t)=>s+t.progress,0),landings:data.landings.length,
    maxLandingError:Math.max(...data.landings.map(row=>Math.abs(row.error))),bench:data.bench,
    levels:data.levels.length,memory:data.memory,builds:data.stats.builds});
  assert.deepEqual(data.failures,[]);
}finally{await browser.close()}
if(errors.length)throw Error(errors.join('\n'));
