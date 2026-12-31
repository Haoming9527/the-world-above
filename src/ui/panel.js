import {icon} from './icons.js';
import {TIMES} from '../base/day.js';
import {clamp,mod} from '../base/space.js';
import {places} from '../visitor/places.js';
const names=['Sunrise','Day','Sunset','Night'];
const suns=['dawn','day','dusk','night'];
const key=k=>'<kbd>'+k+'</kbd>';
const keyList=rows=>rows.map(([label,ks])=>`<div class="twin">${label}<span>${key(ks)}</span></div>`).join('');
const action=(id,label,glyph,inner='')=>`<button data-click="${id}" aria-label="${label}" title="${label}">${icon(glyph)}${inner}</button>`;
const text=(id,label,letter)=>`<button data-click="${id}"><span>${label}</span>${letter?key(letter):''}</button>`;
const pad=v=>String(v).padStart(2,'0');
export const clockText=h=>pad(Math.floor(h))+':'+pad(Math.floor(mod(h*60+.0001,60)));
const period=h=>h<5.42||h>=18.65?3:h<8.1?0:h<16.13?1:2;
const choices=(list,what)=>list.map((label,i)=>`<button data-${what}="${i}" aria-pressed="false">${label}</button>`).join('');
const toggle=(label,id)=>`<button class="toggle" data-click="${id}" role="switch" aria-checked="false"><span>${label}</span><span class="switch" aria-hidden="true"></span></button>`;

function destinations(){
  return [...new Set(places.map(p=>p.group))].map(group=>`
    <div class="stops" role="group" aria-label="${group}">
      <h3>${group}</h3>
      ${places.filter(p=>p.group===group).map(p=>`<button data-place="${p.id}">${p.label}</button>`).join('')}
    </div>`).join('');
}

function markup(){
  return `
    <div class="instrument" role="group" aria-label="Exploration controls">
      ${action('time','Time of day','dawn','<span id="clock"></span>')}
      ${action('sound','Sound','mute')}
      ${action('summon','Summon bicycle (B)','bike')}
      ${action('full','Fullscreen','full')}
      ${action('options','Settings and controls (M)','instrument')}
    </div>
    <div id="point" hidden></div>
    <div id="toast" role="status" aria-live="polite"></div>
    <div class="touch-stick" id="pad"><span></span></div>
    <div id="field-help">
      <div class="hints desktop">
        <span><span class="keys">${['W','A','S','D'].map(key).join('')}</span>Walk</span>
        <span>${icon('mouse')}Drag to look</span>
        <span>${key('E')}Interact</span>
      </div>
      <div class="hints handheld">
        <span>${icon('walk')}Left thumb to walk</span>
        <span>${icon('hand')}Drag to look</span>
      </div>
    </div>
    <div class="action-space">
      <button id="approach" hidden><kbd>E</kbd><span></span></button>
      <div id="enlarge" hidden>
        ${action('out','Zoom out','minus')}${action('in','Zoom in','plus')}
      </div>
    </div>
    <div id="journey" role="group" aria-label="Journey" hidden>
      <span class="destination"><strong></strong><span></span></span>
      <button id="tempo" data-click="tempo" title="Change travel speed"><kbd>X</kbd><span></span></button>
      <button id="alight" data-click="alight"><kbd>E</kbd><span></span></button>
    </div>
    <div id="bicycle" role="group" aria-label="Cycling" hidden>
      <div class="ride-buttons">
        ${action('camera','Switch riding view','camera')}
        ${action('bell','Ring bell','bell')}
        ${action('hop','Bunny hop','hop')}
      </div>
      <div class="ride-meter">
        <span><strong id="bike-speed">0</strong> km/h</span>
        <button data-click="dismount" aria-label="Dismount">${key('E')}${icon('walk')}<span>Dismount</span></button>
      </div>
    </div>
    <div id="flypad" hidden>
      <button data-vertical="1" aria-label="Ascend">${icon('plus')}</button>
      <button data-vertical="-1" aria-label="Descend">${icon('minus')}</button>
    </div>
    <button id="land" data-click="fly" hidden>${icon('walk')}Land</button>
    <div class="corner-signal" id="lockhint" hidden>${key('Esc')} Release mouse</div>
    <div class="small-title" id="where" role="status"></div>
    <dialog id="options" aria-label="Exploration settings">
      <div class="sheet">
        <header><div><div class="caption" id="district">Tamarind Quay</div><h2>The World <em>Above</em></h2></div>
          ${action('close','Close settings','close')}</header>
        <section class="travel">
          <details id="teleport">
            <summary>${icon('pin')}Teleport<span>${places.length} places</span></summary>
            ${destinations()}
          </details>
        </section>
        <section class="sun">
          <div class="twin"><label for="hours">Local time</label><output for="hours" id="hoursText"></output></div>
          <input type="range" min="0" max="1439" step="1" id="hours" value="378">
          <div class="switchbank day-bank" aria-label="Sunlight">
            ${choices(names.map((s,i)=>icon(suns[i])+s),'hour')}
          </div>
          <div class="twin speed"><span>Clock speed</span><div class="speedbank switchbank">${choices(['Still','1×','12×','120×'],'rate')}</div></div>
        </section>
        <section>
          <div class="twin"><h3>Graphics</h3><output id="pixels"></output></div>
          <div class="switchbank quality-bank">${choices(['Lite','Balanced','High','Ultra'],'tier')}</div>
          ${toggle('Adaptive resolution','auto')}
          ${toggle('Reduced motion','motion')}
          ${toggle('Spatial sound','sound')}
        </section>
        <section class="quick-actions">
          ${text('fly','Free flight','F')}${text('home','Return to 17D','R')}
        </section>
        <section class="details">
          <details>
            <summary>Controls</summary>
            <div class="keylist">
              ${keyList([['Walk','W A S D'],['Run or fly faster','Shift'],['Look around','Drag'],['Capture mouse','Click'],['Release mouse','Esc'],['Interact or finish','E'],['Zoom in close view','Scroll'],['Free flight or land','F'],['Ascend','Space'],['Descend','Q'],['Precision flight','Z'],['Travel speed','X'],['Request stop','E'],['Next light','T'],['Return home on foot or in flight','R'],['Show or hide controls','G'],['Fullscreen','V'],['Options','M']])}
            </div>
            <h3 class="cycling-title">By bicycle</h3>
            <div class="keylist">
              ${keyList([['Summon a bicycle','B'],['Ride or dismount','E'],['Pedal','W'],['Sprint','Shift'],['Brake','S'],['Steer','A D'],['Bunny hop','Space'],['Switch view','C'],['Ring bell while riding','R']])}
            </div>
            <p>On touchscreens, steer with your left thumb. Pull farther to run or sprint. Drag elsewhere to look. Tap an object to use it, then pinch to zoom during a close look.</p>
            <p>Walk up to a parked bicycle or tap the bicycle icon outside. Push forward to pedal and pull back to brake. Tap the walking figure to dismount.</p>
            <p>The balcony faces the sunrise. To reach the quay, turn around and take the lift through the front door.</p>
          </details>
          <details>
            <summary>About Aster VIII</summary>
            <p>A day on the inside of a rotating garden. The date is 22 April 6341. Your borrowed apartment belongs to Lian, who keeps the old pears alive.</p>
            <p>The ring takes just over a hundred seconds to turn. Its mirrors take a day to cross the sky. The river is part of the district’s original waterworks.</p>
            <p class="credit">Terrain adapted from SWISSIMAGE, swissALTI3D and swissTLM3D ©swisstopo. Sound recordings by Joseph Sardin, BigSoundBank. <a href="/credits.html" target="_blank" rel="noopener">Sources and licenses</a></p>
          </details>
        </section>
        <button class="continue" data-click="close">Continue exploring</button>
      </div>
    </dialog>`;
}

export function interfaceFor(app) {
  const {user,actions,time,sound,world,settings,display,canvas,bikes}=app;
  const root=document.getElementById('hud');
  root.innerHTML=markup();
  const one=s=>root.querySelector(s),all=s=>[...root.querySelectorAll(s)];
  const byId=key=>one('#'+key);
  const modal=byId('options'),toast=byId('toast'),help=byId('field-help'),target=byId('approach');
  const point=byId('point'),clock=byId('clock'),zoom=byId('enlarge'),place=byId('where'),padLayer=byId('pad');
  const timeslide=byId('hours'),hours=byId('hoursText'),resolution=byId('pixels'),lockText=byId('lockhint');
  const bicycle=byId('bicycle'),meter=byId('bike-speed'),summon=one('[data-click="summon"]');
  const homeKey=one('[data-click="home"] kbd');
  const hand=matchMedia('(pointer:coarse)').matches;
  const touch=enabled=>root.classList.toggle('touch',!!enabled);
  touch(hand);root.classList.toggle('no-motion',!!settings.reduce);
  root.hidden=settings.freeze;
  let lastSector=-1,lastClock='',hadHelp=false,lockedAt=0,noticeTimer,placeTimer,helpTimer,pointerTimer,lastFocus,lastHint,lastPlace,played=0;
  let locked=false,shown=true,tip=null;
  const ready=()=>!settings.freeze&&!modal.open;
  const announce=(s,d=3200,context=null)=>{
    if(!s)return;
    tip=context;
    clearTimeout(noticeTimer);toast.textContent=s;toast.classList.add('show');
    noticeTimer=setTimeout(()=>{toast.classList.remove('show');tip=null},d);
  };
  const credit=(s)=>{
    clearTimeout(placeTimer);place.textContent=s;place.classList.add('show');
    placeTimer=setTimeout(()=>place.classList.remove('show'),3100);
  };
  function open(timing=false){
    if(!document.hasFocus&&settings.freeze)return;
    if(timing)byId('teleport').open=false;
    app.input?.release();modal.showModal();root.classList.remove('quiet');
    if(timing)timeslide.focus({preventScroll:true});
    modal.scrollTop=0;sync();
    interact('menu');
  }
  function close(){
    if(modal.open)modal.close();
    app.input?.reset();
    if(!shown)root.classList.add('quiet');
    canvas.focus({preventScroll:true});
  }
  function flight(){
    if(world.canFly&&!world.canFly())return;
    actions.reset();
    const on=!user.flight;
    const changed=world.flight?world.flight(on):user.fly(on,world);
    if(modal.open)close();
    if(changed===false){
      announce('Fly over a deck or dry ground to land');
      sync();return;
    }
    const text=on?root.classList.contains('touch')?'Use + and − to change altitude':'Space to climb   ·   Q to descend   ·   F to land':'On foot';
    announce(text);
    sync();interact('fly');
  }
  function arrive(destination){
    if(destination)app.trip.teleport(destination.pose);
    else world.home();
    clearTimeout(noticeTimer);toast.classList.remove('show');
    lastPlace=null;
    if(modal.open)close();
    credit(destination?.label||'Apartment 17D');
    sync();
  }
  function home(){arrive()}
  function unclutter(){
    root.classList.toggle('quiet',shown);shown=!shown;
    if(!shown)announce('G to restore controls',1500);
  }
  function nextLight(){
    const n=(period(time.hour)+1)%4;
    time.choose(TIMES[n],settings.reduce?0:1);announce(names[n]);
  }
  function soundButton(){
    const first=sound.status().state==='locked';
    const on=first&&!modal.open?true:!settings.sound;
    settings.sound=on;sound.setEnabled(on);if(on)sound.unlock().catch(()=>{});
    display.remember();sync();
  }
  const standard=document.documentElement;
  const fullscreenEnabled=document.fullscreenEnabled||document.webkitFullscreenEnabled;
  function fullStatus(){
    const full=document.fullscreenElement||document.webkitFullscreenElement;
    const btn=one('.instrument [data-click="full"]');
    btn.hidden=!fullscreenEnabled;
    btn.innerHTML=icon(full?'shrink':'full');
    btn.setAttribute('aria-label',full?'Exit fullscreen':'Enter fullscreen');
    btn.title=full?'Exit fullscreen':'Fullscreen';
  }
  async function fullscreen(){
    try{
      if(document.fullscreenElement)await document.exitFullscreen();
      else if(document.webkitFullscreenElement)document.webkitExitFullscreen();
      else if(standard.requestFullscreen)await standard.requestFullscreen({navigationUI:'hide'});
      else if(standard.webkitRequestFullscreen)standard.webkitRequestFullscreen();
      else announce('Fullscreen is unavailable in this browser');
      fullStatus();
    }catch{announce('Fullscreen is unavailable in this window')}
  }
  function pressed(attr,index){
    for(const el of all('[data-'+attr+']'))el.setAttribute('aria-pressed',String(+el.dataset[attr]===index));
  }
  function checked(id,state){one('.toggle[data-click="'+id+'"]').setAttribute('aria-checked',String(!!state))}
  function sync(){
    pressed('tier',settings.tier);pressed('rate',[0,1,12,120].indexOf(time.rate));
    pressed('hour',period(time.hour));
    checked('auto',settings.adaptive);checked('motion',settings.reduce);checked('sound',settings.sound);
    root.classList.toggle('no-motion',!!settings.reduce);
    const btn=one('.instrument [data-click="sound"]');
    const on=sound.status().state!=='locked'&&settings.sound;
    btn.innerHTML=icon(on?'sound':'mute');
    btn.title=on?'Mute':'Enable sound';btn.setAttribute('aria-label',btn.title);
    one('.quick-actions [data-click="fly"] span').textContent=user.flight?'Land here':'Free flight';
    byId('land').hidden=!user.flight;
    byId('flypad').hidden=!user.flight;
    byId('district').textContent=app.listen?.area?.title||'Tamarind Quay';
    fullStatus();
  }
  function observe(mode,content,id){
    if(mode==='iris'){
      document.getElementById('iris').style.opacity=String(content);
      return;
    }
    if(bikes.active){content='';id=undefined}
    else if(!content&&bikes.near&&!app.trip.active&&!user.flight&&!actions.focus){
      content='Ride bicycle';id='ride-bicycle';
    }
    if(lastHint===content&&lastFocus===id)return;
    lastHint=content;lastFocus=id;
    target.hidden=!content;
    target.querySelector('span').textContent=content||'';
    const inspect=id==='leave';
    point.hidden=!content||inspect||id==='ride-bicycle';zoom.hidden=!inspect;
    root.classList.toggle('attending',!!content);
    document.body.classList.toggle('optic',!!actions.focus?.ocular);
    if(!actions.focus?.ocular)document.getElementById('iris').style.opacity='0';
  }
  function interact(action){
    if(action!=='look'&&!hadHelp){
      hadHelp=true;
      clearTimeout(helpTimer);help.classList.remove('show');
    }
    if(settings.sound&&played===0&&sound.status().state!=='locked'){sync();played=1}
    if(action==='walk'&&!root.classList.contains('touch'))root.classList.add('moving');
  }
  function wakePointer(){
    if(locked)return;
    root.classList.remove('moving');clearTimeout(pointerTimer);
    pointerTimer=setTimeout(()=>root.classList.add('moving'),3400);
  }
  function capture(on){
    locked=on;lockedAt=performance.now();
    root.classList.toggle('captured',on);lockText.hidden=!on;
  }
  function stick(rec,r){
    padLayer.classList.toggle('show',!!rec);
    if(!rec)return;
    padLayer.classList.toggle('go',rec.run);
    Object.assign(padLayer.style,{left:rec.ox+'px',top:rec.oy+'px',width:2*r+'px',height:2*r+'px'});
    padLayer.firstElementChild.style.transform='translate('+rec.dx*r+'px,'+rec.dy*r+'px)';
  }
  const commands={
    options:()=>open(false),time:()=>open(true),close,full:fullscreen,sound:soundButton,home,fly:flight,
    summon:()=>{bikes.summon();interact('use')},
    dismount:()=>{if(bikes.active)bikes.use()},
    camera:()=>bikes.toggleCamera(),bell:()=>bikes.ring(),hop:()=>bikes.hop(),
    tempo:()=>app.trip.faster(),alight:()=>app.trip.act(),
    in:()=>actions.zoom(.29),out:()=>actions.zoom(-.29),
    auto:()=>display.toggleAdaptive(!settings.adaptive),motion:()=>{settings.reduce=!settings.reduce;display.remember()}
  };
  function activate(button){
    const s=button.dataset;
    if(s.click!=='sound'&&settings.sound)app.input?.unlockedSound();
    if(s.click)commands[s.click]?.();
    if(s.place)arrive(places.find(p=>p.id===s.place));
    if(s.tier)display.setTier(+s.tier);
    if(s.hour)time.choose(TIMES[+s.hour],settings.reduce?0:.73);
    if(s.rate)time.rate=[0,1,12,120][+s.rate];
    if(button===target&&!bikes.active)app.input.use();
    if(!modal.open)canvas.focus({preventScroll:true});
    sync();
  }
  // A tap just after a look drag or while the other thumb is steering
  // need not produce a compatibility click. Keep the moving-world
  // controls on the same pointer stream as the camera and joystick.
  const held=new Map();
  let handledTap;
  root.addEventListener('pointerdown',e=>{
    handledTap=null;
    const button=e.target.closest('button');
    if(e.pointerType!=='touch'||!button||modal.open||button.dataset.vertical)return;
    held.set(e.pointerId,{button,x:e.clientX,y:e.clientY});
  });
  root.addEventListener('pointercancel',e=>held.delete(e.pointerId));
  root.addEventListener('pointerup',e=>{
    const touch=held.get(e.pointerId);
    if(!touch)return;
    held.delete(e.pointerId);
    const {button,x,y}=touch;
    handledTap={button,x:e.clientX,y:e.clientY,time:performance.now()};
    if(Math.hypot(x-e.clientX,y-e.clientY)>17||button.disabled||modal.open)return;
    if(button.contains(document.elementFromPoint(e.clientX,e.clientY)))activate(button);
  });
  root.addEventListener('click',e=>{
    const button=e.target.closest('button');
    // A new control may now occupy the tap position, e.g. the close
    // button when opening settings or the ride prompt after dismount.
    const tap=handledTap;
    // WebKit may label its compatibility click as a plain mouse click.
    // A real mouse pointerdown already cleared the tap above.
    if(tap&&performance.now()-tap.time<700&&e.detail>0
      &&(button===tap.button||Math.hypot(e.clientX-tap.x,e.clientY-tap.y)<12)){
      e.preventDefault();handledTap=null;return;
    }
    if(!button){if(e.target===modal&&e.clientX<modal.getBoundingClientRect().left)close();return}
    activate(button);
  });
  timeslide.addEventListener('input',()=>time.scrub(+timeslide.value/60));
  modal.addEventListener('cancel',e=>{e.preventDefault();close()});
  for(const k of ['fullscreenchange','webkitfullscreenchange'])document.addEventListener(k,fullStatus);
  root.addEventListener('pointermove',e=>{if(e.pointerType==='mouse')wakePointer()});
  const journeyStatus=byId('journey'),travelTitle=one('.destination strong'),travelCaption=one('.destination span');
  const leave=byId('alight'),speed=byId('tempo');
  const speedText=speed.querySelector('span'),leaveText=leave.querySelector('span');
  let shownRideHint=false,shownSummonHint=false;
  function renderBike(){
    const ride=bikes.active;
    const available=!ride&&!app.trip.active&&!actions.focus&&bikes.canSummon;
    if(summon.hidden===available)summon.hidden=!available;
    if(bicycle.hidden===!!ride){
      bicycle.hidden=!ride;homeKey.hidden=!!ride;
    }
    if(ride){
      const kmh=String(Math.round(Math.abs(ride.speed)*3.6));
      if(meter.textContent!==kmh)meter.textContent=kmh;
    }
    if(tip==='summon'&&(!available||bikes.near)||tip==='ride'&&!ride){
      toast.classList.remove('show');tip=null;
    }
    if(!settings.hints||settings.freeze||modal.open||!shown)return;
    const mobile=root.classList.contains('touch');
    if(ride&&!shownRideHint){
      shownRideHint=shownSummonHint=true;
      announce(mobile?'Push to pedal  ·  Pull to brake':'C  View   ·   R  Bell   ·   Space  Hop',3800,'ride');
    }else if(available&&!shownSummonHint&&!bikes.near&&!lastHint&&!toast.classList.contains('show')){
      shownSummonHint=true;
      if(!mobile)announce('B  ·  Summon bicycle',2800,'summon');
    }
  }
  function renderTrip(){
    const status=app.trip.status();
    if(journeyStatus.hidden===status.active)journeyStatus.hidden=!status.active;
    if(!status.active)return;
    if(travelTitle.textContent!==status.title)travelTitle.textContent=status.title;
    if(travelCaption.textContent!==status.detail)travelCaption.textContent=status.detail;
    if(speedText.textContent!==status.speed)speedText.textContent=status.speed;
    if(leaveText.textContent!==status.prompt)leaveText.textContent=status.prompt;
    speed.hidden=!status.speed;leave.hidden=!status.prompt;
  }
  function frame(){
    renderTrip();
    renderBike();
    if(settings.freeze)return;
    const phase=period(time.hour),str=clockText(time.hour);
    if(lastClock!==str||modal.open){
      lastClock=str;clock.textContent=str;
      if(modal.open){
        hours.textContent=str;
        timeslide.value=String(Math.floor(time.hour*60+.0001));
        const extent=canvas.width+' × '+canvas.height;
        if(resolution.textContent!==extent)resolution.textContent=extent;
      }
    }
    if(phase!==lastSector){
      lastSector=phase;one('.instrument [data-click="time"] svg').outerHTML=icon(suns[phase]);
      pressed('hour',phase);
    }
    if(!played&&sound.status().state==='running'){played=1;sync()}
    if(locked&&performance.now()-lockedAt>3200)lockText.hidden=true;
    if(app.listen?.area){
      const zone=app.listen.area.zone;
      const title=app.listen.area.title;
      if(title!==lastPlace&&lastPlace&&zone==='street'&&!user.flight)credit(title);
      lastPlace=title;
    }
  }
  function start(){
    if(settings.freeze)return;
    root.classList.add('active');
    if(!settings.hints)return;
    helpTimer=setTimeout(()=>{
      if(hadHelp)return;
      help.classList.add('show');
      helpTimer=setTimeout(()=>help.classList.remove('show'),10000);
    },1100);
  }
  actions.observe(observe,announce);
  sync();frame();
  return {start,frame,home,flight,fullscreen,nextLight,unclutter,open,close,notice:announce,wakePointer,
    touch,stick,vertical:all('[data-vertical]'),interact,locked:capture,get busy(){return modal.open},get shown(){return shown}};
}
