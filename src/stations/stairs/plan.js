import {R,clamp} from '../../base/space.js';
import {Frame} from '../../quay/works.js';
import {COURT} from '../../quay/address.js';
import {back} from '../axis.js';

// Architectural chainage t is measured at rail level. Use the same angles
// at every level but set the going out at each tread's own finished radius.
// +u always points uphill. Face a stair from below and the right edge is -X.
export const axis=10.54;
export const screen=1.105,grip=.944,fascia=1.18,outer=axis+fascia;
const foot=29,going=.281,rest=1.86,turn=2.70;
const steps=12,flights=5;
export function plan(st,side,end){
  const {H,h}=st,rise=(H-COURT)/(flights*steps);
  const q=side*end,metric=1-h/R;
  const ls=st.bearing(0,0).x;
  const scale=y=>(1-y/R)/metric;
  const coord=u=>ls+end*u/metric;
  const frame=(u,y=0,x=0)=>new Frame(coord(u),y,st.z-side*axis-end*x,end*Math.PI*.5);
  const legs=[];
  let t=foot;
  for(let k=0;k<flights;k++){
    const low=COURT+k*steps*rise,high=low+steps*rise;
    const first=t,landing=k===flights-1?turn:rest;
    const edges=[];
    for(let j=0;j<steps;j++){
      const y=low+(j+1)*rise;
      const dt=going/scale(y);
      edges.push({t,y,dt});
      if(j<steps-1)t+=dt;
    }
    const last=t;
    t+=landing/scale(high);
    legs.push({first,last,low,high,to:t,landing,edges});
  }
  const summit=legs.at(-1).last,tail=t;
  const opening=end>0?[summit,tail]:[-tail,-summit];
  // The swept centre of the walker follows a line through each tread's
  // centre, so the first-person view never snaps by a full riser. Flat
  // rest zones are at exactly the constructed elevation.
  function walk(u){
    for(const f of legs){
      const dt=(f.last-f.first)/(steps-1);
      if(u<f.last+dt*.5)return f.low+rise*clamp(.5+(u-f.first)/dt,0,steps);
    }
    return H;
  }
  return {st,q,side,end,H,rise,metric,foot,coord,scale,frame,legs,summit,tail,opening,walk};
}

export function register(app,p){
  const {st,side,end,H,foot,metric,coord,legs,summit,tail,walk}=p;
  const title=st.name+'  ·  Platform '+(side<0?1:2)+' stairs';
  const sign=(a,b,d)=>d>0?[a,b]:[-b,-a];
  const support=(x0,x1,u0,u1,f)=>{
    st.footprint(app.ward.access,...sign(x0,x1,side),...sign(u0,u1,end),
      (x,t)=>f(end*t),title,'tile',3);
  };
  support(axis-screen,axis+screen,foot-.2,tail,walk);
  support(back-.012,axis-screen+.013,summit,tail,()=>H);

  // Convert extents to the unrolled metric used by the capsule solver.
  // All are straight, fixed-axial cells. Overhead sections are split so
  // the street stays open where the underside has sufficient headroom.
  function wall(x0,x1,u0,u1,lo,hi){
    app.barriers.box(coord((u0+u1)*.5),st.z-side*(x0+x1)*.5,
      (u1-u0)/metric,x1-x0,lo,hi);
  }
  for(const f of legs){
    for(const i of [-1,1]){
      const A=axis+i*(grip-.023),B=axis+i*fascia;
      const mid=(f.first+f.last)*.5;
      const edge=(a,b,lo,hi)=>wall(Math.min(A,B),Math.max(A,B),a,b,lo,hi);
      const from=f.first-(f===legs[0]?.715:.283);
      edge(from,mid,f.low-.39,(f.low+f.high)*.5+1.35);
      edge(mid,f.last,(f.low+f.high)*.5-.39,f.high+1.35);
      const stop=f===legs.at(-1)?f.last+.409:f.to-.278;
      edge(f.last,stop,f.high-.47,f.high+1.35);
    }
  }
  // Close the unsafe underside of the first two flights. The infill ends
  // where the concrete waist clears a standing adult with room to spare.
  wall(axis-fascia,axis+fascia,foot+.792,legs[1].first+1.737,-.2,COURT+.312);
  wall(back-.125,axis-grip,summit-.074,summit+.055,H-.38,H+1.303);
  wall(back-.125,outer,tail-.103,tail+.015,H-.4,H+1.303);
  wall(axis+screen-.048,outer,summit,tail,H-.44,H+1.379);
}
