import './style.css';
import {handheld} from './base/device.js';
import {recovery} from './view/recovery.js';

// Do this before even importing Three. All links, including previously
// distributed recovery URLs, go through the same desktop-only gate.
const mobile=handheld();
const preview=mobile||new URLSearchParams(location.search).has('trailer');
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
