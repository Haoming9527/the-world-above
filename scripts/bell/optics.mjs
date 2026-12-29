import {strict as assert} from 'node:assert';
import {mkdir,writeFile} from 'node:fs/promises';
import {launch,capture} from '../../tests/browser.mjs';

// Drive the actual app. The frozen clock lets each run sample the same
// interval, and the keyboard or touch event still follows the normal path.
const dir=process.argv[2]||'../private/bell/study';
await mkdir(dir,{recursive:true});
const url=new URL(process.env.WORLD_URL||'http://127.0.0.1:5178/');
url.searchParams.set('freeze','');
const compact=process.argv.includes('--compact');
if(compact)url.searchParams.set('q','0');
const {page,browser,errors}=await launch({
  url:url.href,touch:compact,width:compact?720:1360,height:compact?1280:1080
});
try{
  const results=await page.evaluate(async()=>{
    const {home,depot,indirect,renderer}=window.app;
    const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
    const gpu=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
    const bell=home.bell;
    await depot.ready();

    return {gpu,lit:!!indirect.uniforms,point:bell.clapper.toArray()};
  });
  console.log(results);
  assert(results.lit,'Bake the current interior lightmap first');
  const snap=async(name,eye,target,offset,fov,hour=6.3)=>{
    const [x,z]=offset;
    const pose=[[-2.21+x,54,-5.215+z],Math.atan2(x,z),Math.atan2(target-eye,Math.hypot(x,z)),eye];
    const info=await capture(page,dir+'/'+name+'.png',{pose,fov,time:{hour}});
    return {...info,name,pose,fov,hour};
  };
  const views=[
    await snap('approach',1.62,2.34,[.39,.72],57),
    await snap('bronze',2.318,2.372,[.094,.143],31),
    await snap('sheet',2.17,2.124,[.132,.217],58),
    await snap('return',2.18,2.257,[-.284,-.44],52),
    await snap('sunward',2.318,2.372,[-.094,-.143],31),
    await snap('noon',2.318,2.372,[.094,.143],31,12),
    await snap('dusk',2.17,2.124,[.132,.217],58,17.7),
    await snap('fixing',2.72,2.816,[.056,.096],24)
  ];
  await snap('rest',1.62,2.3535,[.39,.72],57);
  const gaze=await page.evaluate(()=>{
    const {sound,actions,time,home,listen}=window.app;
    const play=sound.play;
    window.strikes=[];
    sound.play=(id,point,gain,...rest)=>{
      if(id==='bell'){
        const local=home.bell.room.worldToLocal(point.clone());
        window.strikes.push({
          t:time.elapsed,gain,
          error:local.distanceTo(home.bell.clapper),point:point.toArray()
        });
      }
      return play(id,point,gain,...rest);
    };
    time.elapsed=.5;
    listen.update();
    return actions.gaze()?.id;
  });
  assert.equal(gaze,'bell');
  if(compact)await page.touchscreen.tap(360,640);
  else await page.keyboard.press('e');
  const events=await page.evaluate(async()=>{
    const {time,draw,home,sound}=window.app;
    await sound.unlock();
    for(let i=1;i<=9;i++){
      time.elapsed=.5+i/60;
      draw(1/60);
    }
    return {hits:window.strikes,position:home.bell.clapper.toArray(),sound:sound.status()};
  });
  console.log({hits:events.hits,pos:events.position,audio:events.sound.state});
  views.push(await snap('motion',2.17,2.124,[.132,.217],58));
  views.push(await snap('interaction',1.62,2.3535,[.39,.72],57));
  const cost=await page.evaluate(()=>{
    const {update}=window.app.home.bell;
    const h=1/60;
    for(let i=0;i<900;i++)update(i*h,h,1);
    const times=[];
    for(let j=0;j<11;j++){
      const start=performance.now();
      for(let i=1;i<=600;i++)update((900+600*j+i)*h,h,1);
      times.push((performance.now()-start)*1000/600);
    }
    return times.sort((a,b)=>a-b)[5];
  });
  console.log('Median CPU update µs',cost);
  await writeFile(dir+'/log.json',JSON.stringify({results,views,events,cost},null,2));
  assert(events.hits.some(e=>e.t>.5&&e.t<=.59&&e.gain>.45&&e.error<1e-8));
  assert.equal(events.sound.state,'running');
  assert(events.sound.played>=1&&events.sound.missing.length===0);
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
