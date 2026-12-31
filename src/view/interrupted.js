// A killed tab cannot run an error handler. Keep a short-lived checkpoint
// on this history entry only. An ordinary page exit clears the marker.
const key='asterOpening';
function write(data){
  try{
    const state={...history.state};
    if(data)state[key]=data;
    else delete state[key];
    history.replaceState(state,'');
  }catch{} // Some embedded browsers disallow history writes.
}

export function lastStep(previous,now=Date.now()){
  const age=now-previous?.at;
  return Number.isFinite(previous?.at)&&age>=0&&age<=180000&&typeof previous.label==='string'
    ?{label:previous.label.slice(0,48),lite:previous.lite===true}:null;
}

export function interrupted(){
  const previous=history.state?.[key];
  if(previous)write(null);
  return lastStep(previous);
}

export function trackOpening(lite){
  let last='',done=false;
  function advance(label){
    if(!label||label===last||done)return;
    last=label;
    write({at:Date.now(),label,lite});
  }
  function clear(){
    if(done)return;
    done=true;
    window.removeEventListener('pagehide',clear);
    write(null);
  }
  window.addEventListener('pagehide',clear);
  advance('Before first light');
  return {advance,clear};
}
