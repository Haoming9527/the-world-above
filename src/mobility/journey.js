import * as T from 'three';
import {Y,Z,TAU,toSHZ,toXYZ,wrap,clamp,mix,smooth,groundQuat} from '../base/space.js';
import {doors} from '../railtime/index.js';
import {stations} from '../railtime/names.js';
import {Saloon} from './carriage.js';
import {Passage} from './voyage.js';

const len=s=>{
  const t=Math.ceil(Math.max(0,s));
  return Math.floor(t/60)+':'+String(t%60).padStart(2,'0');
};
const rates=[1,3,8,16];

// Directions are local to a vehicle while on board. Anchoring the eye to
// its real body matrix naturally follows gentle banking, landings and the
// artificial horizon on an entire circuit.
export function journey(app){
  const {user,camera,actions,world,time,traffic,fleet,railtime}=app;
  const a=new T.Vector3(),p=new T.Vector3(),q=new T.Quaternion();
  const look=new T.Quaternion(),axis=new T.Euler(0,0,0,'YXZ');
  let journey=null,waiting=null,cadence=0;
  const state={title:'',detail:'',prompt:'',speed:'',active:false};
  const resetControl=()=>{
    user.velocity.set(0,0,0);user.distance=user.speed=user.sway=0;user.sitting=false;
    app.input?.reset();actions.reset();
  };
  const stop=()=>{
    journey=waiting=null;cadence=0;world.aboard=null;
    traffic.pinned=null;state.active=false;
  };
  // Leave any vehicle or pending service before moving the eye. Otherwise
  // the next traffic update can put the visitor back in the carriage.
  function teleport(pose){
    app.bikes?.reset();
    stop();resetControl();
    if(pose){
      user.pose(...pose);
      user.phase=user.total=0;
    }else user.reset();
    app.view.cut();
  }
  const home=()=>teleport();
  // Free flight is also an exit from a vehicle. Resolve the world aim
  // against the nearest radial frame before releasing the moving socket.
  function flight(on){
    app.bikes?.reset();
    if(waiting){stop();resetControl()}
    if(journey&&on){
      stop();resetControl();
      user.world.copy(camera.position);
      toSHZ(user.world,user.p);
      groundQuat(user.p.x,user.flightQuat);
      q.copy(user.flightQuat).invert().multiply(camera.quaternion);
      axis.setFromQuaternion(q,'YXZ');user.yaw=axis.y;user.pitch=axis.x;
    }
    return user.fly(on,world);
  }
  const start=target=>{
    resetControl();waiting=null;journey=target;cadence=0;
    const onTrain=target instanceof Saloon;
    const kind=onTrain?'rail':'boat';
    world.aboard={kind,trainId:target.id,speed:0,gate:1,station:null,tunnel:0,
      zone:onTrain?'train':'ferry',surface:onTrain?'rubber':'deck',
      title:onTrain?target.desc+'   ·   '+target.id:'Gannet   ·   Reed Line'};
    target.begin?.();traffic.pinned=target.id??null;
  };
  function summon(p,port){
    if(journey||waiting)return false;
    const current=p.current;
    if(current?.boardable){
      const car=new Saloon(app,p.st,p.side,port,current);
      if(current.arrival+doors.beginClose-time.elapsed>car.boardSeconds+.11){
        start(car);return true;
      }
    }
    // A visitor who just missed a service can explicitly advance to the
    // next call, or step away and leave all clocks running at normal speed.
    const arrival=railtime.next(p.st.route,p.st.key,-p.side,time.elapsed,5.6);
    if(!arrival||arrival.terminal)return false;
    waiting={platform:p,until:arrival.openAt,id:arrival.trainId,next:arrival.next};
    cadence=2;resetControl();
    return true;
  }
  function install(platforms){
    for(const platform of platforms){
      const {st,side,ports,id}=platform;
      if(st.terminating(side))continue;
      for(let i=0;i<ports.length;i++){
        const portal=ports[i];
        const loc=st.point(side*3.907,portal.t,1.285);
        const name=stations[st.destination(side)];
        actions.add({id:id+'-door-'+i,point:loc,
          label:()=>{
            const r=platform.current;
            const enough=r?.boardable&&r.arrival+doors.beginClose-time.elapsed>4.46;
            return enough?'Board for '+name:'Wait for '+name;
          },
          radius:.914,reach:3.41,
          enabled:()=>{
            if(journey||waiting||Math.abs(user.p.y-st.H)>.188||loc.distanceToSquared(camera.position)>12.4)return false;
            const foot=st.inverse(user.p.x,user.p.z,a);
            return foot.x*side>3.71&&foot.x*side<7.296&&Math.abs(foot.z-portal.t)<1.974;
          },
          use:()=>summon(platform,portal)});
      }
    }
  }
  function embark(){
    if(journey||waiting||fleet.ride.state!=='docked')return false;
    start(new Passage(app));return true;
  }
  const boardAction={id:'reed-boat',point:toXYZ(13,-.12,-140.974),label:'Board Gannet',radius:.941,reach:3.6,
    enabled:()=>!journey&&!waiting&&fleet.ride.state==='docked'&&Math.abs(user.p.y+1.5)<.16&&
      Math.abs(user.p.x-13)<1.403&&user.p.z> -141.1,use:embark};
  actions.add(boardAction);
  function advance(dt,controls){
    // Keep frame duration distinct from the amount by which we move the
    // timetable. Every moving vehicle stays synchronized at each speed.
    let step=dt;
    if(waiting){
      if(controls.x||controls.z||user.flight){
        stop();
      }else{
        const rest=waiting.until-time.elapsed;
        const end=rest<=dt+.000001;
        step=end?Math.max(0,rest):Math.min(rest,dt*mix(1,rates[cadence],smooth(3.5,14,rest)));
        if(end){
          stop();actions.notice('Doors open',1800);
        }
      }
    }else if(journey?.stable){
      if(journey instanceof Passage){
        const rest=fleet.ride.remaining;
        step=dt*mix(1,rates[cadence],smooth(4,18,rest));
      }else{
        const t=journey.now;
        const rest=t.nextArrival-time.elapsed;
        let multiplier=t.station?Math.min(2,rates[cadence]):mix(1,rates[cadence],smooth(2.38,14,rest));
        if(t.station&&(journey.request===t.station||t.terminal))multiplier=1;
        step=dt*multiplier;
      }
    }
    time.advance(step);
    journey?.advance(dt,controls);
    if(journey?.ending){
      journey.place();stop();resetControl();
    }
    if(!journey&&fleet.ride.state==='arrived')fleet.reset();
  }
  function placeRider(){
    if(!journey)return;
    journey.camera(p,q,world.aboard);
    camera.position.copy(p);user.world.copy(p);
    user.flightQuat.copy(q);
    toSHZ(p,user.p);user.p.y-=1.62;
    look.setFromEuler(axis.set(user.pitch,user.yaw,0,'YXZ'));
    camera.quaternion.copy(q).multiply(look);
    camera.getWorldDirection(user.forward);
    user.up.set(0,1,0).applyQuaternion(camera.quaternion);
    camera.updateMatrixWorld(true);
  }
  function act(){
    if(waiting)stop();else journey?.act();
  }
  function faster(){
    if(waiting||journey?.stable)cadence=(cadence+1)%rates.length;
  }
  function status(){
    state.active=!!(journey||waiting);
    if(!state.active)return state;
    state.speed=waiting||journey.stable?rates[cadence]+'×':'';
    if(waiting){
      state.title='Next to '+stations[waiting.next];
      state.detail=waiting.id+'   ·   '+len(waiting.until-time.elapsed);
      state.prompt='Cancel';
    }else if(journey instanceof Passage){
      const r=fleet.ride;
      state.title='Reed Line   ·   Gannet';
      state.prompt='';
      state.detail=journey.stable?'Pier 2   ·   '+len(r.remaining):journey.ending||journey.phase==='landing'?'Returning to the pier':'Boarding';
    }else{
      const t=journey.now,arriving=t.station?stations[t.station]:stations[t.next];
      state.title=t.id+'   ·   '+arriving;
      state.detail=!journey.stable?journey.boarding?'Boarding':'Leaving the train':t.station?
        t.door>.8?'Doors open':journey.desc:Math.round(t.speed*3.6)+' km/h   ·   '+len(t.nextArrival-time.elapsed);
      state.prompt=journey.action;
    }
    return state;
  }
  const result={get ride(){return journey},get active(){return !!(journey||waiting)},get waiting(){return waiting},
    status,install,advance,home,teleport,flight,faster,act,embark};
  traffic.placeRider=placeRider;
  Object.assign(world,{flight,home,journey:result});
  return result;
}

