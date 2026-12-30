// A killed WebContent process cannot run a catch block. Leave a short-lived
// marker in this navigation entry. A normal reload or page exit clears it.
// If Safari restores the entry after a crash, show the last completed
// stage and wait for a gesture before allocating a second WebGL context.
const key='asterOpening';
function write(data){
  try{
    const state={...history.state};
    if(data)state[key]=data;
    else delete state[key];
    history.replaceState(state,'');
  }catch{} // Private browsing and embedded contexts may disallow writes.
}
export function guardedStart(curtain,begin){
  const previous=history.state?.[key];
  const original=Array.from(curtain.children);
  const clear=()=>write(null);
  let last='';
  function advance(label){
    if(!label||label===last)return;
    last=label;
    write({at:Date.now(),label});
  }
  function launch(){
    curtain.replaceChildren(...original);
    window.addEventListener('pagehide',clear,{once:true});
    advance('Before first light');
    begin(advance,clear);
  }
  if(!previous||!Number.isFinite(previous.at)||Date.now()-previous.at>180000||
     typeof previous.label!=='string'){launch();return}
  clear();
  const panel=document.createElement('div');
  panel.className='problem';
  const title=document.createElement('h2'),note=document.createElement('p'),button=document.createElement('button');
  title.textContent='Loading was interrupted';
  note.textContent='Last step · '+previous.label.slice(0,48)+'. Close unused tabs before trying again.';
  button.type='button';button.textContent='Try again';button.onclick=launch;
  panel.append(title,note,button);
  curtain.replaceChildren(panel);
}
