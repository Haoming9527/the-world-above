import { clamp } from '../base/space.js';
import { TRACK } from '../railtime/alignment.js';
import { railcar } from '../transit/form.js';
import { coat as m, stationFrame } from './mesh.js';
import { eachStation, spacing } from './course.js';

const sides=[-1,1],radius=railcar.gauge*.5+.035;
const bound=.091;
const rails=[-1,0,1].flatMap(track=>sides.map(side=>({track,side})));

// An inbound empty train crosses to the opposite track. In the middle of
// its six-second pause the direction changes. The tail car is then clear
// of every stock rail. The opposite road is selected for the return.
export function positionPoints(turn,states) {
  const mid=(turn.d0+turn.d1)*.5;
  let best=1e6,approach=1;
  for(const train of states) {
    if(train.route!=='express')continue;
    const away=Math.abs(train.d-mid);
    if(away>=best)continue;
    best=away;
    approach=Number(train.dir===(turn.id==='south'?1:-1));
  }
  return approach;
}

function frame(course,turn,track,d){
  if(track)return stationFrame(course,d);
  const f=turn.matrix(d);
  f.d=d;f.cx=turn.value(d);f.bore=0;
  return f;
}

// Inactive steel may stand next to the running head, but the flange must
// never meet it. Taper the blade as it nears a parallel rail. Split each
// stock rail across the swing nose of the active crossing.
export function spacingAt(turn,d,track,side) {
  const shift=turn.value(d),x=radius*side;
  if(track){
    const a=track*TRACK+x-shift;
    return Math.abs(Math.abs(a)-radius);
  }
  const a=shift+x;
  return Math.abs(Math.abs(Math.abs(a)-TRACK)-radius);
}
export function noseScale(gap){return clamp((gap-bound)/.073,.093,1);}

function intervals(turn,rail,a,b,pitch){
  const {track,side}=rail;
  const gap=d=>spacingAt(turn,d,track,side);
  const cuts=[],n=Math.ceil((b-a)/pitch);
  let last=a,on=gap(a)>=bound,begin=on?a:0;
  for(let j=1;j<=n;j++) {
    const d=a+(b-a)*j/n,next=gap(d)>=bound;
    if(next!==on) {
      let lo=last,hi=d;
      for(let k=0;k<18;k++){
        const h=(lo+hi)*.5;
        if((gap(h)>=bound)===on)lo=h;else hi=h;
      }
      const at=(lo+hi)*.5;
      if(on&&at>begin+.002)cuts.push([begin,at]);
      else begin=at;
    }
    on=next;last=d;
  }
  if(on&&b>begin+.002)cuts.push([begin,b]);
  return cuts;
}
function setRails(g,course,segment,tier,profile,cross) {
  const {turn,a,b}=segment;
  const pitch=tier===2?.582:1.64;
  const state=turn.id==='south'?3:1;
  // Two bits choose the north or south terminus, one bit its through road.
  // The shader parks the inactive blades outside the view volume.
  g.state=state+Number(cross);
  for(const rail of rails) {
    const {track,side}=rail,x=track*TRACK+side*radius;
    const enabled=(track===0)===cross;
    const ranges=enabled?[[a,b]]:intervals(turn,rail,a,b,pitch);
    for(const [lo,hi] of ranges) {
      const fs=[],rows=[],count=Math.ceil((hi-lo)/pitch);
      for(let j=0;j<=count;j++){
        const d=lo+(hi-lo)*j/count,f=frame(course,turn,track,d);
        fs.push(f);
        if(!enabled){
          const s=noseScale(spacingAt(turn,d,track,side));
          rows.push(profile.map(p=>[x+s*p[0],p[1],p[2],p[3],p[4],p[5]]));
        }
      }
      if(enabled)g.sweep(fs,profile,null,1,x);
      else g.taper(fs,rows);
    }
  }
  g.state=0;
}

export function pointwork(g,course,segment,tier,profile){
  setRails(g,course,segment,tier,profile,true);
  setRails(g,course,segment,tier,profile,false);
  const {turn,a,b}=segment;
  if(tier===2)eachStation(a,b,spacing,spacing*.5,d=>{
    const f=stationFrame(course,d);
    // A common, continuous bearer carries both normal and crossing routes.
    g.box(f,m.tie,0,-.259,0,6.78,.108,.237,.88,2);
    for(const {track,side} of rails){
      if(!track&&spacingAt(turn,d,track,side)<.252)continue;
      const x=(track?track*TRACK:turn.value(d))+side*radius;
      g.box(f,m.shoe,x,-.188,0,.305,.039,.192,.77,2);
      if(spacingAt(turn,d,track,side)>.349)for(const k of sides){
        g.box(f,m.foot,x+k*.114,-.147,0,.064,.046,.101,.82);
        g.box(f,m.iron,x+k*.117,-.115,0,.039,.025,.047,.91,2);
      }
    }
  });
  for(const s of sides){
    for(const throwingDistance of [24,54]){
      const d=s<0?turn.d0+throwingDistance:turn.d1-throwingDistance;
      if(d<a||d>=b)continue;
      const f=stationFrame(course,d);
      g.box(f,m.iron,s*3.495,-.285,0,.396,.321,.772,.86);
      g.box(f,m.guard,s*3.495,-.116,0,.385,.043,.664,.86);
      if(tier===2){
        const blade=turn.value(d)+s*radius,box=s*3.344;
        g.box(f,m.zinc,(blade+box)*.5,-.189,0,Math.abs(box-blade),.027,.044,.83);
        g.box(f,m.iron,blade,-.175,0,.151,.059,.124,.81);
        g.box(f,m.seal,s*3.297,-.192,0,.092,.079,.088,.83);
        g.box(f,m.green,s*3.495,-.094,.361,.382,.074,.089);
        g.box(f,m.dot,s*3.495,-.056,.361,.117,.032,.069);
      }
    }
  }
}
