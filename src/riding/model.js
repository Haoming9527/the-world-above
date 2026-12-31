import {Group,Matrix4} from 'three';
import {smooth} from '../base/space.js';
import {WHEELBASE} from '../cycles/wheels.js';
import {createRide} from '../civic/ride.js';
import {joints} from '../civic/articulation.js';
import {createCharacter} from './character.js';
import {fittings} from './fittings.js';
import {supportPatches} from './contact.js';
import {instrument} from './computer.js';
import {roadFinish} from './patina.js';

// Same fleet geometry, paint and lighting as the stationary racks. The
// contact midpoint is the road reference for motion, rider and camera.
export async function createBikeModel(app,index=0,load=false){
  const {depot,ward,quay}=app;
  const vehicle=await createRide(ward.garden.cycles,{index,depot,compact:depot.compact});
  const root=new Group(),frame=new Group(),ground=new Matrix4();
  root.name='Aster • '+(index%2?'courier':'market')+' cycle';
  root.userData.skipBake=true;
  frame.matrixAutoUpdate=false;
  vehicle.body.position.z=-WHEELBASE/2;
  root.add(frame);frame.add(vehicle.body);
  const adjust=fittings(vehicle,app,index,load);

  const character=createCharacter(app,frame,index,vehicle,ground);
  const fork=vehicle.skeleton.bones[joints.fork].matrixWorld;
  const lod=vehicle.body.children[0];
  const bicycle=lod.levels[0].object.children[0];
  const caster=bicycle.geometry;
  const contact=supportPatches(root,frame,ground,bicycle);
  const hasProbe=!!quay.light.u?.uMews;
  bicycle.material.userData.cycleBasket=index%2===0;
  const display=instrument(bicycle.material,hasProbe);
  const finish=roadFinish(bicycle.material,hasProbe);
  bicycle.material.userData.cycleDetail=true;
  quay.light.decorate(root);
  let tier;
  function update(state,dt=0){
    if(tier!==app.settings.tier){
      tier=app.settings.tier;
      // Preserve the moving spokes and links in the chase view.
      lod.levels[1].distance=[2.4,3.8,5.6,7.3][tier];
      lod.levels[2].distance=[8,11,16,21][tier];
    }
    state.lamps=state.riding?smooth(.024,.66,app.rig.uniforms.uNight.value):0;
    display(state,app.rig.uniforms.uNight.value);
    // First resolve the steered fork and both tyre patches, then seat
    // the rider and let ankle pitch drive the two independent pedals.
    vehicle.drive({steer:state.steer});
    contact.align(state,fork,dt);
    character.update(state,dt);
    finish(state,character.signal);
    if(!state.riding)state.saddleDrop=state.rightPitch=state.leftPitch=0;
    vehicle.drive(state);
    const inspect=tier>0&&(state.riding||app.camera?.position.distanceToSquared(root.position)<64);
    contact.parked.value=1-adjust.update(state,dt,character.signal,inspect);
  }
  function dispose(){
    character.update({riding:false},0);
    root.removeFromParent();
    contact.dispose();
    adjust.dispose();
    vehicle.dispose();
  }
  return {root,update,dispose,shadowLayer:bicycle.parent,caster};
}
