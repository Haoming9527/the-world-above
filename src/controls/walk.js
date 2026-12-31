import {Vector3} from 'three';
import {HOME,mod,clamp,smooth} from '../base/space.js';

export function defaultFov(aspect) {
  return clamp(58*Math.sqrt(1.765/aspect),53,79);
}
export function localWorld(land,home){
  const world={
    places:[], wells:[],mechanisms:[],river:land.survey?.river,
    height(x,z,y){
      if(y===Infinity)return world.surface(x,z,Infinity);
      return land.height(x,z);
    },
    // Elevation beneath an airborne observer. A landing can be on a pier
    // over water, under a flyover, or on an elevated platform.
    surface(x,z,ceiling){
      let h=land.height(x,z);
      for(const place of world.places){
        const next=place.floor?.(x,z,ceiling,true);
        if(next&&Number.isFinite(next.h))h=Math.max(h,next.h);
      }
      return h;
    },
    update(dt){
      for(const well of world.wells)well.update(dt);
      for(const move of world.mechanisms)move(dt);
      world.advanceCrowd?.();
    },
    support(p,x,y,z) {
      if(y>53.7&&y<54.4&&Math.abs(p.x)<4.21&&p.z>-6.48&&p.z<4.39){
        p.y=HOME-.0095*smooth(3.77,3.995,-p.z);
        return true;
      }
      for(const well of world.wells)if(well.support(p,y))return true;
      for(const place of world.places)if(place.support?.(p,y))return true;
      const ground=land.height(p.x,p.z);
      if(ground < -1.975 || Math.abs(ground-y)>.162)return false;
      p.y=ground;
      return true;
    },
    describe(user){
      if(world.aboard)return world.aboard;
      const p=user.p;
      if(Math.abs(p.x)<4.26&&p.z> -6.5&&p.z<4.33&&p.y>53.8&&p.y<57){
        if(p.z< -3.764)return {zone:'balcony',surface:'tile',title:'The balcony'};
        const wash=p.x< -1.08&&p.z>2.74;
        return {zone:'home',surface:wash?'tile':'wood',title:wash?'The washroom':'Apartment 17D'};
      }
      if(!user.flight){
        for(const well of world.wells)if(well.inside()){
          world.lift=well.motor;
          return {zone:'elevator',surface:'tile',title:'Lift'};
        }
        for(const place of world.places){
          const result=place.describe?.(p);
          if(result)return result;
        }
      }
      return {zone:'street',surface:'grass',title:'Aster VIII'};
    }
  };
  return world;
}

export function listening(sound,world,user,camera,controls,home,points,time,works=null){
  const forward=new Vector3(),up=new Vector3();
  let state,previousBell=0;
  function update() {
    const {p}=user;
    const bike=works?.bikes?.active, count=bike?.strikes??0;
    const ring=count>previousBell;
    previousBell=count;
    const where=world.describe(user);
    state=where;
    const h=home.state;
    const ground=world.height(p.x,p.z,-Infinity);
    sound.update({
      seconds:time.elapsed,position:camera.position,forward:camera.getWorldDirection(forward),
      bike:works?.ui?.busy?null:bike,bikeEvent:ring||bike?.impact?{ring,impact:bike.impact}:null,
      up:up.set(0,1,0).applyQuaternion(camera.quaternion),
      ...where,river:world.river,place:where.title,aboard:world.aboard,hour:time.hour,slide:h.slide,bath:h.bath,front:h.front,
      focus:controls.focus,cyclists:works?.crowd?.cycles,gather:h.gather,drawerZ:home.kitchen.drawer.z,
      plummet:works?.plummet?.clock?.time,lido:works?.lido?.flow,springs:works?.lido?.impact,cabins:works?.lido?.cabins?.doors,
      bee:works?.orchard?.snyder,waterOn:h.waterOn,radio:h.radio,tap:points.tap,flush:works?.intake?.wash?.uFlush?.value??0,cedar:works?.orchard?.gate?.state?.slide??0,
      lift:where.zone==='elevator'?world.lift?.speed||0:0,
      distance:user.distance,stride:user.speed,phase:user.phase,flying:user.flight||!!controls.focus,
      platforms:works?.stations?.active,passers:works?.crowd?.live,
      altitudeAboveGround:Math.max(0,p.y-ground),transit:world.traffic?.sources
    });
  }
  return {update,get area(){return state}};
}

export function calendar(freeze=false){
  let target,begin=0,t=0,duration=0,editing=-Infinity;
  const clock={
    elapsed:1.625,hour:6.3,rate:1,freeze,meter:false,snap:false,
    choose(hour,ease=.97){
      if(!Number.isFinite(hour))return;
      if(!ease){target=undefined;clock.hour=mod(hour,24);return}
      const delta=mod(hour-clock.hour+12,24)-12;
      begin=clock.hour;target=begin+delta;t=0;duration=ease;
    },
    advance(dt){
      clock.elapsed+=dt;
      if(target!==undefined){
        t+=dt;clock.hour=mod(begin+(target-begin)*smooth(0,duration,t),24);
        if(t>=duration)target=undefined;
      }else clock.hour=mod(clock.hour+clock.rate*dt/3600,24);
    },
    scrub(hour){
      clock.choose(hour,0);editing=clock.elapsed;
    },
    get changing(){return target!==undefined||!clock.freeze&&clock.elapsed-editing<.172}
  };
  return clock;
}
