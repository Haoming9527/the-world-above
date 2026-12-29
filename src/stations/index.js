import * as T from 'three';
import {group} from '../base/form.js';
import {works} from '../quay/works.js';
import {landing,sides,platformId,squareTurn} from './axis.js';
import {balustrades,castDeck,portalsFor,platformGates,support} from './platform.js';
import {plaza} from './piazza.js';
import {stairs} from './stairs/index.js';
import {waitingRoom} from './wait.js';
import {canopy} from './canopy.js';
import {signage} from './clocks.js';
import {liftSocket,raiseStationLift} from './elevate.js';
import {platformBounds} from './cull.js';
import {prepareCabins} from './lift-batches.js';

function farStation(app,root,st){
  const {m}=app.quay;
  const K=works(app,{name:st.name+' • outline',parent:root});
  for(const s of sides)castDeck(K,m,st,s,true);
  canopy(K,m,st,true);
  K.commit();
  platformBounds(K.group);
  return K;
}
function approach(app,root,st){
  const local=group(root,st.name+' • '+st.brand);
  const {m}=app.quay;
  const K=works(app,{name:st.name+' • station',parent:local});
  canopy(K,m,st);
  const ports=portalsFor(st),platforms=[];
  for(const side of sides){
    support(app,st,side);
    castDeck(K,m,st,side);
    const elevator=raiseStationLift(app,st,side,local);
    const gates=platformGates(app,local,K,st,m,side,ports);
    const openings=stairs(app,local,K,st,side);
    balustrades(K,st,m,side,openings);
    const seats=waitingRoom(app,K,m,st,side);
    platforms.push({id:platformId(st,side),elevator,gates,side,ports,st,seats});
  }
  const court=plaza(app,st,local,K);
  const displays=signage(app,local,K,st,platforms);
  app.trip.install(platforms);
  K.commit();
  platformBounds(local);
  function update(camera){
    displays.update(camera);
    K.update(camera);
    const {states}=app.railtime;
    for(const p of platforms){
      const current=states.find(r=>r.route===st.route&&r.dir===-p.side&&r.station===st.key);
      p.gates.move(current?.door??0);
      p.elevator.update(camera);
      p.current=current;
    }
  }
  return {local,platforms,K,ports,displays,court,update};
}

export function createStations(app){
  const root=group(app.scene,'Passenger stations');
  prepareCabins(root,app.quay.m);
  const centre=new T.Vector3();
  const list=[],byId=new Map(),active=[];
  for(const line of Object.values(app.railtime.lines)){
    for(const stop of line.stations){
      const st=landing(line,stop);
      st.index=list.length;
      st.center=st.point(0,0);st.sockets=new Map();
      for(const side of sides)st.sockets.set(side,liftSocket(app,st,side));
      if(!st.primary)st.far=farStation(app,root,st);
      list.push(st);byId.set(st.id,st);
    }
  }
  let tier=app.settings.tier;
  const get=id=>byId.get(id);
  const ensure=st=>{
    if(!st.detail){st.detail=approach(app,root,st);active.push(st)}
    return st.detail;
  };
  function update(camera){
    for(const st of list){
      const d=st.center.distanceTo(camera.position);
      const nearby=d<[112,148,242,387][tier]+(st.detail?.local.visible?36:0);
      if(st.far)st.far.group.visible=!nearby&&d<[3300,4800,5800,8700][tier];
      if(nearby||st.primary)ensure(st);
      if(st.detail){
        st.detail.local.visible=nearby||st.primary&&d<2000;
        if(st.detail.local.visible)st.detail.update(camera);
      }
    }
  }
  function setQuality(n){
    tier=n;for(const st of active)st.detail.K.setQuality(n);
  }
  return {group:root,list,byId,active,ensure,update,setQuality,get};
}

