import {enter} from './stage.mjs';
import {capture} from '../../tests/browser.mjs';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {strict as assert} from 'node:assert';
import {cells,front} from '../../src/lido/cabana.js';

const touch=!!process.env.TOUCH;
const directory=resolve(process.argv[2]||'../private/lido/actions');
await mkdir(directory,{recursive:true});
const w=+(process.env.WIDTH||(touch?412:1280)),h=+(process.env.HEIGHT||(touch?866:720));
const {browser,page,errors}=await enter(w,h,touch);
const failures=[],visited=[];
try{
  const save=name=>capture(page,directory+'/'+name+'.png',{});
  const route=await page.evaluate(async()=>{
    const {walk}=await import('/scripts/lido/walk.js');
    app.time.hour=8.132;app.time.snap=true;app.time.meter=true;app.time.elapsed=7.09;
    app.user.pose(...app.lido.stops.west);
    app.draw(0);
    return walk(app);
  });
  console.log('walk',route);
  async function aim(id,x,z){
    const result=await page.evaluate(async({id,x,z})=>{
      const {S,Z}=await import('/src/lido/site.js');
      const {toSHZ}=await import('/src/base/space.js');
      const {camera,user,actions,world}=app;
      actions.reset();
      const target=toSHZ(actions.all.get(id).p());
      const s=S+x,d=Z+z,y=world.surface(s,d,.411);
      const yaw=Math.atan2(s-target.x,d-target.z);
      const tilt=Math.atan2(target.y-y-1.62,Math.hypot(s-target.x,d-target.z));
      user.pose([s,y,d],yaw,tilt);
      user.align(0,true);actions.frame(.1,camera.fov);
      app.draw(0);
      const next=user.p.clone();app.barriers.resolve(next,world.obstacles?.(next));
      return {wanted:id,gaze:actions.gaze()?.id,projected:actions.projected(innerWidth*.5,innerHeight*.5)?.id,
        drift:next.distanceTo(user.p),place:world.describe(user).title};
    },{id,x,z});
    visited.push(result);
    if(result.gaze!==id||result.projected!==id||result.drift>.027)failures.push(result);
    if(touch)await page.touchscreen.tap(w/2,h/2);else await page.keyboard.press('e');
  }
  async function focus(id,x,z){
    await aim(id,x,z);
    const state=await page.evaluate(()=>{
      const {actions,camera}=app;
      actions.frame(.826,camera.fov,true);app.draw(0);
      return {focused:!!actions.focus,fov:camera.fov};
    });
    if(!state.focused)failures.push([id,'focus']);
    await save(id);
    await page.evaluate(()=>{app.actions.back(true);app.camera.fov=58;app.camera.updateProjectionMatrix()});
  }
  for(const [id,x,z] of [
    ['lidowest',-20.964,-2.393],['lidoworks',-20.964,2.393],
    ['lidoCouch1',-9.474,-17.017],['lidoCouch2',-5.961,-17.335],
    ['lidoCouch4',3.923,-16.798],['lidoCouch6',8.807,-16.108],
    ['lidoBench1',18.539,-4.792],['lidoBench3',18.536,12.206]
  ])await focus(id,x,z);

  const movement=async(i,dt)=>page.evaluate(([i,dt])=>{
    app.time.elapsed+=dt;app.lido.cabins.update(dt);app.draw(0);
    const {t,position,locked}=app.lido.cabins.doors[i];
    return {t,position,locked};
  },[i,dt]);
  const passages=[];
  for(const [i,x] of cells.entries()){
    const id='lidoCabana'+(i+1);
    await aim(id,x+.432,front-1.403);
    const moving=await movement(i,.522);
    if(i===2)await save('opening');
    const open=await movement(i,.548);
    if(i===2)await save('open');
    if(moving.t<.39||moving.t>.61||open.t!==1)failures.push([id,'open',moving,open]);
    const enter=await page.evaluate(async([x,z])=>{
      const {walk}=await import('/scripts/lido/walk.js');
      return walk(app,{enter:[[x+.148,z-.725],[x+.148,z+2.201]]});
    },[x,front]);
    passages.push(enter);
    if(enter.errors.length)failures.push([id,'walk',enter.errors]);
    if(i===2)await focus('lidoMarks',x-.078,front+1.689);
    await aim(id,x-.219,front+1.315);
    const shut=await movement(i,1.076);
    if(i===2)await save('inside');
    if(shut.t!==0||!shut.locked)failures.push([id,'shut',shut]);
  }
  await aim('springwheel',-1.726,.087);
  const pressure=[];
  for(const [i,dt] of [.522,1.379,2.584,3.411,3.339,1.334,1.605].entries()){
    const state=await page.evaluate(dt=>{
      app.time.elapsed+=dt;app.draw(dt);
      const {spring,flow,impact}=app.lido;
      return {age:spring.age,flow,impact};
    },dt);
    pressure.push(state);
    if(i===0||i===5){
      await page.evaluate(()=>{app.user.pose(...app.lido.stops.jet);app.user.align(0,true);app.draw(0)});
      await save('jets'+i);
    }
  }
  if(pressure[0].age<0||pressure.at(-1).age!==-1||pressure[5].flow<.88)failures.push(['wave',pressure.map(p=>[p.age,p.flow])]);
  const mirror=await page.evaluate(()=>{
    const {time,lido,user,camera}=app;
    user.pose(...lido.stops.shallow);user.align(0,true);app.draw(0);
    const begin=lido.bath.captures;
    user.phase=Math.PI-.136;
    const start=time.elapsed;
    for(let i=0;i<12;i++){
      user.speed=1.54;user.p.x+=1.54/60;
      user.phase+=Math.PI*1.54/(60*.72);
      user.align(0,true);
      time.elapsed+=1/60;app.draw(1/60);
    }
    return {captures:lido.bath.captures-begin,wake:lido.bath.u.wake.value.map(a=>a.toArray()),
      start,draw:lido.bath.draw,mirror:lido.bath.u.hasMirror.value,
      near:lido.stats,level:app.settings.tier};
  });
  if(mirror.mirror<.9||!mirror.captures||mirror.captures>=12||!mirror.wake.some(a=>a[2]>=mirror.start))failures.push(['mirror',mirror]);
  await save('ripples');
  const report={route,visited,passages,mirror,pressure,failures,errors};
  await writeFile(directory+'/checks.json',JSON.stringify(report,null,2));
  console.info({touch,issued:visited.length,failures,errors,mirror,peak:pressure[5].flow});
  assert.equal(route.errors.length,0);assert.equal(errors.length,0);assert.equal(failures.length,0);
}finally{await browser.close()}
