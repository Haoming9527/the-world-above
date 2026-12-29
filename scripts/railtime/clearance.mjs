import { Vector3 } from 'three';
import { rail, record, rounded } from './helpers.mjs';
import { railcar } from '../../src/transit/form.js';
import { TRACK, limits } from '../../src/railtime/index.js';
import { wrap, R } from '../../src/base/space.js';
import assert from 'node:assert/strict';

const net=rail();
const q=new Vector3(), p=new Vector3(), a=new Vector3(), b=new Vector3(), temp=new Vector3();
const {length,width,height,pitch,floor,doorZ,wheelbase,gauge}=railcar;
const end=length/2, edge=width/2;
const support=(M,axis)=>
  Math.abs(axis.dot(temp.setFromMatrixColumn(M,0)))*edge+
  Math.abs(axis.dot(temp.setFromMatrixColumn(M,1)))*height/2+
  Math.abs(axis.dot(temp.setFromMatrixColumn(M,2)))*end;

const result={};
for (const circuit of net.circuits) {
  const line=circuit.line,key=line.route+(line.closed?circuit.events[0].dir:'');
  const stats=result[key]={}, state={}, train=circuit.trains[0];
  const stations={};
  for (const dir of [-1,1]) {
    const path=line.running[dir];
    stations[dir]=line.stations.map(s=>[path.distance(s.d),s.length/2]);
  }
  let location;
  function track(key,value) {
    if (!(stats[key]?.value>=value)) record(stats,key,value,{...location});
  }
  for (const e of circuit.events) {
    const run=e.run, path=run.path;
    const platforms=stations[e.dir];
    function measure(t,atStop) {
      const clock=train.start+e.time+t;
      net.train(train.id,clock,state);
      for (let i=0;i<state.cars.length;i++) {
        const car=state.cars[i], m=car.matrix;
        const u=state.u+(i-(state.cars.length-1)/2)*pitch;
        location={station:e.id,t,i,u};
        if (i>0) {
          const prev=state.cars[i-1].matrix;
          q.set(0,height/2,0).applyMatrix4(m);
          p.set(0,height/2,0).applyMatrix4(prev);
          a.subVectors(q,p);
          const gap=a.length(); a.normalize();
          track('negativeCouplerGap',support(m,a)+support(prev,a)-gap);
        }
        // Pivot spacing and wheel contact, sampled at both ends of the truck.
        a.setFromMatrixPosition(car.bogies[0]);
        b.setFromMatrixPosition(car.bogies[1]);
        track('pivotError',Math.abs(a.distanceTo(b)-11.6));
        for (let k=0;k<2;k++) {
          const bg=car.bogies[k];
          for (const z of [-wheelbase/2,wheelbase/2]) {
            let pos=u+railcar.bogieZ[k]+z;
            p.set(0,0,z).applyMatrix4(bg);
            const guess=path.frame(pos);
            pos+=q.subVectors(p,guess.p).dot(guess.z);
            const frame=path.frame(pos);
            for(const x of [-gauge/2,gauge/2]) {
              q.set(x,0,z).applyMatrix4(bg).sub(frame.p);
              track('wheelVerticalError',Math.abs(q.dot(frame.y)));
              track('wheelLateralError',Math.abs(q.dot(frame.x)-x));
            }
          }
        }
        // Conservative full-height rectangular swept envelope. Sample both
        // ends and the centre, then check the outer face near each platform.
        for (const z of atStop?[-end,doorZ[0],0,doorZ[1],end]:[-end,0,end]) {
          const section=path.frame(u+z);
          p.set(0,0,z).applyMatrix4(m).sub(section.p);
          const bound=Math.abs(p.dot(section.x))+
            edge*Math.abs(temp.setFromMatrixColumn(m,0).dot(section.x))+
            height*Math.abs(temp.setFromMatrixColumn(m,1).dot(section.x));
          track('halfEnvelope',bound);
          const along=u+z;
          for (const [center,half] of platforms) {
            const dx=line.closed?wrap(along-center,path.length):along-center;
            if (Math.abs(dx)>half+.1) continue;
            const side=-path.dir;
            q.set(edge*side,floor,z).applyMatrix4(m);
            const du=p.subVectors(q,section.p).dot(section.z);
            const f=path.frame(along+du);
            q.sub(f.p);
            const gap=1.50-side*q.dot(f.x);
            track('negativePlatformGap',-gap);
            if (atStop && doorZ.includes(z)) {
              track('doorStep',Math.abs(q.dot(f.y)-floor));
              track('doorGap',gap);
            }
            break;
          }
        }
      }
    }
    if (e.id) measure(6,true);
    for (let elapsed=0;elapsed<run.duration;) {
      measure(e.dwell+elapsed,false);
      elapsed+=Math.min(0.5,3/Math.max(1,state.speed));
    }
  }
  console.log(key,rounded(stats));
  assert(stats.pivotError.value<0.000003);
  assert(stats.wheelVerticalError.value<0.0015);
  assert(stats.wheelLateralError.value<0.004);
  assert(stats.halfEnvelope.value<TRACK-0.1);
  assert(stats.negativeCouplerGap.value < -0.25);
  assert(stats.negativePlatformGap.value < -0.03);
  assert(stats.doorStep.value < 0.01 && stats.doorGap.value<0.055);
}

function checkSeparation(circuit) {
  // Every configuration recurs one headway later with the train numbers
  // rotated. Include the entire shunt area where the two tracks interlace.
  const states=circuit.trains.map(()=>({}));
  const [north,south]=[circuit.line.stations[0],circuit.line.stations.at(-1)];
  const ring=circuit.line.closed;
  const envelope=ring?54:90;
  let min=Infinity, stoppingGap=Infinity;
  for (let t=0;t<circuit.headway;t+=0.125) {
    for (let i=0;i<states.length;i++) circuit.at(circuit.trains[i],t,states[i]);
    for (let i=0;i<states.length;i++) for(let j=0;j<i;j++) {
      const p=states[i], q=states[j];
      const sharedTrack=Math.abs(p.offset-q.offset)<3.6;
      const shunt=!ring && (Math.min(p.d,q.d)<north.d-30 || Math.max(p.d,q.d)>south.d+30);
      if (!sharedTrack && !shunt) continue;
      const delta=ring ? wrap(p.u-q.u,circuit.total) : p.d-q.d;
      const sep=Math.abs(delta);
      min=Math.min(min,sep);
      // Full-body margin to an immobile leading train. Reserve two seconds
      // of further travel and a complete +A to −A jerk transition before
      // constant braking. Accuracy depends on the dry-rail traction model.
      if (p.dir!==q.dir || !sharedTrack) continue;
      const v=(delta*p.dir>0?q:p).speed;
      const A=limits.longitudinal, ramp=2*A/limits.jerk;
      const stop=v*(2+ramp)+v*v/(2*A)+A*ramp*ramp/6;
      stoppingGap=Math.min(stoppingGap,sep-envelope-stop);
    }
  }
  console.log(circuit.trains[0].id,'minimum centre separation',min,'stopping margin',stoppingGap);
  assert(min>envelope+20);
  assert(stoppingGap>0);
}
for (const c of net.circuits) checkSeparation(c);

// Inspect both lines at the crossing. A matching plan coordinate still needs
// vertical room for train, contact wire, supports and underside of upper deck.
const {express,rim}=net.lines;
let nearest=Infinity, headroom=Infinity, pair=null;
const route=[];
for (let d=0;d<express.length;d++) {
  const point=express.point(d);
  route.push({point,d});
}
for (let d=0;d<rim.length;d++) {
  const p=rim.point(d);
  let lo=0,hi=route.length;
  while (lo<hi) {
    const mid=(lo+hi)>>1;
    if (route[mid].point.z<p.z-20) lo=mid+1;
    else hi=mid;
  }
  for (let j=lo;j<route.length && route[j].point.z<=p.z+20;j++) {
    const q=route[j].point, dist=p.distanceTo(q);
    if (dist<nearest) { nearest=dist; pair={rim:d,express:route[j].d}; }
    const dh=Math.abs(Math.hypot(p.x,R-p.y)-Math.hypot(q.x,R-q.y));
    if (dist*dist-dh*dh<144) headroom=Math.min(headroom,dh);
  }
}
console.log('Nearest crossing',pair,'distance',nearest,'vertical over 12m corridor',headroom);
assert(headroom>7);
