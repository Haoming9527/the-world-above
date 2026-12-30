import './style.css';
import {handheld} from './base/device.js';
import {recovery} from './view/recovery.js';

// Retire old bookmarks without a redirect, keeping unrelated controls.
const address=new URL(location.href);
if(address.searchParams.has('safe')){
  address.searchParams.delete('safe');
  try{history.replaceState(history.state,'',address.href)}catch{}
}

// Decide before importing Three so a phone only loads the invitation.
const mobile=handheld();
const preview=mobile||address.searchParams.has('trailer');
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
