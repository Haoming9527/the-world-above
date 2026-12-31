import {handheld} from '../base/device.js';

// Rebuilding the scene recreates transient fields, packed geometry released
// after upload and the moving probes as a unit. Keep this retry local to the
// interrupted tab. A second fault must never trigger a reload loop.
const key='tamarindRecovery',grace=120000;

export function rescueEntry(state,when=Date.now()){
  const earlier=state?.[key];
  return Number.isFinite(earlier)&&when>=earlier&&when-earlier<grace;
}

export function recovery(canvas,curtain){
  const retry=rescueEntry(history.state);
  let lost=false,timer,done=false;
  const message=(heading,detail,text,action)=>{
    curtain.classList.remove('ready');
    const panel=document.createElement('div'),title=document.createElement('h2');
    const p=document.createElement('p'),button=document.createElement('button');
    panel.className='problem';
    title.textContent=heading;p.textContent=detail;button.textContent=text;
    button.type='button';button.onclick=action;
    panel.append(title,p,button);
    curtain.replaceChildren(panel);
    button.focus({preventScroll:true});
  };
  const reload=()=>location.reload();
  function mark(){
    try{
      // Preserve a voluntary game entry for this one retry. The entry
      // point consumes the flag again before allocating a WebGL context.
      const address=new URL(location.href);
      if(handheld())address.searchParams.set('ride','1');
      history.replaceState({...history.state,[key]:Date.now()},'',address.href);
      return true;
    }
    catch{return false}
  }
  function stopped(){
    if(done)return;
    done=true;
    clearTimeout(timer);
    message('The view was interrupted',
      'Your browser released the graphics memory. You can return to the apartment with lighter graphics.',
      'Return in Lite mode',()=>{mark();reload()});
  }
  function restored(){
    if(!lost||done)return;
    clearTimeout(timer);
    if(!mark()){stopped();return}
    done=true;reload();
  }
  function onLoss(event){
    event.preventDefault();
    if(lost||done)return;
    lost=true;
    const app=window.app;
    app?.renderer.setAnimationLoop(null);
    app?.sound.dispose();
    if(document.pointerLockElement)document.exitPointerLock?.();
    document.querySelector('dialog[open]')?.close();
    document.getElementById('hud').hidden=true;
    if(rescueEntry(history.state)){stopped();return}
    message('Recovering the view',
      'The graphics connection was interrupted. This tab will reopen at home in Lite mode.',
      'Reopen now',restored);
    timer=setTimeout(stopped,9000);
  }
  canvas.addEventListener('webglcontextlost',onLoss);
  canvas.addEventListener('webglcontextrestored',restored);
  function problem(error){
    if(lost||done)return;
    done=true;
    console.error(error);
    const gl=error?.message?.includes('WebGL 2');
    const stage=curtain.querySelector('#prelude')?.textContent||'startup';
    const detail=error?.message==='Canvas memory exhausted'?
      'The browser ran out of canvas memory. Close other tabs and try again.':
      'Loading stopped during “'+stage+'”. Check your connection and try again.';
    message('Unable to enter',gl?'This world needs WebGL 2. Try a browser with hardware acceleration enabled.':
      detail,'Reload in Lite mode',()=>{mark();reload()});
  }
  return {retry,problem,get lost(){return lost}};
}

