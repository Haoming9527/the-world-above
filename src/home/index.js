import {windowPlants} from '../botany/places.js';
import {oilFinish} from './timber.js';
import * as T from 'three';
import {group,box,cyl,add,mobile} from '../base/form.js';
import {HOME,damp,smooth,clamp} from '../base/space.js';
import {homeBarriers} from '../controls/physics.js';
import {createBreakfast} from '../breakfast/index.js';
import {createKitchen} from '../kitchen/index.js';
import {createNightstand} from '../radio/index.js';
import {createArrival} from '../arrival/index.js';
import {createBell} from '../bell/index.js';
import {createLibrary} from '../library/index.js';
import {createScope} from '../scope/index.js';
import {createAtelier} from '../atelier/index.js';
import {createBath} from '../bath/index.js';
import {createBed} from '../bed/index.js';
import {createBotany} from '../botany/index.js';
import {finishes,shell} from './shell.js';
import {windowWall,loggia} from './glazing.js';
import {interiorDoors} from './doors.js';
import {pendant} from './lantern.js';
import {prints} from './prints.js';
import {softFloor} from './loom.js';
import {fringeFinish} from './nap.js';
import {sheers} from './fabric.js';

export function homeState(){
  return {
    slider:true,slide:.789,autoSlide:true,
    door:false,front:0,bathOpen:false,bath:0,drawn:false,gather:0,
    radio:false,lamps:null,waterOn:false,drawer:false
  };
}
export async function createHome(scene,assets,rig,barriers,state=homeState()){
  const room=group(scene,'Tamarind • 17D',[0,HOME,0]);
  const m=finishes(assets.surface);
  const slowWork=Promise.all([createBed(assets),createBotany(assets),createKitchen(assets),createBreakfast(assets),createAtelier(assets,m),createScope(assets,m,rig.uniforms),createLibrary(assets,m),createArrival(assets,m)]);
  homeBarriers(barriers);
  shell(room,m);
  prints(room,m,assets);
  const setRugs=softFloor(room,assets);
  pendant(room,m,assets);
  const glazing=windowWall(room,m,assets,rig.uniforms,state,barriers);
  loggia(room,m,assets,glazing.glass);
  const drape=sheers(room,assets,m,rig.uniforms,state);
  const doors=interiorDoors(room,m,state,barriers);
  const [bed,plants,kitchen,breakfast,desk,scope,library,nook]=await slowWork;
  const bell=createBell(assets,m);
  bell.room.position.set(-2.21,2.8335,-5.215);room.add(bell.room);
  nook.position.set(2.075,0,4.2);nook.rotation.y=Math.PI;room.add(nook);
  library.position.set(4.2,0,-.98);
  library.rotation.y=-Math.PI*.5;
  room.add(library);
  scope.room.position.set(2.33,-.0095,-5.37);
  scope.room.rotation.y=-.32;
  room.add(scope.room);
  for(const [x,z,r] of scope.sockets){
    const p=scope.room.localToWorld(new T.Vector3(x,0,z));
    barriers.post(p.x,p.z,r,HOME-.1,HOME+1.55);
  }
  room.add(bed,breakfast.table,breakfast.chair);
  breakfast.chair.position.set(2.336,.0095,-2.2);
  breakfast.chair.rotation.y=-.75;
  breakfast.table.position.set(1.32,.0095,-1.11);
  breakfast.table.rotation.y=-.255;
  const cords=setRugs(breakfast);
  oilFinish(assets,m.ground,breakfast);
  fringeFinish(assets,m.ground,cords);
  kitchen.group.position.set(4.187,0,2.15);
  kitchen.group.rotation.y=-Math.PI/2;
  room.add(kitchen.group);
  const drawerCollision=barriers.box(3.56,2.38,.09,.606,HOME+.708,HOME+.86,0,()=>state.drawer||kitchen.drawer.z>.612);
  
  bed.position.set(-2.89,0,1.533);
  const night=createNightstand(assets,m);
  night.room.position.set(-1.57,0,2.64);
  night.room.rotation.y=Math.PI;
  desk.position.set(-4.2,0,-1.09);desk.rotation.y=Math.PI/2;
  const bath=createBath(assets,m,barriers);
  room.add(night.room,desk,bath.room);
  function plant(id,x,y,z,yaw=0,scale=1){
    const shrub=plants.plant(id);
    room.add(shrub);
    shrub.position.set(x,y,z);shrub.rotation.y=yaw;shrub.scale.setScalar(scale);
    return shrub;
  }
  plant('succulent',4.034,1.58,-1.942,.62,.805);
  for(const {id,x,z,yaw,scale} of windowPlants)plant(id,x,0,z,yaw,scale);
  plant('herbs',-3.942,.895,-5.283,Math.PI*.5);
  plant('flower',3.942,.895,-5.283,-Math.PI*.5);
  plant('tomato',-3.25,-.009,-5.806,.31);
  plant('calathea',3.213,0,-2.905,-.87,1.06);
  room.updateMatrixWorld(true);
  const emissive=[[m.lightbar,m.lightbar.emissiveIntensity],[m.night,m.night.emissiveIntensity]];
  function update(seconds,dt,user){
    const p=user.p;
    const near=!user.flight&&Math.abs(p.y-HOME)<.6&&Math.abs(p.x)<4.26;
    // Hold the leaves clear of a body already in the closing line.
    if(near){
      if(state.front>.34&&Math.abs(p.x-.23)<.77&&Math.abs(p.z-4.282)<.33)state.door=true;
      if(state.bath>.34&&Math.abs(p.x+1.074)<.32&&Math.abs(p.z-3.5)<.575)state.bathOpen=true;
      if(state.slide>.16&&Math.abs(p.z+3.747)<.384&&Math.abs(p.x)<1.46)state.slider=true;
    }
    state.slide=damp(state.slide,(state.slider?(near&&p.z< -1.22?1:.789):0),7,dt);
    state.front=damp(state.front,state.door?1:0,6,dt);
    state.bath=damp(state.bath,state.bathOpen?1:0,7,dt);
    state.gather=damp(state.gather,state.drawn?1:0,3.2,dt);
    for(const [light,gain] of emissive)light.emissiveIntensity=gain*(state.lamps==null?rig.uniforms.uNight.value:+state.lamps);
    night.update(rig.uniforms.uHour.value,state.radio,state.lamps==null?rig.uniforms.uNight.value:+state.lamps,seconds);
    kitchen.update(seconds,state.waterOn,state.drawer);
    drawerCollision.x=4.187-kitchen.drawer.z;
    glazing.update();doors();drape.update(user.world.z);plants.update(seconds,rig.uniforms.uSun.value,rig.uniforms.uFlux.value);
  }
  return {room,m,state,update,drape,plants,bed,kitchen,breakfast,night,desk,bath,scope,library,bell,nook};
}
