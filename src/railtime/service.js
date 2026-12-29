import { mod, clamp } from '../base/space.js';
import { SHUNT, lowerIndex } from './alignment.js';
import { Run } from './motion.js';

export const doors = Object.freeze({
  dwell:23, beginOpen:0.65, fullyOpen:2.45, beginClose:19, fullyClosed:21, reverse:6
});
// A caller can use either elapsed seconds or an absolute wall clock. At
// epoch scale, independent sums for arrival and lap times differ by a few
// floating-point steps. Keep event boundaries consistent across queries.
const tolerance=time=>1e-8+4*Number.EPSILON*Math.abs(time);
const step = u => clamp(u*u*u*(10+u*(-15+6*u)),0,1);
function doorState(t,phase) {
  if (phase==='opening') return step((t-doors.beginOpen)/(doors.fullyOpen-doors.beginOpen));
  if (phase==='closing') return 1-step((t-doors.beginClose)/(doors.fullyClosed-doors.beginClose));
  return phase==='open'?1:0;
}
function standing(t,eps) {
  if (t<doors.beginOpen-eps) return 'arrived';
  if (t<doors.fullyOpen-eps) return 'opening';
  if (t<doors.beginClose-eps) return 'open';
  if (t<doors.fullyClosed-eps) return 'closing';
  return 'ready';
}

function schedule(line,dir) {
  const stops=line.stations;
  const event=(s,direction=dir)=>({
    id:s.id, d:s.d, dir:direction, dwell:doors.dwell, terminal:!line.closed &&
      (direction>0 ? s===stops.at(-1) : s===stops[0])
  });
  if (line.closed) {
    const ring=dir>0 ? stops : [stops[0],...stops.slice(1).reverse()];
    return ring.map(s=>event(s));
  }
  const shunt=(s,inbound)=>({
    id:null, d:s.d+inbound*SHUNT, dir:-inbound, dwell:doors.reverse, terminal:false
  });
  return [
    ...stops.map(s=>event(s,1)), shunt(stops.at(-1),1),
    ...stops.slice().reverse().map(s=>event(s,-1)), shunt(stops[0],-1)
  ];
}

export class Circuit {
  constructor(line,dir=1) {
    this.line=line;
    this.events=schedule(line,dir);
    const times=this.times=[0];
    let t=0,total=0,meters=0;
    const n=this.events.length;
    for (let i=0;i<n;i++) {
      const e=this.events[i], next=this.events[(i+1)%n];
      e.time=t;
      e.total=total;
      e.meters=meters;
      let to=next.d;
      if (line.closed && (to-e.d)*dir<0) to+=dir*line.length;
      e.run=new Run(line.running[e.dir],e.d,to,!e.id||!next.id);
      e.nextIndex=next.id ? (i+1)%n : (i+2)%n;
      t+=e.dwell+e.run.duration;
      times.push(t);
      total+=e.run.length;
      meters+=e.run.length*e.dir;
    }
    this.period=t;
    this.total=total;
    this.meters=meters;
    // One shared express circuit, including real tail tracks and reversals.
    // An odd train count avoids synchronization in the middle of the line.
    this.count=line.closed ? Math.round(t/118) : 2*Math.round((t/118-1)/2)+1;
    this.headway=t/this.count;
    const anchor=line.closed ? 0 : this.events.find(e=>e.id==='east' && e.dir===1).time;
    this.epoch=(line.closed ? (dir>0 ? 7 : 62) : 8)-anchor;
    const prefix=line.closed ? (dir>0?'R':'L') : 'E';
    this.trains=Array.from({length:this.count},(_,slot)=>({
      id:prefix+String(slot+1).padStart(2,'0'), route:line.route, slot, circuit:this,
      start:this.epoch+slot*this.headway
    }));
  }

  // Evaluate absolute service time. There is no previous-frame state to lose
  // during a pause, seek, dropped frame or change of travel speed.
  at(train,time,state={}) {
    const eps=tolerance(time);
    let lap=Math.floor((time-train.start+eps)/this.period);
    let base=train.start+lap*this.period;
    let local=time-base;
    if (local>=this.period-eps) {
      lap++; base+=this.period; local=0;
    }
    const i=lowerIndex(this.times,local+eps);
    const e=this.events[i];
    const since=Math.max(0,local-e.time);
    const moving=since>=e.dwell-eps;
    const atPlatform=!!e.id&&!moving;
    const next=this.events[e.nextIndex];
    const nextArrival=base+next.time+(e.nextIndex<=i?this.period:0);
    const dir=!e.id && since<doors.reverse/2-eps ? -e.dir : e.dir;
    const path=e.run.path;
    e.run.at(since-e.dwell,state);
    const d=moving ? path.center(state.u) : e.d;
    state.d=this.line.closed ? mod(d,this.line.length) : d;
    state.phase=moving ? (e.run.shunt?'shunt':'running') : e.id ? standing(since,eps) : 'reverse';
    state.station=atPlatform ? e.id : null;
    state.terminal=atPlatform && e.terminal;
    state.next=next.id;
    state.nextArrival=nextArrival;
    state.nextDeparture=nextArrival+next.dwell;
    state.arrival=atPlatform ? base+e.time : nextArrival;
    state.departure=state.arrival+doors.dwell;
    state.door=atPlatform ? doorState(since,state.phase) : 0;
    state.doors??=[0,0];
    state.doors[0]=dir>0?state.door:0;
    state.doors[1]=dir<0?state.door:0;
    state.boardable=state.phase==='open'&&!state.terminal;
    state.time=time;
    state.id=train.id;
    state.dir=dir;
    state.route=train.route;
    state.line=this.line.closed?'local':'express';
    state.destination=this.line.closed?next.id:this.line.stations.at(dir>0?-1:0).id;
    state.offset=path.turn ? path.turn.value(d) : path.offset;
    state.velocity=state.speed*dir;
    state.odometer=lap*this.total+e.total+state.distance;
    state.meters=lap*this.meters+e.meters+e.dir*state.distance;
    state.leadIndex=dir<0 ? 0 : this.line.closed ? 2 : 4;
    state.progress=state.distance/e.run.length;
    state.distanceToNext=Math.max(0,(e.nextIndex<=i?this.total:0)+next.total-e.total-state.distance);
    return path;
  }

  visit(train,e,lap,time,details=true) {
    const eps=tolerance(time);
    const arrival=train.start+lap*this.period+e.time;
    const departure=arrival+doors.dwell;
    const next=this.events[e.nextIndex];
    const row={
      trainId:train.id, route:train.route, dir:e.dir, station:e.id, next:next.id,
      arrival, departure, terminal:e.terminal,
      openAt:arrival+doors.fullyOpen, closeAt:arrival+doors.beginClose,
      seconds:time>=arrival-eps ? 0 : arrival-time, dwelling:time>=arrival-eps && time<departure-eps
    };
    if (details) {
      const cur={};
      this.at(train,time,cur);
      row.distance=row.dwelling ? 0 : Math.max(0,lap*this.total+e.total-cur.odometer);
      row.door=row.dwelling?cur.door:0;
      row.boardable=row.dwelling&&cur.boardable;
    }
    return row;
  }
  service(e,time,openSeconds) {
    const eps=tolerance(time);
    if (openSeconds>doors.beginClose-doors.fullyOpen+eps) return null;
    const start=this.epoch+e.time;
    let n=Math.floor((time-start+eps)/this.headway);
    const elapsed=time-(start+n*this.headway);
    if (openSeconds>0 ? elapsed>doors.beginClose-openSeconds+eps : elapsed>=doors.dwell-eps) n++;
    const call=i=>this.visit(this.trains[mod(i,this.count)],e,Math.floor(i/this.count),time);
    const row=call(n);
    row.following=call(n+1);
    row.headway=this.headway;
    return row;
  }
  journey(train,destination,time) {
    const eps=tolerance(time);
    let soonest=null;
    for (const e of this.events) {
      if (!e.id || (destination&&e.id!==destination)) continue;
      // Strictly future arrivals. A boarding train already at this platform
      // would otherwise immediately satisfy a request for a complete loop.
      const lap=Math.floor((time-train.start-e.time+eps)/this.period)+1;
      const arrival=train.start+lap*this.period+e.time;
      if (!soonest || arrival<soonest.arrival) soonest=this.visit(train,e,lap,time);
    }
    return soonest;
  }
}
