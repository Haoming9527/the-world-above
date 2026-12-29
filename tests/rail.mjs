import assert from 'node:assert/strict';
import {traveller} from './traveller.mjs';
const {walk,snap,advance,face,use,state,close,touch,page}=await traveller('rail');
const step=async n=>page.evaluate(n=>{for(let i=0;i<n;i++)app.step(.086)},n);
const inspect=async()=>page.evaluate(()=>{
 const r=app.trip.ride,t=r?.now;
 return {active:app.trip.active,wait:!!app.trip.waiting,kind:app.world.aboard?.kind,mode:r?.phase,
   u:r?.u,car:t?.id,station:t?.station,next:t?.next,distance:t?.distanceToNext,speed:t?.speed,
   hud:app.trip.status(),now:app.time.elapsed};
});
const skip=process.argv.includes('--platform');
const key=async(k,button)=>touch?await page.locator('#'+button).tap():await page.keyboard.press(k);
try{
  await page.evaluate(skip=>{
    if(skip)app.user.pose([26.34,10.1,-42.69],0,-.209);
    else app.user.pose([5.415,.119,-42.624],Math.PI,-.128);
    app.time.elapsed=skip?78:68;
    const hud=document.getElementById('hud');
    hud.hidden=false;hud.classList.add('active');hud.style.transition='none';
    app.step(.04);
  },skip);
  if(!skip){
    await snap('landing');
    await use('rim-tamarind-1-call-0');await advance(1.82);
    await walk(5.415,-39.027);await face(Math.PI,-.054);
    await snap('lift');
    await use('rim-tamarind-1-ride');
    await advance(5.92);await snap('rising');
    await advance(5.248);await face(0,-.122);
    await snap('ready');assert.ok(Math.abs((await state()).y-10.1)<.009);
    await walk(5.415,-42.679);
    await walk(26.339,-42.679,.244);await face(0,-.21);
  }
  await snap('portal');
  await use('rim-tamarind-1-door-5');await step(1);
  assert.ok((await inspect()).wait);
  await snap('wait');
  for(let k=0;k<42&&(await inspect()).wait;k++)await step(6);
  await step(1);
  const d=await snap('open');
  assert.equal(d.action,'rim-tamarind-1-door-5');
  await use('rim-tamarind-1-door-5');await step(19);
  await snap('enter');await step(26);await snap('aisle');
  assert.equal((await inspect()).mode,'aboard');
  await face(Math.PI,-.071);await advance(2.526,'w');await advance(.33);
  console.log('Observation',await inspect());
  assert.ok((await inspect()).u>24.8);
  await snap('observation');
  await face(Math.PI*.51,-.097);await snap('window');
  await face(Math.PI,-.041);
  await key('x','tempo');await step(1);await key('x','tempo');await step(1);
  for(let i=0;i<18&&(await inspect()).station;i++)await step(6);
  assert.equal((await inspect()).hud.prompt,'Get off at East');
  await key('e','alight');await step(1);
  await page.screenshot({path:(process.env.OUT||'../private/checks/rail')+'/'+(touch?'touch':'desktop')+'/hud.png'});
  for(let k=0;k<70;k++){
    const a=await inspect();
    if(a.mode!=='aboard')break;
    await step(6);
    if(k%7===3){await snap('crossing'+k);console.log('Progress',await inspect())}
  }
  const arrived=await inspect();
  console.log('Arrival',arrived);
  assert.equal(arrived.mode,'alighting');
  await snap('arrival');await step(32);await snap('exit');
  await step(44);await snap('east');
  const s=await state();
  assert.ok(s.spot.startsWith('East'),s.spot);
  assert.ok(Math.abs(s.y-10.1)<.006);
  assert.equal((await inspect()).active,false);
  console.log('First passenger journey complete',touch?'touch':'desktop');
}finally{await close()}

