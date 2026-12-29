import {approaches} from './approaches.js';
import {C,R,TAU,wrap,clamp,toXYZ,upAt,tangentAt} from '../base/space.js';

// Ring radii are measured from the spin axis. Leave the primary stations on
// exact 30-degree multiples while stepping over the two ridge crests.
export const supportRings=[[-7920,2010],[-3824,2080],[3390,2010],[7760,1974]];
export const taper=.53;
export const tube=.792;
export const sill=.66;

// Site schedule in metres on the survey grid. Each line gives the reserved
// radius, then (arc offset, axial offset, access bearing in 15° steps) twice.
// The two bearing seats may be offset independently to pass occupied parcels,
// the rail approaches and woodland. The upper ring remains perfectly round.
const schedule=[
  [16.4,0,-28,7,0,28,19], // A00
  [16.4,0,-28,2,0,28,12], // A01
  [13.6,15,-23,20,-5,28,6], // A02
  [16.4,0,-28,12,0,28,12], // A03
  [16.4,0,-28,7,0,28,0], // A04
  [16.4,0,-28,7,0,28,0], // A05
  [16.4,0,-28,6,0,28,5], // A06
  [16.4,0,-28,11,0,28,2], // A07
  [13.6,0,-28,15,0,28,14], // A08
  [13.6,0,-28,15,0,28,10], // A09
  [11,-14,-52,21,-70,30,15], // A10
  [16.4,0,-28,9,0,28,10], // A11
  [11,-49,-38,5,-56,58,18], // B00
  [13.6,-17,-31,19,-19,44,9], // B01
  [10.5,3,-17,2,-33,15,23], // B02
  [13.6,0,-28,9,4,26,21], // B03
  [16.4,0,-28,4,0,28,9], // B04
  [13.6,0,-28,1,0,20,1], // B05
  [16.4,0,-28,7,0,28,4], // B06
  [16.4,0,-28,7,0,28,6], // B07
  [16.4,0,-28,2,0,28,3], // B08
  [16.4,0,-28,16,0,28,20], // B09
  [13.6,-5,-28,19,-15,27,22], // B10
  [13.6,0,-28,21,9,27,18], // B11
  [16.4,0,-28,8,0,28,4], // C00
  [13.6,-4,-26,5,0,28,7], // C01
  [16.4,0,-28,12,0,28,4], // C02
  [13.6,2,-28,9,0,28,5], // C03
  [13.6,-1,-40,4,-6,16,1], // C04
  [12,0,-28,22,-14,30,22], // C05
  [16.4,0,-28,6,0,28,6], // C06
  [16.4,0,-28,2,0,28,22], // C07
  [16.4,0,-28,20,0,28,19], // C08
  [11,-55,-48,20,-64,11,15], // C09
  [16.4,0,-28,18,0,28,17], // C10
  [13.6,0,-28,6,0,28,5], // C11
  [13.6,2,-38,6,-7,-1,5], // D00
  [16.4,0,-28,7,0,28,7], // D01
  [13.6,0,-28,16,0,28,17], // D02
  [13.6,3,-15,12,0,28,12], // D03
  [16.4,0,-28,7,0,28,5], // D04
  [16.4,0,-28,4,0,28,2], // D05
  [16.4,0,-28,7,0,28,6], // D06
  [12,21,-20,15,7,28,18], // D07
  [16.4,0,-28,15,0,28,11], // D08
  [16.4,0,-28,17,0,28,20], // D09
  [12,-2,-17,14,4,39,14], // D10
  [16.4,0,-28,6,0,28,6], // D11
];

// Compute the high edge of the actual inclined soil, in the tangent frame
// in which the circular head is cast. At 500 m, a metre of survey arc only
// covers 805 mm. Even the chord fall across a large footing exceeds 4 cm.
function found(survey,x,z,r){
  const h=survey.height(x,z),m=1-h/R;
  let low=h,high=h;
  for(let i=0;i<64;i++){
    const a=i*TAU/64,dx=r*Math.sin(a),dz=r*Math.cos(a);
    for(const q of [.5,1]){
      const u=q*dx/m;
      const y=survey.height(x+u,z+q*dz)+(R-h)*.5*(u/R)**2;
      high=Math.max(high,y);low=Math.min(low,y);
    }
  }
  const level=Math.ceil((high+1.97)*4)/4;
  return {low,high,h,level};
}

export function supportPlan(survey){
  const plan=[];
  for(const [slot,[r,u,v,bearing,p,q,other]] of schedule.entries()){
    const k=Math.floor(slot/12),station=slot%12;
    const [z,radius]=supportRings[k];
    const s=wrap(station*C/12,C),elevation=R-radius;
    const up=upAt(s),across=tangentAt(s);
    const code='ABCD'[k]+String(station).padStart(2,'0');
    const pair=[[u,v,bearing],[p,q,other]].map(([dx,dz,az],j)=>{
      const x=wrap(s+dx,C),f=z+dz;
      const {low,high,h,level}=found(survey,x,f,r);
      const index=2*slot+j,gate=approaches[index][0];
      const a=gate*TAU/24,front=r+.11;
      const approach=survey.height(x+Math.sin(a)*front/(1-h/R),f+Math.cos(a)*front);
      const sign=j?1:-1;
      const slab=toXYZ(x,level,f);
      const foot=slab.clone().addScaledVector(upAt(x),sill);
      return {x,z:f,h,low,high,level,r,approach,slab,foot,sign,bearing:a,
        index,preferred:az,code:code+'ab'[j],across:tangentAt(x),up:upAt(x)};
    });
    const height=elevation-Math.max(...pair.map(f=>f.level));
    const split=height<128;
    const reach=split?Math.min(31,height*.4):clamp(.217*height,36,118);
    const collar=elevation-reach;
    const spread=r*tube*taper+1.82;
    const node=toXYZ(s,collar,z);
    const ring=toXYZ(s,elevation,z);
    const ties=[];
    for(const [j,f] of pair.entries()){
      const sign=f.sign;
      const head=toXYZ(s,collar,z+sign*spread);
      const at=t=>f.foot.clone().lerp(head,t);
      const span=f.foot.distanceTo(head);
      const stay=split?null:{
        tail:at(.347),
        apex:toXYZ(s+(u>p?-1:1)*sign*C/108,elevation-15.3,z+sign*11.3)
      };
      Object.assign(f,{head,at,span,stay});
    }
    // All beams meet both shafts at the same radial plane. The two pads
    // can start on grades differing by many metres.
    const n=split?0:Math.max(1,Math.round((height-reach)/81));
    const depth=pair.map(({foot})=>node.clone().sub(foot).dot(up));
    for(let j=1;j<=n;j++){
      const drop=Math.min(...depth)*j/(n+1);
      const a=1-drop/depth[0],b=1-drop/depth[1];
      ties.push({a:pair[0].at(a),b:pair[1].at(b),width:r*tube*(1-.235*(a+b))});
    }
    plan.push({slot,station,k,code,height,split,elevation,s,z,up,across,
      pair,r,reach,collar,spread,node,ring,ties});
  }
  return plan;
}

export function registerPads(plan,barriers){
  if(!barriers)return;
  for(const {pair} of plan)for(const f of pair){
    // An ellipse follows the real metric at the high ridges.
    // Static posts also provide stable ejection
    // when leaving free flight directly inside a bearing.
    const y0=f.low-4,y1=f.level+sill+.11;
    const radius=f.r*.983;
    const rx=radius/(1-f.level/R);
    const xs=[f.x];
    if(Math.abs(f.x)>C/2-rx-1)xs.push(f.x-Math.sign(f.x)*C);
    for(const x of xs){
      // A union of tangent discs reproduces the ellipse without angular
      // catches. Their centres lie along its major axis.
      const e=1-(radius/rx)**2;
      const n=rx-radius<.09?0:4;
      for(let i=-n;i<=n;i++){
        const c=n?i/n:0;
        const hit=barriers.post(x+rx*e*c,f.z,radius*Math.sqrt(1-e*c*c)+.027,y0,y1);
        hit.primarySeat=f.code;
      }
    }
  }
}

