// Drive real events at both entrances and through the boarding interlock.
// Freeze only the animation clock so each input receives a known timestep.
import assert from 'node:assert/strict';
import {traveller} from './traveller.mjs';
const {walk,snap,advance,face,use,state,close,touch,page}=await traveller('ferry');
const step=async n=>page.evaluate(n=>{for(let i=0;i<n;i++)app.step(.087)},n);
const voyage=()=>page.evaluate(()=>{
 const t=app.trip.ride,r=app.fleet.ride;
 return {phase:t?.phase,hud:app.trip.status(),aboard:app.world.aboard?.kind,state:r.state,length:r.length,
  speed:r.speed,progress:r.progress,distance:r.distance,gate:app.fleet.vessels[0].gate,elapsed:app.time.elapsed};
});
const tempo=async (expected)=>{
  if(touch)await page.locator('#tempo').tap();else await page.keyboard.press('x');
  await page.waitForFunction(v=>app.trip.status().speed===v,expected,{timeout:1800}).catch(async e=>{
    console.error('Event stream',await page.evaluate(()=>window.touches));throw e;
  });
  await step(1);
};
// Two approaches cross the regular passenger circuit. Forecast encounters
// along this leg, including the bend at the end of the pier. Yield to an
// occupied path and check again as people move. The original walk still
// verifies the exact destination and uses the actual controls.
async function crossPier(x,z){
  const conflict=()=>page.evaluate(({x,z})=>{
    const p=app.user.p,seconds=Math.hypot(x-p.x,z-p.z)/1.54;
    const walkers=app.crowd.live.filter(w=>w.actor.present&&w.actor.street==='Reed Line');
    for(let i=0;i<=Math.ceil((seconds+.3)*10);i++){
      const t=i*.1,u=Math.min(1,t/seconds);
      const px=p.x+u*(x-p.x),pz=p.z+u*(z-p.z);
      for(const w of walkers){
        const q=w.path.at(w.actual+t*w.look.speed);
        // 235 mm visitor radius, 213 mm person, plus stride and approach.
        if(Math.hypot(q.x-px,q.z-pz)<.65)return w.actor.id;
      }
    }
    return null;
  },{x,z});
  for(let n=0;;n++){
    const id=await conflict();
    if(id===null){
      if(n)console.log('Crossing clear after',(.2*n).toFixed(1),'s');
      break;
    }
    if(!n)console.log('Yielding on the pier to',id);
    assert.ok(n<60,'Pier crossing remained occupied');
    await advance(.2);
  }
  await walk(x,z);
}
const justWalk=process.argv.includes('--walk');
const ramp=touch || process.argv.includes('--ramp');
try{
 await page.evaluate(ramp=>{
   app.user.pose([ramp?44.432:.468,.119,-126.961],0,-.161);
   window.touches=[];
   for (const k of ['pointerdown','click','pointerup','touchcancel'])document.addEventListener(k,e=>{
     const b=e.target.closest('button');
     if(b)touches.push([performance.now(),k,e.pointerType,b.id,e.target.tagName,e.defaultPrevented,app.trip.status().speed]);
   },{capture:true});
   const hud=document.getElementById('hud');
   hud.hidden=false;hud.classList.add('active');hud.style.transition='none';
   app.step(.04);
 },ramp);
 await snap('shore');
 if(ramp){
   await walk(44.432,-134.251);await face(Math.PI/2,-.24);
   await snap('first');
   await walk(28,-134.25);await snap('slipway');
   await walk(11.323,-134.25);await face(0,-.12);
   await snap('threshold');await walk(11.323,-138.81);
 }else{
   await walk(.468,-131.791);await face(0,-.341);await snap('top');
   await walk(.468,-133.67);await snap('steps');
   await crossPier(.468,-138.812);await face(-Math.PI/2,-.082);
   await snap('pier');
 }
 await walk(13,-138.813);
 await face(0,-.119);await advance(.125);
 const p=await snap('gate');
 assert.ok(Math.abs(p.y+1.50)<.003);
 assert.equal(p.action,'reed-boat');
 if(!justWalk){
   await use('reed-boat');
   await step(24);await snap('board');
   assert.equal((await voyage()).phase,'boarding');
   await step(31);await snap('gangway');
   await step(72);await snap('inside');
   let first=await voyage();
   console.log('Ready',first);
   assert.equal(first.phase,'aboard');assert.equal(first.aboard,'boat');
   await face(1.48,-.113);
   await step(12);await snap('interlock');
   await tempo('3×');await tempo('8×');await tempo('16×');await snap('depart');
   assert.equal((await voyage()).hud.speed,'16×');
   await face(0,-.067);
   const seen=new Set();
   let last=0;
   for(let i=0;i<115;i++){
     const v=await voyage();
     if(v.phase!=='aboard')break;
     assert.ok(v.progress>=last);last=v.progress;
     if(!seen.has(v.state)){
       await snap(v.state);seen.add(v.state);console.log('Leg',v);
     }
     if(i===4)await snap('crossing');
     if(i===51)await snap('water');
     await step(v.progress>.982?2:5);
   }
   const end=await voyage();
   console.log('Return',end);
   assert.equal(end.phase,'landing');assert.ok(seen.has('turning'));
   await snap('landing');await step(85);await snap('returning');
   await step(62);const landed=await snap('home');
   assert.equal((await voyage()).state,'docked');
   assert.equal((await voyage()).phase,undefined);
   assert.ok(Math.abs(landed.y+1.5)<.004);
 }
 await walk(13,-138.813);
 if(ramp){
   await crossPier(.468,-138.811);
   await walk(.468,-131.231);
   await walk(.468,-127.028);
 }else{
   await walk(11.311,-138.812);
   await walk(11.311,-134.289);
   await walk(27,-134.289);await snap('midpoint');
   await walk(44.465,-134.281);await walk(44.465,-127.368);
 }
 assert.ok(Math.abs((await state()).y-.119)<.006);
 await snap('away');
 console.log('Pier passage complete',touch?'touch':'desktop');
}finally{await close()}
