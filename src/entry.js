import './style.css';
import {handheld} from './base/device.js';
import {recovery} from './view/recovery.js';

// Retire old bookmarks without a redirect, keeping unrelated controls.
const address=new URL(location.href);
if(address.searchParams.has('safe')){
  address.searchParams.delete('safe');
  try{history.replaceState(history.state,'',address.href)}catch{}
}

// Do not allocate a 3D context on a phone until the visitor chooses to play.
// Consume the opt-in on this visit. A memory-pressure reload returns to the
// small invitation rather than trying the same large allocation in a loop.
const mobile=handheld();
const play=address.searchParams.get('ride')==='1';
const preview=mobile&&!play||address.searchParams.has('trailer');
if(mobile&&play){
  address.searchParams.delete('ride');
  try{history.replaceState(history.state,'',address.href)}catch{}
}
if(preview){
  const emblem=document.querySelector('.orrery');
  const title=document.querySelector('h1');
  import('./invitation.js').then(({showFilm})=>{
    document.body.replaceChildren();
    showFilm({mobile,emblem,title});
  }).catch(()=>{
    const p=document.createElement('p');
    p.textContent='The World Above is a desktop game. Open this link on a computer to play.';
    document.body.replaceChildren(p);
  });
}else{
  import('./main.js').catch(error=>{
    recovery(document.querySelector('#world'),document.querySelector('#curtain')).problem(error);
  });
}
