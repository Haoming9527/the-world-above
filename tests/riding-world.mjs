// node tests/riding-world.mjs runs a survey of every bay in a live
// development build. Pass the build output directory as an argument
// for a production-only regression test of the tightest sheltered bay.
import assert from 'node:assert/strict';
import {createServer,preview} from 'vite';
import {launch} from './browser.mjs';

async function sweep(page){
  const results=await page.evaluate(async()=>{
    const {bikeAccess,pullOut,stepOff}=await import('/src/riding/access.js');
    const {createMotion}=await import('/src/riding/motion.js');
    const inventory=app.bikes.parked;
    const user={p:app.user.p.clone(),yaw:0};
    const motion=createMotion(app);
    const access=bikeAccess({user,barriers:app.barriers,camera:app.camera},inventory);
    const failures=[],tight=[],limited=[],sideBays=[],slow=[];
    let easy=0,lateral=0;
    const approaches=[0,Math.PI,Math.PI*.5,-Math.PI*.5,...Array.from({length:16},(_,j)=>j*Math.PI/8).filter((_,j)=>j%4)];
    // Check that it is possible to stand there, select this exact cycle
    // over its neighbours and reach a clear rideable stretch of surface.
    function check(b,i){
      let clear=false,seen=false;
      for(const angle of approaches)for(const d of [1.77,1.45,2.13,1.09,.83,2.64]){
        const {p}=user;
        const a=user.yaw=b.yaw+angle;
        p.set(b.p.x+d*Math.sin(a),b.p.y,b.p.z+d*Math.cos(a));
        if(!motion.free(p))continue;
        clear=true;
        if(access.find()!==b)continue;
        seen=true;
        const site=pullOut(b,user,motion);
        if(!site)continue;
        if(angle===0||angle===Math.PI)easy++;
        else if(Math.abs(angle)===Math.PI*.5){lateral++;sideBays.push({i,p:b.p.toArray(),angle,d})}
        else tight.push({i,p:b.p.toArray(),angle,d});
        // At pickup this single collider leaves the grid. Emulate the
        // resulting space, then restore it before testing the next bay.
        const active=b.barrier.active;
        try{
          b.barrier.active=()=>false;
          if(!stepOff(site,motion))limited.push({i,p:b.p.toArray(),angle,d,yaw:b.yaw,docked:b.docked});
          const trial={...site,p:site.p.clone(),speed:0,spin:0,frontSpin:0,crank:0,
            steer:0,lean:.13,grounded:true,vy:0};
          for(let k=0;k<24;k++)motion.step(trial,1/30,{x:0,z:-1});
          const travel=site.p.distanceTo(trial.p);
          if(!(travel>.1))slow.push({i,p:b.p.toArray(),angle,d,yaw:b.yaw,docked:b.docked,travel});
        }finally{b.barrier.active=active}
        return;
      }
      failures.push({i,p:b.p.toArray(),yaw:b.yaw,docked:b.docked,
        reason:seen?'blocked exit':clear?'out of reach':'no walking approach'});
    }
    inventory.forEach(check);
    for(const t of sideBays.concat(tight)){
      const b=inventory[t.i],{p}=user;
      t.choices={free:0,seen:0,ride:0,blocked:0};
      for(let j=-30;j<=30;j++)for(let k=-30;k<=30;k++){
        if(j*j+k*k>900)continue;
        p.set(b.p.x+.1*j,b.p.y,b.p.z+.1*k);
        user.yaw=Math.atan2(j,k);
        if(!motion.free(p))continue;
        t.choices.free++;
        if(access.find()!==b)continue;
        t.choices.seen++;
        if(pullOut(b,user,motion))t.choices.ride++;
        else if(!motion.pathFree(p,b.p,{barrier:b.barrier,barriers:[b.rail]}))t.choices.blocked++;
      }
    }
    return {total:inventory.length,docked:inventory.filter(b=>b.docked).length,
      loaded:inventory.filter(b=>b.load).length,easy,lateral,limited,sideBays,tight,failures,
      slowStarts:slow.length,slow:slow.slice(0,10)};
  });
  console.log(JSON.stringify(results,null,2));
  assert.ok(results.total>=1081);
  assert.equal(results.failures.length,0,'Some parked bikes could not be selected or wheeled out');
  assert.equal(results.limited.length,0,'No safe dismount spot beside a borrowed bicycle');
  assert.equal(results.slowStarts,0,'The bicycle could not roll forward from its exit pose');
}

async function mill(page){
  const start=await page.evaluate(()=>{
    const {user,bikes}=app;
    const b=bikes.parked.find(r=>Math.hypot(r.p.x+201.098,r.p.z+396.557)<.05);
    const a=b.yaw-Math.PI/2;
    user.pose([b.p.x+1.77*Math.sin(a),b.p.y,b.p.z+1.77*Math.cos(a)],a,-.49);
    app.step(.04);
    return {index:bikes.parked.indexOf(b),near:bikes.near===b,p:b.p.toArray(),visitor:user.p.toArray()};
  });
  console.log('Mill approach',start);
  assert.ok(start.near);
  const capture=async name=>{
    if(process.env.OUT)await page.screenshot({path:process.env.OUT+'/'+name+'.png'});
  };
  await capture('before');
  await page.keyboard.press('e');
  await page.waitForFunction(()=>!!app.bikes.active,null,{timeout:12000});
  const result=await page.evaluate(()=>{
    for(let k=0;k<10;k++)app.step(.08);
    const {active:b,parked}=app.bikes;
    return {index:parked.indexOf(b),taken:b.taken,p:b.p.toArray(),grounded:b.grounded};
  });
  console.log('Mill departure',result);
  assert.equal(result.index,start.index);
  assert.ok(result.taken&&result.grounded);
  assert.ok(Math.abs(result.p[0]-start.p[0])>1);
  await capture('released');
  await page.keyboard.down('w');
  try{await page.evaluate(()=>{for(let k=0;k<17;k++)app.step(.08)})}
  finally{await page.keyboard.up('w')}
  await page.keyboard.down('s');
  try{await page.evaluate(()=>{for(let k=0;k<7;k++)app.step(.08)})}
  finally{await page.keyboard.up('s')}
  const stop=await page.evaluate(()=>app.bikes.active.p.toArray());
  console.log('Mill stop',stop);
  assert.ok(Math.hypot(stop[0]-result.p[0],stop[2]-result.p[2])>1.8);
  await capture('stopped');
  await page.keyboard.press('e');
  await page.evaluate(()=>{for(let k=0;k<10;k++)app.step(.08)});
  assert.ok(await page.evaluate(()=>!app.bikes.active));
  await page.evaluate(([x,y,z])=>{
    app.user.pose([x+1.86,y,z-.64],1.895,-.397);
    app.step(.05);
  },start.p);
  await capture('after');
}

const outDir=process.argv[2],host={host:'127.0.0.1',port:0,strictPort:false};
const server=outDir?await preview({build:{outDir},preview:host}):await createServer({server:host});
if(!outDir)await server.listen();
let browser;
try{
  const port=server.httpServer.address().port;
  const run=await launch({url:'http://127.0.0.1:'+port+'/?freeze',width:1024,height:640,wait:false});
  browser=run.browser;
  const {page,errors}=run;
  await page.waitForFunction(()=>!!window.app||document.querySelector('#curtain .problem'),null,{timeout:180000});
  await page.evaluate(()=>{if(!window.app)throw Error(document.body.innerText.slice(0,300))});
  await page.locator('#curtain').waitFor({state:'hidden'});
  if(!outDir)await sweep(page);
  await mill(page);
  assert.deepEqual(errors,[]);
}finally{
  await browser?.close();
  await server.close();
}
