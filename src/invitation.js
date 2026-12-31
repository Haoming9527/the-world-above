import './invitation.css';

export function showFilm({mobile,emblem,title,watch}){
  const root=document.createElement('main');
  root.className='invitation';
  root.innerHTML=`
    <div class="film-cover" aria-hidden="true"></div>
    <div class="dateline">Aster VIII <span>·</span> 22 April 6341</div>
    <div class="programme">
      <div class="choices">
        <button id="watch">
          <svg aria-hidden="true" viewBox="0 0 20 20" width="17" height="17"><path d="M4 2.8Q4 1 5.6 2L18 9Q19.7 10 18 11L5.6 18Q4 19 4 17.2Z" fill="currentColor"/></svg>
          Watch trailer <span>1:22</span>
        </button>
        ${mobile?`<a id="enter-world" class="enter" href="/?ride=1">
            <svg aria-hidden="true" viewBox="0 0 32 22" width="24" height="20" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.65">
              <circle cx="6.5" cy="14.5" r="5.3"/><circle cx="25.5" cy="14.5" r="5.3"/>
              <path d="M6.5 14.5 12 6.3h10l-7.3 8.2H6.5m8.2 0L10.8 3M8 3h6m11.5 11.5L21 2h3.5"/>
            </svg>Enter the world</a>
          <p>Large 3D world · Desktop recommended</p>
          <button id="copy">
            <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round">
              <path d="M10 13a4.7 4.7 0 0 0 7 .3l3-3a4.7 4.7 0 0 0-6.6-6.7l-1.8 1.8M14 11a4.7 4.7 0 0 0-7-.3l-3 3a4.7 4.7 0 0 0 6.6 6.7l1.8-1.8"/>
            </svg><span aria-live="polite">Copy game link</span>
          </button>
          <input hidden readonly aria-label="Game link">
        `:'<a class="enter" href="/">Play on desktop <span aria-hidden="true">↗</span></a>'}
      </div>
    </div>
    <a class="attribution" href="/credits.html">Terrain ©swisstopo · Credits</a>
    <dialog aria-label="The World Above trailer" id="theatre">
      <button aria-label="Close trailer" class="leave">
        <svg width="24" height="24" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg>
      </button>
      <p role="status"></p>
      <button hidden id="start-film">Play with sound</button>
      <video hidden controls playsinline preload="none" aria-label="The World Above, a journey from an apartment to the far side of a space habitat, with instrumental music"></video>
    </dialog>`;
  const el=s=>root.querySelector(s);
  el('.dateline').prepend(emblem);
  el('.programme').prepend(title);
  document.body.replaceChildren(root);
  if(mobile){
    const link=new URL('/',location.origin).href,copy=el('#copy'),field=el('input');
    let reset;
    copy.onclick=async()=>{
      try{
        await navigator.clipboard.writeText(link);
        el('#copy span').textContent='Link copied';
        clearTimeout(reset);
        reset=setTimeout(()=>el('#copy span').textContent='Copy game link',3200);
      }catch{
        field.value=link;field.hidden=false;copy.hidden=true;
        field.focus();field.select();field.setSelectionRange(0,link.length);
      }
    };
    field.onclick=()=>field.select();
  }
  const box=el('dialog'),video=el('video'),message=el('[role=status]');
  const start=el('#start-film');
  const movie='/film/the-world-above.mp4';
  let url,job;
  const failed=()=>{
    if(!box.open)return;
    start.hidden=true;message.hidden=false;video.hidden=true;
    message.textContent='The trailer couldn’t play. Close it and try again.';
  };
  async function play(){
    start.hidden=true;message.hidden=true;video.hidden=false;
    try{await video.play()}
    catch(error){
      if(!box.open||error.name==='AbortError')return;
      if(error.name!=='NotAllowedError'){failed();return}
      // Safari may require another gesture after the file finishes loading.
      video.hidden=true;start.hidden=false;start.focus();
    }
  }
  start.onclick=play;
  video.onerror=()=>{
    if(!box.open||!video.hasAttribute('src'))return;
    if(!url){failed();return}
    // Some media backends accept the MP4 metadata but lose their place
    // decoding a blob. Retry once using native HTTP playback.
    const last=video.currentTime;
    URL.revokeObjectURL(url);url=null;
    video.src=movie;
    if(last>0)video.currentTime=last;
    play();
  };
  video.onplaying=()=>{message.hidden=true;video.hidden=false};
  el('.leave').onclick=()=>box.close();
  box.onclose=()=>{
    job?.abort();job=null;
    video.pause();video.removeAttribute('src');video.load();
    if(url)URL.revokeObjectURL(url);
    url=null;
  };
  el('#watch').onclick=()=>{
    box.showModal();
    start.hidden=true;message.hidden=false;video.hidden=true;
    message.textContent='Loading trailer…';
    // The static host can return a complete response even for Range: 0-1.
    // Give WebKit a local, seekable MP4. Nothing is fetched before a tap.
    const request=job=new XMLHttpRequest();
    request.open('GET',movie);
    request.responseType='blob';
    request.timeout=120000;
    request.onprogress=e=>{
      if(e.lengthComputable&&e.total>0)
        message.textContent='Loading trailer · '+Math.floor(100*e.loaded/e.total)+'%';
    };
    request.onerror=request.ontimeout=failed;
    request.onload=()=>{
      if(request!==job||!box.open)return;
      if(request.status!==200||!request.response?.size){failed();return}
      job=null;
      const file=request.response;
      url=URL.createObjectURL(file.type==='video/mp4'?file:file.slice(0,file.size,'video/mp4'));
      video.src=url;
      play();
    };
    request.send();
  };
  if(watch)el('#watch').click();
}
