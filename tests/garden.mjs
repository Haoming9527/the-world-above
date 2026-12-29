import assert from 'node:assert/strict';
import {traveller} from './traveller.mjs';

const {snap,advance,walk,face,use,page,touch,state,close}=await traveller('garden');
const gate=()=>page.evaluate(()=>({...app.orchard.gate.state}));
const aim=async id=>{
  const {yaw,pitch,d}=await page.evaluate(id=>{
    const {p}=app.user;
    const v=app.actions.all.get(id).p().clone().sub(app.camera.position);
    const c=Math.cos(p.x/2560),s=Math.sin(p.x/2560);
    const x=c*v.x+s*v.y,y=-s*v.x+c*v.y;
    return {yaw:Math.atan2(-x,-v.z),pitch:Math.atan2(y,Math.hypot(v.z,x)),d:v.length()};
  },id);
  await face(yaw,pitch);await advance(.089);
  const q=await state();
  assert.equal(q.action,id,JSON.stringify({id,yaw,pitch,d,...q}));
};
const visit=async (id,name=id)=>{
  await aim(id);
  await use(id);await advance(.89);
  const active=await page.evaluate(()=>app.actions.focus?.amount);
  assert.equal(active,1,id);
  await snap(name);
  if(touch)await page.touchscreen.tap(203,434);
  else await page.keyboard.press('e');
  await advance(.79);
  assert.equal(await page.evaluate(()=>!!app.actions.focus),false,id+' exit');
};
const pose=async(s,z,h=0,yaw=0,pitch=-.213)=>{
  await page.evaluate(({s,z,h,yaw,pitch})=>{
    const hud=document.getElementById('hud');
    hud.hidden=false;hud.classList.add('active');hud.style.transition='none';
    app.user.pose([s,h,z],yaw,pitch);
    app.step(.049);app.step(.061);
  },{s,z,h,yaw,pitch});
};
const leg=async(id,s,z)=>{
  await pose(s,z);
  await visit(id);
};

try{
  // Walk out through the gate and back. A visitor inside the closing
  // envelope must inhibit motion even with two successive presses.
  await page.evaluate(()=>{
    app.time.choose(8,0);
    app.orchard.mei.place(0,true);
  });
  await pose(59.57,-91.5,.056,-Math.PI/2,-.229);
  await snap('gate');
  await advance(1.744,'w');await advance(.4);
  const blocked=await snap('closed');
  assert.ok(Math.abs(blocked.x-61.131)<.027,JSON.stringify(blocked));
  await aim('east-gate');await use('east-gate');await advance(3.48);
  assert.equal((await gate()).slide,1);
  await aim('east-gate');await use('east-gate');await advance(.336);
  assert.equal((await gate()).slide,1);
  await face(-Math.PI/2,-.12);
  await walk(63.303,-91.5);await snap('through');
  await face(Math.PI/2);
  await walk(59.484,-91.5);await aim('east-gate');await use('east-gate');await advance(3.483);
  assert.equal((await gate()).slide,0);
  await snap('shut');
  await walk(55.279,-91.29);await face(-2.317,-.184);await advance(.54);await snap('hello');
  const hello=await page.evaluate(()=>{
    const m=app.orchard.mei;return {s:m.visitor.s,z:m.visitor.z,greet:m.visitor.greet};
  });
  assert.ok(hello.greet>.26,JSON.stringify(hello));
  await walk(54.058,-91.463);
  await walk(54.058,-104.628);await snap('shed');
  await walk(53.391,-108.979);
  await aim('landing-bell');await snap('bell');
  await page.evaluate(()=>{
    const play=app.sound.play;
    window.replies=[];
    app.sound.play=function(id,p,gain){
      if(id==='mei-reply'){
        const {visitor:v}=app.orchard.mei;
        replies.push({age:v.replyAge,s:v.s,z:v.z,range:p.distanceTo(app.camera.position),gain});
      }
      return play.call(this,...arguments);
    };
  });
  for(let i=0;i<2;i++){
    await use('landing-bell');await advance(.614);
    assert.equal(await page.evaluate(()=>app.orchard.shed.bell.count),i+1);
    await aim('landing-bell');
  }
  await face(-2.937,-.041);
  await advance(.994);
  const reportSignal=await page.evaluate(()=>{
    const {signal,visitor}=app.orchard.mei;
    return {time:visitor.replyAge,voices:window.replies,greet:visitor.greet,heard:signal.replies};
  });
  console.log('Signal',reportSignal);
  assert.equal(reportSignal.heard,1);
  assert.equal(reportSignal.voices.length,1);
  assert.ok(reportSignal.greet>.96&&reportSignal.time>0&&reportSignal.time<1.69);
  const reply=reportSignal.voices[0];
  assert.ok(reply.age>=0&&reply.age<.072&&reply.z> -89.1&&reply.gain===1&&reply.range>19&&reply.range<22);
  await snap('response');
  await visit('from-mei');
  await walk(53.265,-106.44);await walk(55.495,-105.522);await aim('moon-water');
  await use('moon-water');await advance(.63);
  await snap('pour');
  await walk(51.351,-105.438);await walk(51.368,-107.214);
  await visit('moon-east');
  await leg('first-pear',35.741,-79.434);
  await visit('tree-47');
  await leg('pear-cluster',37.26,-93.395);
  await leg('old-graft',36.433,-95.002);
  await leg('tree-38',35.439,-94.535);
  await pose(34.036,-63.416);
  await visit('orchard-index');
  const report=await page.evaluate(()=>{
    const {mei}=app.orchard;
    let minClearance=1000,moved=0;
    // Test actual capsule response along the whole scheduled walk, then
    // stand in the way and ensure the gardener stops and resumes.
    for(let k=0;k<=480;k++){
      const pt=mei.at(mei.span*k/480),s=pt.x,z=pt.z;
      if(Math.hypot(s-mei.body.x,z-mei.body.z)<.514)continue;
      const p={x:s,z,y:.114};
      app.barriers.resolve(p,app.world.obstacles(p));
      moved=Math.max(moved,Math.hypot(p.x-s,p.z-z));
    }
    app.time.choose(6.3,0);
    app.user.pose([54.108,.056,-97.692],0,0);
    for(let k=0;k<199;k++){
      mei.place(.068);
      minClearance=Math.min(minClearance,Math.hypot(app.user.p.x-mei.body.x,app.user.p.z-mei.body.z));
    }
    const waited=mei.distance;
    app.user.pose([46,.056,-91.5],0,0);
    for(let k=0;k<291;k++)mei.place(.069);
    const atBench=mei.distance;
    app.time.choose(8,0);
    for(let k=0;k<340;k++)mei.place(.068);
    const atGate=mei.distance;
    app.time.choose(23,0);app.user.pose([30,.056,-91.5],0,0);mei.place(.068);
    return {moved,waited,span:mei.span,minClearance,atBench,atGate,presentAtNight:mei.present,
       stale:app.indirect.stale??false,failures:app.depot.failures};
  });
  console.log(report);
  assert.ok(report.moved<.02&&report.minClearance>=.56);
  assert.ok(report.waited>1&&report.waited<report.span-1&&report.atBench<.05&&report.atGate>report.span-.05);
  assert.equal(report.presentAtNight,false);
  assert.equal(report.stale,false);assert.deepEqual(report.failures,[]);
}finally{await close()}
