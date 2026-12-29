import * as T from 'three';
import {Skin,lid,vane,coat} from './skin.js';
import {buildBird} from './bird.js';
import {buildFlight} from './flight.js';
import {buildLegs} from './legs.js';

import {railContact} from './contact.js';

export function buildVisitorRig(assets,light,trace=false,cache=null,prepared=null){
  const skin=new Skin(cache);
  const bones=buildBird(skin);
  const {trunk,collar,neck,head,jaw}=bones;
  const {wings,tail}=buildFlight(skin,trunk);
  const legs=buildLegs(skin);
  const mesh=skin.build(assets,light,prepared);
  const body=new T.Group(),travel=new T.Group();
  body.name='Seed-garden sparrow';
  body.userData.dynamic=true;
  body.add(travel);travel.add(mesh);
  const root=skin.base;
  const membrane=mesh.material[lid];
  const local=mesh.material[coat].userData.local;
  let ao;
  function pose(p){
    const {pitch=.487,bank=0,sway=0,hipX=0,hipY=37.6,hipZ=0,tilt=0,look=0,
      roll=0,blink=0,voice=0,spread=0,phase=0,beat=0,fan=0,flick=0,
      rudder=0,tuck=0,reach=0,lift=0}=p;
    trunk.position.set(hipX,hipY,hipZ);
    trunk.rotation.set(pitch,sway,bank,'YXZ');
    // Keep the head stable as the body pitches. The neck feathers take up
    // the change in contour. The mandible is an independent rigid pivot.
    head.rotation.set(tilt-pitch,look,roll-.64*bank,'XYZ');
    neck.quaternion.slerpQuaternions(collar.quaternion,head.quaternion,.5);
    jaw.rotation.x=-.212*voice;
    local.birdAnchor.value.setFromMatrixPosition(body.matrixWorld);
    local.birdSolar.value=light?.solar??1;
    local.birdPerched.value=Math.max(0,1-11*Math.abs(travel.position.z));
    mesh.material[vane].userData.extension.value=spread;
    membrane.visible=blink>.01;
    membrane.userData.sweep.value=blink;
    for(let i=0;i<wings.length;i++){
      const side=i===0?-1:1;
      wings[i].set(spread,phase+side*beat*.019,beat*(1-.083*bank*side));
    }
    tail.set(fan,flick,rudder);
    for(const leg of legs)leg.solve(trunk,tuck,reach,lift);
    root.updateMatrixWorld(true);
    ao?.update(travel);
  }
  pose({});
  ao=railContact(legs,mesh.geometry,skin.parts,light);
  body.add(ao.plane);
  ao.update(travel);
  return {body,travel,mesh,pose,...(trace?{parts:skin.parts,bones,legs,wings,tail,root,ao}:{})};
}
