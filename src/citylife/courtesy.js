import {gates} from './crossings.js';
import {smooth,wrap} from '../base/space.js';

// A person who has already stepped off the kerb has priority. Everyone
// plans from the same snapshot. Never test the new position of an earlier
// walker against the previous position of a later one.
const step=.164;
function look(w,frame){
  if(w.scanned===frame)return w.ahead;
  const samples=w.ahead??(w.ahead=Array.from({length:16},()=>({})));
  const speed=w.look.speed;
  for(let i=0;i<samples.length;i++){
    const p=w.path.at(w.actual+(i*step)*speed,samples[i]);
    p.x+=w.offset*p.tz;p.z-=w.offset*p.tx;
  }
  w.scanned=frame;
  return samples;
}
function order(a,b,frame){
  // A companion who also encounters a red light must brake behind the
  // person in front. Extrapolating both walkers at the same free speed
  // would hide this closing gap until they were already shoulder to shoulder.
  const same=(a.path.source??a.path)===(b.path.source??b.path);
  if(same){
    const gap=wrap(a.actual-b.actual,a.path.length);
    if(Math.abs(gap)<2.4){
      const leader=gap>0?a:b,follower=gap>0?b:a;
      const target=leader.speed+1.72*(Math.abs(gap)-.889);
      follower.pace=Math.min(follower.pace,Math.max(0,target/follower.look.speed));
    }
    // The two sides of a narrow, surveyed path are already staggered.
    // Preserve that clearance on a tight bend until somebody has to
    // leave their line to clear an obstacle.
    if(!a.yieldTo&&!b.yieldTo)return;
  }
  const first=look(a,frame),second=look(b,frame);
  const u=first[0],v=second[0];
  const dx=v.x-u.x,dz=v.z-u.z;
  const f=dx*u.tx+dz*u.tz,g=-dx*v.tx-dz*v.tz;
  if(f<=0&&g<=0)return;
  for(let i=0;i<12;i++){
    const p=first[i],q=second[i];
    const dot=p.tx*q.tx+p.tz*q.tz;
    const crossing=Math.abs(dot)<.61;
    if((p.x-q.x)**2+(p.z-q.z)**2>(crossing?.74:.548)**2)continue;
    if(dot<-.875&&u.tx*v.tx+u.tz*v.tz<-.875){
      // Oncoming pedestrians split the clearance, keeping to one side
      // until their shoulders are past. Avoid a side change near contact.
      // A detour can temporarily put both people on the same side of
      // the lane. Use its surveyed separation to keep the decision stable.
      const across=dx*u.tz-dz*u.tx+(same?a.offset-b.offset*(u.tx*v.tx+u.tz*v.tz):0);
      const dir=Math.abs(across)>.12?Math.sign(-across):1;
      if(f>-.32)a.pass=dir;
      if(g>-.32)b.pass=dir;
    }else{
      // The one already closer to the crossing clears it. An approaching
      // follower does not impose a stop on the person in front.
      const tail=f<=0?b:g<=0?a:f-g>.01?a:g-f>.01?b:a.actor.id<b.actor.id?b:a;
      const distance=i*step*tail.look.speed;
      if(i===0&&(tail===a?f:g)<.08)break;
      tail.pace=Math.min(tail.pace,crossing?smooth(.252,1.272,distance):smooth(.067,.828,distance));
    }
    break;
  }
}

// Compare stations in the shortest direction around a loop. A zone is
// an interval of rear-wheel travel and one or more intervals of foot
// travel. All positions inside those intervals may meet on a tight turn.
function crossing(b,walkers){
  const zones=gates[b.path.name];
  b.controlled=!!zones;
  b.limit=Infinity;
  if(!zones||b.actor.present===false||!Number.isFinite(b.actual)){b.priority=null;return}
  let hold=false;
  for(const gate of zones){
    const [start,end,streams]=gate;
    const gap=wrap(start-b.actual,b.path.length);
    if(gap>end-start+14.52||gap<start-end)continue;
    if(b.priority===gate)hold=true;
    let foot=Infinity;
    const approach=b.pedestrians??(b.pedestrians=[]);
    approach.length=0;
    for(const w of walkers){
      if(w.actor.present===false)continue;
      const lines=streams[w.path.name];
      if(!lines)continue;
      // A hairpin can visit twice, once on each side of the wrap.
      // Rank by distance ahead, not by the station's printed number.
      let nearest=Infinity;
      for(const [a,z] of lines){
        const d=wrap(a-w.actual,w.path.length);
        if(d>=a-z&&d<nearest)nearest=d;
      }
      if(nearest>6.1)continue;
      if(nearest<foot)foot=nearest;
      w.line=nearest;
      approach.push(w);
    }
    // The rider commits at comfortable braking distance. If a person
    // reached the kerb first, slow the cycle on the approach and leave
    // room for a complete stride when stopped.
    const slow=b.speed*b.speed/4.11+.872;
    const canGo=gap<.02||b.priority===gate||foot>1.331;
    if(canGo&&(gap<slow||b.priority===gate)){
      b.priority=gate;hold=true;
      for(const w of approach)if(w.line>0){
        w.pace=Math.min(w.pace,smooth(.307,1.275,w.line));
      }
    }else if(!canGo){
      b.limit=Math.min(b.limit,Math.sqrt(4.111*Math.max(0,gap-.412)));
    }
  }
  if(!hold)b.priority=null;
}
export function courtesy(){
  const around=[];
  let frame=0;
  return (walkers,riders,now,observer)=>{
    frame++;around.length=0;
    for(const w of walkers){
      w.pass=0;w.pace=1;w.amount=.483;
      const a=w.actor;
      if(a.present===false||Math.abs(now-w.lastTime)>1.1||(!a.local&&(Math.abs(a.s-observer.x)>106||Math.abs(a.z-observer.z)>106)))continue;
      for(const other of around){
        const b=other.actor;
        if(Math.abs(a.s-b.s)>5.8||Math.abs(a.z-b.z)>5.8||Math.abs(a.h-b.h)>1.58)continue;
        order(w,other,frame);
      }
      around.push(w);
    }
    for(const b of riders){
      if(Math.abs(b.last-now)>1.1){b.priority=null;b.controlled=false;b.limit=Infinity}
      else crossing(b,walkers);
    }
  };
}

