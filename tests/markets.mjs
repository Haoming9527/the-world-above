import assert from 'node:assert/strict';
import {traveller} from './traveller.mjs';
const {walk,face,use,state,page,snap,close,touch,advance}=await traveller('arcades');
const front=async(section)=>{
  const v=await page.evaluate(section=>{
    const {frame,transfer}=app.ward.market[section];
    const p=frame.intrinsic(0,0,3.781);p.y=.119;
    app.user.pose(p.toArray(),frame.a,.111);app.time.meter=true;app.time.snap=true;
    app.step(.042);
    return transfer.meta?.hash;
  },section);
  assert.ok(v,section+' light cache');
  await snap(section);
};
const go=async(section,x,z)=>{
  const [a,,b]=await page.evaluate(([s,x,z])=>app.ward.market[s].frame.intrinsic(x,0,z).toArray(),[section,x,z]);
  await walk(a,b);
};
const pick=async(id)=>{
  const [az,alt]=await page.evaluate(id=>{
    const v=app.actions.all.get(id).p().clone().sub(app.camera.position);
    const a=-app.user.p.x/2560;
    v.applyAxisAngle(v.clone().set(0,0,1),a);
    return [Math.atan2(-v.x,-v.z),Math.atan2(v.y,Math.hypot(v.x,v.z))];
  },id);
  await face(az,alt);
  await use(id);
};
const study=async(id)=>{
  await pick(id);
  await advance(.646);
  assert.equal(await page.evaluate(()=>app.actions.focus?.amount),1,id);
  await snap(id);
  if(touch)await page.touchscreen.tap(202,398);else await page.keyboard.press('e');
  await advance(.67);
  assert.equal(await page.evaluate(()=>!!app.actions.focus),false);
};
const outside=async(section)=>{
  await go(section,0,3.8);
  await page.evaluate(()=>{for(let i=0;i<48;i++)app.world.update(.071);app.step(.04)});
  if(section!=='archive')assert.equal(await page.evaluate(s=>app.ward.market[s].doors.data.travel,section),0);
};
const test=async(section)=>{
  const visit=(x,z)=>go(section,x,z);
  await front(section);
  await visit(0,-1.04);
  if(section!=='archive')assert.equal(await page.evaluate(s=>app.ward.market[s].doors.data.travel,section),1);
  await snap(section+'-enter');
  if(section==='workshop'){
    await visit(-1.05,-1.289);
    await study('loop-wheel');
    const v=await page.evaluate(()=>app.ward.market.workshop.state.omega);
    assert.ok(v>6&&v<10.8);
    await visit(.04,-.93);
  }else if(section==='grafts'){
    await study('grafts-bench');
    await visit(1.46,-1.162);
    await visit(1.498,-2.27);
    await study('grafts-register');
    await visit(1.395,-1.25);
    await visit(0,-1.043);
  }else{
    await visit(-.045,-6.351);
    await study('rain-card');
    for(let i=1;i<=4;i++){
      await pick('rainwheel');await advance(1.13);
      assert.equal(await page.evaluate(()=>app.ward.market.archive.getPage()),i%4);
      await snap('rain-'+i);
    }
    await visit(0,-1.727);
    await visit(-3.05,-1.75);
    await study('archive-book');
    await visit(0,-1.694);
    await visit(.088,-6.56);
    await visit(4.36,-6.56);
    await visit(4.33,-5.47);
    await study('archive-seat');
    await visit(4.36,-6.493);
    await visit(.045,-6.471);
  }
  await outside(section);
};
try{
  for(const name of (process.env.LOTS||'workshop grafts archive').split(' '))await test(name);
  assert.equal(await page.evaluate(()=>app.ward.market.workshop.running()),false);
  console.log('Complete market walk',touch?'touch':'desktop');
}finally{await close()}

