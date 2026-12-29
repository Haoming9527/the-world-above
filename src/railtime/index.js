import { Vector3 } from 'three';
import { Alignment } from './alignment.js';
import { Circuit } from './service.js';
import { populateCars } from './cars.js';

export { Alignment, TRACK, SHUNT } from './alignment.js';
export { limits } from './motion.js';
export { doors } from './service.js';

export function createRailTime({express,rim}) {
  const lines={};
  const circuits=[];
  if (express) {
    lines.express=express instanceof Alignment?express:new Alignment('express',express);
    circuits.push(new Circuit(lines.express));
  }
  if (rim) {
    lines.rim=rim instanceof Alignment?rim:new Alignment('rim',rim);
    circuits.push(new Circuit(lines.rim,1),new Circuit(lines.rim,-1));
  }
  const vehicles=circuits.flatMap(c=>c.trains);
  const byId=new Map(vehicles.map(t=>[t.id,t]));
  const states=vehicles.map(t=>({id:t.id,position:new Vector3()}));
  const candidates=vehicles.map((vehicle,i)=>({vehicle,state:states[i],path:null,score:0,cars:[]}));
  const ids=vehicles.map(t=>t.id);
  const cars=[];
  const find=id=>{
    const train=byId.get(id);
    if (!train) throw Error('Unknown service '+id);
    return train;
  };

  return {
    lines,ids,states,circuits,
    train(id,time,out={}) {
      const train=find(id);
      const path=train.circuit.at(train,time,out);
      path.point(out.u,out.position??=new Vector3());
      return populateCars(path,out);
    },
    next(route,stationId,dir,time,requireOpenSeconds=0) {
      for (const c of circuits) {
        if (c.line.route!==route) continue;
        const e=c.events.find(e=>e.id===stationId && e.dir===dir);
        if (e) return c.service(e,time,requireOpenSeconds);
      }
      return null;
    },
    journey(id,destinationId,time) {
      const train=find(id);
      return train.circuit.journey(train,destinationId,time);
    },
    update(time,cameraOrPosition,{pinned=null,maxCars=96}={}) {
      const camera=cameraOrPosition.position??cameraOrPosition;
      const budget=Math.min(96,maxCars);
      for (const item of candidates) {
        const {vehicle,state}=item;
        const path=item.path=vehicle.circuit.at(vehicle,time,state);
        const position=path.point(state.u,state.position);
        item.score=vehicle.id===pinned ? -1 : position.distanceToSquared(camera);
        state.visible=false;
        state.cars=null;
      }
      candidates.sort((a,b)=>a.score-b.score||a.vehicle.id.localeCompare(b.vehicle.id));
      cars.length=0;
      for (const item of candidates) {
        const {path,state}=item;
        const count=state.line==='local'?3:5;
        if (cars.length+count>budget) continue;
        state.cars=item.cars;
        populateCars(path,state);
        state.visible=true;
        for (const car of state.cars) cars.push(car);
        if (cars.length+3>budget) break;
      }
      return cars;
    }
  };
}
