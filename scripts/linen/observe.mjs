// Start Vite first. This uses the room in an isolated Chrome page.
import {launch} from '../../tests/browser.mjs';
import {mkdir} from 'node:fs/promises';
import {join} from 'node:path';

const touch=process.argv.includes('--touch');
const directory=process.env.CAPTURES;
const url=new URL(process.env.BASE??'http://127.0.0.1:5178/');
url.search=new URLSearchParams({freeze:1,q:touch?0:2,adaptive:0});
const {page,browser,errors}=await launch({url:null,width:touch?390:1920,
  height:touch?844:1080,touch,dpr:touch?2:1});
try{
  await page.routeWebSocket('**/*',()=>{});
  await page.goto(url.href,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.app,null,{timeout:120000});
  const result=await page.evaluate(async()=>{
    const {swatch}=await import('/scripts/linen/swatch.mjs');
    const a=window.app,{home,user,actions,camera}=a;
    const sheet=home.room.getObjectByName('West curtain');
    if(!sheet||a.indirect.stale)throw Error('Missing drape or outdated lightmaps');
    const sequence=[];
    for(const hz of [30,60]){
      user.pose([-2,54,-1.85],0,0);
      for(const opening of [true,false]){
        const target=actions.all.get('sheer-1');
        camera.lookAt(target.p());camera.updateMatrixWorld(true);
        const selected=actions.gaze(),touch=actions.projected(innerWidth*.5,innerHeight*.5);
        if(selected!==target||touch!==target)throw Error('Missed the moving curtain control');
        actions.use(selected);
        let prev=home.state.gather;
        for(let frame=0;frame<2*hz;frame++){
          home.update(frame/hz,1/hz,user);
          const next=home.state.gather;
          if((next-prev)*(opening?1:-1)<0)throw Error('Runner reversal');
          prev=next;
        }
        if(Math.abs(prev-Number(opening))>.003)throw Error('Curtain travel incomplete');
        sequence.push({hz,opening,gather:prev});
      }
    }
    Object.assign(home.state,{gather:0,drawn:false,slide:.789,slider:true});
    user.reset();
    a.time.meter=true;a.time.snap=true;
    a.draw();
    const material=swatch(a);
    document.querySelectorAll('#curtain,#hud,#iris,#iristext').forEach(e=>e.style.display='none');
    return {sequence,material};
  });
  if(directory)await mkdir(directory,{recursive:true});
  const views={
    wake:[],day:[null,12],night:[null,22],
    hem:[[[-.856,54,-2.938],.925,-.391,.477],6.3,0,1],
    weave:[[[-1.464,54,-3.086],.341,-.026,1.4],6.3],
    balcony:[[[.19,54,-5.957],2.672,-.034],6.3,0,1],
    pulled:[null,6.3,1],half:[null,6.3,.55]
  };
  for(const [name,config] of Object.entries(views)){
    await page.evaluate(([pose,h=6.3,gather=0,slide=.789])=>{
      const a=app;
      if(pose)a.user.pose(...pose);else a.user.reset();
      a.time.elapsed=1.625;a.time.choose(h,0);
      Object.assign(a.home.state,{gather,drawn:gather===1,slide});
      a.draw();
      // The clock is frozen for captures, so explicitly refresh the live
      // reflection after switching the sun or the position of the curtains.
      a.studio.refresh();a.draw();
      const expected=a.camera.position.z< -3.747?3:9;
      if(a.home.room.getObjectByName('West curtain').renderOrder!==expected)throw Error('Pane order');
      const error=a.renderer.getContext().getError();
      if(error)throw Error('GL '+error);
    },config);
    if(directory)await page.screenshot({path:join(directory,name+'.png'),timeout:60000});
  }
  if(errors.length)throw Error(errors.slice(0,3).join('\n'));
  console.log(JSON.stringify(result,null,2));
}finally{await browser.close()}

