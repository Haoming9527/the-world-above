import * as T from 'three';
import {streetLayout} from '../light/street-bake.js';
import {cabins} from './lift.js';
import {createGallery} from './gallery.js';
import {AXIS,FRONT,HALL} from './address.js';

export function topDeck(parent,m,plants,motor){
  const shaft=cabins(parent,m,motor,{keep:true});
  shaft.group.position.set(AXIS,0,FRONT);
  const gallery=createGallery(parent,m,plants,true);
  const roots=[gallery.root,shaft.stops[1].fixed,shaft.moving.cab];
  return {shaft,gallery,roots};
}
export function topLayout(roots,density){
  return streetLayout(roots,density,[0,HALL,0],(p,n)=>{
    if(p.y<-.006&&n.y<.1||p.y<-.018||p.y>3.012)return true;
    if(p.z<4.378&&n.z<0.)return true;
    if(p.y>2.964&&n.y>.01)return true;
    if(Math.abs(p.x)>5.414&&Math.sign(p.x)*n.x>0.)return true;
    return false;
  });
}

export function topMasks(){
  const add=(g,p,color)=>({g,local:new T.Matrix4().makeTranslation(...p),mat:{metalness:0,userData:{albedo:color}}});
  return [
    add(new T.BoxGeometry(1.268,2.391,.149),[AXIS,1.153,4.287],[.212,.119,.069]),
    add(new T.BoxGeometry(1.27,2.30,.134),[AXIS,1.153,FRONT+.061],[.146,.124,.094]),
    add(new T.CylinderGeometry(.186,.15,.369,24),[-4.45,.186,7.393],[.34,.251,.18]),
    add(new T.CylinderGeometry(.142,.107,.261,24),[-3.913,.131,7.58],[.32,.149,.064]),
    add(new T.BoxGeometry(60,.368,16),[0,3.236,.47],[.34,.332,.301]),
    add(new T.BoxGeometry(60,.368,16),[0,-.2,.436],[.34,.332,.301]),
    add(new T.BoxGeometry(52,14,.41),[0,10.118,7.776],[.32,.33,.311]),
    add(new T.BoxGeometry(52,40,.41),[0,-20.11,7.776],[.32,.33,.311]),
    add(new T.BoxGeometry(84,1.2,72),[0,-54.6,35],[.186,.193,.114])
  ];
}
