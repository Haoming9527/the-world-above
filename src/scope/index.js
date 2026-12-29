import * as T from 'three';
import {group} from '../base/form.js';
import {finishes} from './machine.js';
import {crown} from './optics.js';
import {barrel} from './barrel.js';
import {support} from './stand.js';

export async function createScope(assets,shared,day){
  const room=group(null,'Egret 84 · River Optical Works');
  const m=finishes(assets,shared);m.lens=crown(day);
  const altitude=.29,eye=1.385,rear=.316,forward=.308;
  const pivot=eye+rear*Math.sin(altitude);
  const body=group(room,'Refractor',[0,pivot,0]);
  body.rotation.x=altitude-Math.PI/2;
  barrel(body,m);
  const sockets=support(room,m,pivot);
  // Access points stay local, even after the lighting batcher consumes
  // the static meshes. The zoom camera belongs just beyond the front rim.
  const at=t=>new T.Vector3(0,pivot+t*Math.sin(altitude),-t*Math.cos(altitude));
  return {room,ocular:at(-rear),objective:at(forward),sockets};
}
