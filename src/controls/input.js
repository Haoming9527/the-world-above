import {clamp,smooth} from '../base/space.js';

const bindings=new Set(['KeyW','KeyA','KeyS','KeyD','KeyQ','KeyE','KeyF','KeyX','KeyH','KeyM','KeyR','KeyT','KeyG','KeyV','KeyB',
  'ArrowUp','ArrowLeft','ArrowRight','ArrowDown','ShiftLeft','ShiftRight','ControlLeft','ControlRight','KeyC','KeyZ','Space','Escape']);
const pressed=(modes,...keys)=>keys.some(k=>modes.has(k))?1:0;

export function inputs({canvas,actions,ui,settings,sound,user,trip,bikes}) {
  const pressedKeys=new Set();
  const input={x:0,z:0,vertical:0,run:false,slow:false};
  const drags=new Map();
  let stick=null,vertical=null,look=null,pinch=0,tickLock=0,held=false;
  function unlockedSound(){
    if(!settings.sound||held)return;
    held=true;
    sound.unlock().catch(()=>{}).finally(()=>{held=false});
  }
  function reset(){
    stick=look=vertical=null;pinch=0;
    canvas.classList.remove('looking','hot');
    pressedKeys.clear();drags.clear();ui.stick(null);
  }
  function lock(){
    if(!canvas.requestPointerLock||document.pointerLockElement||ui.busy)return;
    try{
      const request=canvas.requestPointerLock();
      request?.catch?.(()=>ui.notice('Hold and drag to look around'));
    }catch{}
  }
  function release(){
    reset();if(document.pointerLockElement===canvas)document.exitPointerLock();
  }
  const moveLook=(dx,dy,rate)=>{
    if(Math.abs(dx)>800||Math.abs(dy)>800)return;
    if(!dx&&!dy)return;
    if(!bikes.look(dx*rate,dy*rate))actions.look(dx*rate,dy*rate);
    ui.interact('look');
  };
  // Resolve the same action for E and the floating prompt. A valve, seat,
  // or other control under the crosshair takes priority over a nearby bike.
  function use(){
    if(trip.active)trip.act();
    else if(bikes.active)bikes.use();
    else {
      const target=actions.gaze();
      if(actions.focus||target)actions.use(target);
      else if(bikes.near||bikes.summoning)bikes.use(bikes.near);
    }
    ui.interact('use');
  }
  function keydown(e){
    if(canvas.inert)return;
    const key=e.code;
    if(e.ctrlKey&&key!=='ControlLeft'&&key!=='ControlRight'&&!user.flight||e.metaKey||e.altKey||!bindings.has(key))return;
    if(ui.busy){
      if(!e.repeat&&(key==='Escape'||key==='KeyM')){e.preventDefault();ui.close()}
      return;
    }
    if(e.target.closest?.('button, input, a, select')&&(key==='Space'||key.startsWith('Arrow')))return;
    e.preventDefault();
    if(e.repeat)return;
    if(key==='Escape'){
      if(!actions.back()&&document.pointerLockElement!==canvas&&performance.now()-tickLock>180)ui.open();
      return;
    }
    unlockedSound();
    pressedKeys.add(key);
    if(key==='KeyE')use();
    if(key==='KeyB'){bikes.summon();ui.interact('use')}
    if(bikes.active&&key==='Space')bikes.hop();
    if(bikes.active&&key==='KeyC')bikes.toggleCamera();
    if(key==='KeyX')trip.faster();
    if(key==='KeyM'||key==='KeyH'){release();ui.open()}
    if(key==='KeyT')ui.nextLight();
    if(key==='KeyF')ui.flight();
    if(key==='KeyR'){if(bikes.active)bikes.ring();else ui.home()}
    if(key==='KeyG')ui.unclutter();
    if(key==='KeyV')ui.fullscreen();
    if(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown'].includes(key))ui.interact('walk');
  }
  function pointerDown(e) {
    if(ui.busy||e.button>0)return;
    e.preventDefault();unlockedSound();
    canvas.focus({preventScroll:true});
    const touch=e.pointerType!=='mouse';
    if(touch)ui.touch(true);
    if(document.pointerLockElement===canvas){
      // Turning with the captured mouse shouldn't put the rider back on foot.
      if(!bikes.active&&!trip.active)use();
      return;
    }
    const {pointerId:id,clientX:x,clientY:y}=e;
    const rec={id,x,y,ox:x,oy:y,t:performance.now(),moving:false,touch,dx:0,dy:0};
    if(touch&&actions.focus&&look){
      rec.mode='pinch';pinch=Math.hypot(x-look.x,y-look.y);look.moving=true;
    }else if(touch&&!actions.focus&&!stick&&x<.44*innerWidth&&y>.223*innerHeight){
      stick=rec;rec.mode='stick';
    }else if(!look){
      look=rec;rec.mode='look';
      if(!touch)canvas.classList.add('looking');
    }else return;
    drags.set(id,rec);
    try{canvas.setPointerCapture(id)}catch{}
  }
  function pointerMove(e) {
    if(ui.busy)return;
    if(document.pointerLockElement===canvas){
      moveLook(e.movementX,e.movementY,.00223);return;
    }
    const rec=drags.get(e.pointerId);
    if(!rec){
      if(e.pointerType==='mouse'){
        const active=!bikes.active&&(actions.focus||actions.projected(e.clientX,e.clientY)||bikes.aimed(e.clientX,e.clientY));
        canvas.classList.toggle('hot',!!active);
        ui.wakePointer();
      }
      return;
    }
    const {clientX:x,clientY:y}=e;
    const dx=x-rec.x,dy=y-rec.y;
    rec.x=x;rec.y=y;
    if(Math.hypot(x-rec.ox,y-rec.oy)>(rec.touch?6:3))rec.moving=true;
    if(rec.mode==='pinch'){
      if(look&&pinch>10){
        const next=Math.hypot(x-look.x,y-look.y);
        actions.zoom(Math.log(Math.max(10,next)/pinch));pinch=next;
      }
      return;
    }
    if(!rec.moving)return;
    if(rec.mode==='stick'){
      const r=clamp(.104*Math.min(innerHeight,innerWidth),44,63);
      const d=Math.hypot(x-rec.ox,y-rec.oy);
      const scale=smooth(.055,.83,d/r);
      rec.dx=(x-rec.ox)/d*scale||0;rec.dy=(y-rec.oy)/d*scale||0;
      rec.run=d>r*1.53;
      ui.stick(rec,r);ui.interact('walk');
    }else if(look===rec&&!pinch){
      moveLook(dx,dy,rec.touch?1.46/Math.min(innerWidth,innerHeight):.00315);
    }
  }
  function finish(e){
    const rec=drags.get(e.pointerId);
    if(!rec)return;
    if(e.type==='pointerup'&&!ui.busy&&!rec.moving&&performance.now()-rec.t<420&&rec.mode!=='pinch'){
      const target=!bikes.active&&actions.projected(rec.x,rec.y,rec.touch?.05:.006);
      const bike=!target&&!actions.focus&&!bikes.active&&bikes.aimed(rec.x,rec.y);
      if(actions.focus||target){actions.use(target);ui.interact('use')}
      else if(bike){bikes.use(bike);ui.interact('use')}
      else if(!rec.touch)lock();
    }
    if(rec===stick){stick=null;ui.stick(null)}
    if(rec.mode==='pinch')pinch=0;
    if(rec===look){look=null;canvas.classList.remove('looking');pinch=0}
    drags.delete(rec.id);
  }
  const pad=ui.vertical;
  for(const button of pad){
    button.addEventListener('pointerdown',e=>{
      e.preventDefault();unlockedSound();
      vertical={id:e.pointerId,sign:+button.dataset.vertical};
      button.setPointerCapture(e.pointerId);ui.interact('walk');
    });
    for(const k of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(k,e=>{
      if(e.pointerId===vertical?.id)vertical=null;
    });
  }
  addEventListener('keydown',keydown);
  addEventListener('keyup',e=>pressedKeys.delete(e.code));
  addEventListener('blur',reset);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)reset()});
  document.addEventListener('pointerlockchange',()=>{
    reset();tickLock=performance.now();ui.locked(document.pointerLockElement===canvas);
  });
  document.addEventListener('pointerlockerror',()=>ui.notice('Drag the scene to look around'));
  canvas.addEventListener('pointerdown',pointerDown);
  canvas.addEventListener('pointermove',pointerMove);
  for(const name of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(name,finish);
  canvas.addEventListener('contextmenu',e=>e.preventDefault());
  canvas.addEventListener('wheel',e=>{
    if(!e.ctrlKey&&actions.zoom(-e.deltaY*.00145))e.preventDefault();
  },{passive:false});
  function poll(dt){
    const key=(...k)=>pressed(pressedKeys,...k);
    const turn=key('ArrowRight')-key('ArrowLeft');
    input.x=clamp(key('KeyD')-key('KeyA')+(stick?.dx||0)+(bikes.active?turn:0),-1,1);
    const brake=key('KeyS','ArrowDown');
    // Brake immediately even when the player hasn't released the pedal.
    input.z=bikes.active&&brake?1:clamp(brake-key('KeyW','ArrowUp')+(stick?.dy||0),-1,1);
    input.vertical=bikes.active?0:clamp(key('Space')-key('KeyQ','KeyC','ControlLeft','ControlRight')+(vertical?.sign||0),-1,1);
    input.slow=!!key('KeyZ');
    input.run=!!(key('ShiftLeft','ShiftRight')||stick?.run);
    if(turn&&!bikes.active)actions.look(turn*dt*1.92,0);
    if(actions.focus&&(input.x||input.z||input.vertical))actions.back();
    if(ui.busy||actions.focus)input.x=input.z=input.vertical=0;
    return input;
  }
  return {poll,reset,release,lock,use,pressedKeys,unlockedSound};
}
