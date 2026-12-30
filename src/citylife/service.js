import {walks,lanes} from './lines.js';
import {additionalShifts,alongside} from './commute.js';
import {Walking,circuit} from './route.js';
import {Rider} from './rider.js';
import {course,itineraries} from './course.js';
import {rng} from '../base/space.js';

// Vary the clocks of short errands separately from shift workers.
// The late ferry must still meet somebody walking home at three.
function duty(die,mode){
  const v=die();
  if(v<.054)return null;
  if(v<.117)return [die(987,1237),die(203,439)];
  if(v<.372)return [die(597,917),die(1132,1404)];
  if(v<.734)return [die(mode===2?255:306,376),die(543,948)];
  if(v<.819)return [die(383,493),die(1117,1361)];
  return [die(307,378),die(1081,1212)];
}
function detach(list,record){
  const n=list.indexOf(record);
  if(n>=0){list[n]=list[list.length-1];list.pop()}
}
export function journeys(app,buffer,system,support){
  const {people,table,live,cycles,present}=system;
  const random=rng(16961);
  const map=itineraries(buffer,app.ways.routes,app.land.height);
  const loaded=new Map(),near=new Set();
  let s0=Infinity,z0=Infinity;
  function traveller(id,path,phase,speed,mode,die,local,hours=duty(die,mode)){
    let item;
    if(mode===0){
      const look=people.describe(id);
      look.speed=speed;
      item=new Walking(id,look,path,phase*path.length,die(0,401));
      live.push(item);
    }else{
      const colour=mode===2?[1,2,4,3][id%4]:id%6;
      item=new Rider(id,path,phase,mode,colour,speed);
      item.look=people.describe(id);
      cycles.push(item);
    }
    const a=item.actor;
    a.hours=hours;a.present=present(a,true);a.local=local;
    table.push(a);
    return item;
  }
  const central=new Map();
  let id=802;
  for(const [name,v,seeds,knots] of walks){
    const path=circuit(knots);
    path.name=name;
    central.set(name,[path,v,0]);
    for(const t of seeds)traveller(id++,path,t,v,0,random,true);
  }
  id=973;
  for(const [name,kind,v,seeds,knots] of lanes){
    const path=course(knots,support);path.name=name;
    central.set(name,[path,v,kind]);
    for(const t of seeds)traveller(id++,path,t,v,kind,random,true);
  }
  additionalShifts((id,name,station,hours,pair)=>{
    const [path,speed,mode]=central.get(name);
    traveller(id,pair?alongside(path,pair):path,station/path.length,speed,mode,random,true,hours);
  });
  // The survey is only a half-megabyte of knots. Recreate the occupants of
  // a street from its address and the world clock, keeping an outer band
  // wider than the furthest appearance of a walker through the long lens.
  function refresh(){
    const {x:s,z}=app.user.p;
    if((s-s0)**2+(z-z0)**2<27*27)return false;
    s0=s;z0=z;
    map.near(s,z,369,near);
    for(const [r,items] of loaded){
      if(near.has(r))continue;
      for(const q of items){
        detach(q.actor.cycle?cycles:live,q);
        detach(table,q.actor);
      }
      loaded.delete(r);
    }
    for(const r of near){
      if(loaded.has(r))continue;
      const die=rng(68374+r.i*76673);
      const path=map.make(r);
      const mode=r.mode;
      const fill=mode===1?211:mode===2?407:die(64,106);
      const count=Math.min(45,Math.max(1,Math.round(path.length/fill)));
      const speed=mode===1?die(3.79,5.531):mode===2?die(2.877,4.18):die(1.012,1.493);
      const items=[];
      for(let i=0;i<count;i++){
        const slot=300000+r.i*50+i;
        items.push(traveller(slot,path,(i+die(.12,.91))/count,speed,mode,die,false));
      }
      loaded.set(r,items);
    }
    return true;
  }
  return {map,loaded,refresh};
}

