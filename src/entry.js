import './style.css';
import {handheld} from './base/device.js';
import {worldContext} from './view/context.js';
import {interrupted,trackOpening} from './view/interrupted.js';
import {recovery} from './view/recovery.js';

const address=new URL(location.href),params=address.searchParams;
const mobile=handheld(),play=params.get('ride');
const trailer=params.has('trailer');
const requested=play==='1'||play==='lite';
const previous=interrupted();
const canvas=document.getElementById('world'),curtain=document.getElementById('curtain');

// Recovery applies to one visit only. Keep shared links and saved graphics
// preferences independent of an interrupted session.
if(params.has('safe')||params.has('ride')){
  params.delete('safe');
  params.delete('ride');
  try{history.replaceState(history.state,'',address.href)}catch{}
}

async function openWorld(){
  const lite=play==='lite'||previous?.lite===true;
  if(previous){
    recovery(canvas,curtain,lite).interruption(previous.label);
    return;
  }
  curtain.dataset.starting='true';
  curtain.querySelector('progress').dispatchEvent(new Event('loadstart'));
  const opening=trackOpening(lite);
  const startup=recovery(canvas,curtain,lite,opening.clear);
  if(lite)curtain.querySelector('#prelude').textContent='Starting in Lite';
  let gl;
  try{gl=worldContext(canvas)}
  catch{startup.noGraphics();return}
  try{
    const {enter}=await import('./main.js');
    if(startup.lost)return;
    await enter(startup,gl,opening.advance);
    setTimeout(opening.clear,3500);
  }catch(error){startup.problem(error)}
}

// Desktops go straight to the original loading sequence. Handhelds retain
// the existing trailer and the explicit tap before allocating WebGL.
if(trailer||(mobile&&!requested&&!previous)){
  const emblem=curtain.querySelector('.orrery'),title=curtain.querySelector('h1');
  import('./invitation.js').then(({showFilm})=>{
    showFilm({mobile,emblem,title,watch:params.get('trailer')==='play'});
  }).catch(error=>{
    console.error(error);
    const warning=curtain.querySelector('#boot-help');
    warning.hidden=false;
    warning.querySelector('h2').textContent='The start page couldn’t load';
    warning.querySelector('p').textContent='Check your connection. You can also watch the trailer without loading the city.';
    curtain.querySelector('.register').remove();
    curtain.classList.add('stalled');
  });
}else openWorld();
