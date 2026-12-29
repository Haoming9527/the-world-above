import {boxFootprint} from '../quay/footprint.js';
import {group} from '../base/form.js';
import {toXYZ} from '../base/space.js';
import {works} from '../quay/works.js';
import {join} from '../quay/finish.js';
import {dockAccess,title} from './plan.js';
import {retainingWall,parapet,seaMarks} from './embankment.js';
import {pontoons} from './dock.js';
import {walkways} from './ramp.js';
import {mooringFinishes} from './coatings.js';
import {shelter} from './shelter.js';
import {safetyGate} from './doors.js';
import {wayfinding} from './signals.js';

export function harbour(app){
  const {m,light}=app.quay;
  const K=works(app,{name:title});
  const words=group(app.scene,'Rescue stations');
  dockAccess(app.ward.access,app.barriers);
  const {outer,wet}=mooringFinishes(m);
  retainingWall(K,outer);
  parapet(K,outer);
  seaMarks(app,K,words);
  pontoons(K,wet);
  const plates=boxFootprint(app.camera,'Gangway');
  walkways(K,wet,app.ward.access,plates.note);
  const visitors=shelter(app,K,outer);
  const gate=safetyGate(app,K);
  const display=wayfinding(app,K,words);
  K.commit();
  const coverage=plates.build(K);
  join(words);
  light.decorate(words);
  visitors.forEach(({frame,pose,seated},i)=>app.crowd.settle(610+i,frame,pose,seated));
  const origin=toXYZ(4.6,0,-136);
  function update(camera){
    const d=camera.position.distanceToSquared(origin);
    K.group.visible=d<1650**2;
    words.visible=d<212**2;
    if(K.group.visible){K.update(camera);coverage()}
    gate.update(camera);
    if(words.visible)display();
  }
  return {group:K.group,gate,update,setQuality:K.setQuality};
}
