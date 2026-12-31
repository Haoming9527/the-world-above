// Context restoration cannot reconstruct the streamed scene. Let the visitor
// choose a new session. Never re-open a heavy scene on a timer or GL event.
export function recovery(canvas,curtain,lite,clear){
  const session=new AbortController();
  const link=curtain.querySelector('#lite-link');
  if(lite){
    link.hidden=true;
    curtain.querySelector('#delayed p').textContent='Lite is still loading. You can keep waiting or watch the trailer without loading the city.';
  }
  const message=(heading,detail,offerLite)=>{
    if(session.signal.aborted)return;
    session.abort();
    clear?.();
    canvas.inert=true;
    const app=window.app;
    app?.renderer.setAnimationLoop(null);
    app?.sound.dispose();
    if(document.pointerLockElement)document.exitPointerLock?.();
    document.querySelector('dialog[open]')?.close();
    document.getElementById('hud').hidden=true;
    curtain.classList.remove('ready','stalled');
    const panel=document.createElement('div'),title=document.createElement('h2');
    const p=document.createElement('p'),button=document.createElement('button');
    const watch=document.createElement('a'),actions=document.createElement('div');
    panel.className='problem';
    actions.className='exit-options';
    const tag=document.createElement('span');
    tag.className='caption';tag.textContent='The World Above';
    title.textContent=heading;p.textContent=detail;
    button.type='button';
    const lighter=offerLite&&!lite;
    button.textContent=lighter?'Start in Lite':'Try again';
    button.onclick=()=>{
      const target=new URL('/',location.origin);
      target.searchParams.set('ride',lighter||lite?'lite':'1');
      if(new URLSearchParams(location.search).has('freeze'))target.searchParams.set('freeze','');
      location.replace(target);
    };
    watch.href='/?trailer=play';watch.textContent='Watch trailer';
    actions.append(button,watch);
    panel.append(tag,title,p,actions,curtain.querySelector('#system-note'));
    curtain.replaceChildren(panel);
    button.focus({preventScroll:true});
  };
  function interruption(stage){
    message('Loading was interrupted','The last step was “'+stage+'”. Close unused apps and tabs, then '+
      (lite?'try again or switch to a computer with more available memory.':'try Lite to use less graphics memory.'),true);
  }
  function noGraphics(){
    message('WebGL 2 is unavailable',
      'Turn on graphics acceleration in your browser settings and restart the browser. You can also try a different desktop browser.',false);
  }
  function onLoss(event){
    event.preventDefault();
    message('The view was interrupted',lite?
      'The browser lost its graphics connection in Lite mode. Close other apps and tabs, or try a computer with more available graphics memory.':
      'The browser lost its graphics connection. Close other apps and tabs, then try Lite. It uses less graphics memory and starts you back at the apartment.',true);
  }
  canvas.addEventListener('webglcontextlost',onLoss);
  // Three normally reinitializes a restored context. This session is over.
  canvas.addEventListener('webglcontextrestored',e=>{if(session.signal.aborted)e.stopImmediatePropagation()});
  function problem(error){
    if(session.signal.aborted)return;
    console.error(error);
    const stage=curtain.querySelector('#prelude')?.textContent||'startup';
    const detail=error?.message==='Canvas memory exhausted'?
      'The browser ran out of canvas memory. Close unused tabs and apps, or switch to a computer with more available memory.':
      'Loading stopped during “'+stage+'”. Check your connection and close unused tabs before trying again.';
    message('Unable to enter',detail,true);
  }
  return {lite,problem,noGraphics,interruption,signal:session.signal,get lost(){return session.signal.aborted}};
}
