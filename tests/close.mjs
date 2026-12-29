import {launch,capture} from './browser.mjs';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const config=JSON.parse(process.argv[3]||'{}');
const root=process.argv[2]||'../private/checks/close';
await mkdir(root,{recursive:true});
const {browser,page,errors}=await launch({url:(process.env.WORLD_URL||'http://127.0.0.1:5178/')+'?freeze&q='+(config.q??2),
  width:config.width??1280,height:config.height??768,touch:!!config.touch,debug:true});
try{
  if(config.eval)await page.evaluate(config.eval);
  await page.evaluate(({hour,elapsed})=>{
    app.time.meter=app.time.snap=true;
    Object.assign(app.time,{hour:hour??6.3,elapsed:elapsed??1.625});
  },config);
  const results=[];
  for(const id of config.ids){
    const r=await page.evaluate(id=>{
      const {actions,user,world,camera}=app;
      actions.back(true);actions.reset();
      const act=actions.all.get(id);
      if(!act)throw Error('Missing interaction '+id);
      const params=typeof act.inspect==='function'?act.inspect():act.inspect;
      if(!params)throw Error('Missing inspection '+id);
      actions.inspect(params);
      app.step(.073);app.step(.073);app.step(.073);
      for(let i=0;i<9;i++)app.step(.086);
      return {id,eye:camera.position.toArray(),target:params.target.toArray(),length:params.eye.distanceTo(params.target),fov:camera.fov};
    },id);
    results.push(r);
    console.log(r.id,r.length,r.fov,await capture(page,root+'/'+id+'.png'));
  }
  await writeFile(root+'/focus.json',JSON.stringify({results,errors},null,2));
}finally{await browser.close()}
assert.deepEqual(errors,[]);
