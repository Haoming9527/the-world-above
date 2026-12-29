import {launch,capture} from './browser.mjs';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const touch=process.argv.includes('--touch');
const viewport=touch?{width:426,height:888}:{width:1320,height:840};
const folder=(process.env.OUT||'../private/checks/objects')+(touch?'/touch':'/desktop');
await mkdir(folder,{recursive:true});
const {browser,page,errors}=await launch({touch,...viewport,url:(process.env.WORLD_URL||'http://127.0.0.1:5178/')+'?freeze&q='+(touch?0:2),debug:true});
const fixtures=[
  ['journal',-2.697,-.952],['pear',-2.865,-.784],['gardens',-2.249,-.063],
  ['bedside',-1.449,1.404,'lamps'],['sleeve',-1.503,1.685],['radio',-1.174,1.507,'radio'],
  ['breakfast',1.782,-.316],['tea',.727,-1.864],['armchair',1.641,-2.272],
  ['tap',2.537,1.239,'waterOn'],['drawer',2.768,2.56,'drawer'],
  ['sheer-1',-.986,-2.145,'drawn'],['glazing1',.80,-2.481,'slider'],
  ['egret',1.65,-4.638],['wash',-.316,3.466,'bathOpen'],
  ['gauge',3.025,-.53],['bench',3.186,-1.272],['bell',-1.55,-4.917],
  ['entrance',.196,2.49,'door']
];
const results=[];
async function tick(n,dt=1/24){
  await page.evaluate(({n,dt})=>{for(let i=0;i<n;i++)app.step(dt)}, {n,dt});
}
async function interact(){
  if(!touch){await page.keyboard.press('e');return}
  await page.touchscreen.tap(viewport.width/2,viewport.height/2);
}
try{
  await page.evaluate(()=>{app.time.meter=app.time.snap=true;app.time.rate=0;app.settings.reduce=false});
  for(const [id,x,z,key] of fixtures){
    const item=await page.evaluate(({x,z,id,key})=>{
      const {user:u,actions:a,home:h}=app;
      if(id==='glazing1')h.state.slide=1;
      const entry=a.all.get(id);
      if(!entry)return {failure:'missing'};
      const goal=entry.p().clone(),d=goal.clone();
      u.pose([x,54,z],0,0);
      u.barriers.resolve(u.p);u.align(0,true);
      d.sub(u.camera.position);
      u.yaw=Math.atan2(-d.x,-d.z);u.pitch=Math.atan2(d.y,Math.hypot(d.x,d.z));u.align(0,true);
      app.step(0);
      return {id,wanted:key?h.state[key]:null,match:a.current?.id,p:u.p.toArray(),goal:goal.toArray(),ready:!!a.current};
    },{id,x,z,key});
    if(item.match!==id){results.push(item);console.log('MISSED',item);continue}
    if(id==='glazing1'||id==='radio'||id==='journal'||id==='egret')await capture(page,folder+'/'+id+'-approach.png');
    await interact();await tick(11,.074);
    const state=await page.evaluate(key=>({state:key?app.home.state[key]:!!app.actions.focus||app.actions.current?.id==='bell',camera:app.camera.position.toArray(),
      fov:app.camera.fov,locked:!!document.pointerLockElement}),key||'');
    results.push({...item,...state,pass:state.state!==item.wanted&&(!!key||state.state===true)});
    await capture(page,folder+'/'+id+'.png');
    if(!key&&id!=='bell'){
      await interact();
      await tick(10,.072);
      assert.ok(!(await page.evaluate(()=>!!app.actions.focus)),'leave '+id);
    }
    if(id==='glazing1')await page.evaluate(()=>{app.home.state.slider=true;app.home.state.slide=1});
    if(id==='drawer')await page.evaluate(()=>{app.home.state.drawer=app.home.state.waterOn=false});
  }
  const stats=await page.evaluate(()=>app.sound.status());
  await writeFile(folder+'/objects.json',JSON.stringify({results,stats,errors:errors.slice(0,5)},null,2));
  console.log('passed',results.filter(r=>r.pass).length,'of',results.length,'status',stats.state);
  assert.ok(results.every(r=>r.pass),JSON.stringify(results.filter(r=>!r.pass)));
  assert.deepEqual(errors.slice(0,3),[]);
} finally{await browser.close()}
