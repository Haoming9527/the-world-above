import * as T from 'three';
import {L,R,TAU,X,Z} from '../base/space.js';
import {DAWN,aperture} from '../base/day.js';
import {P,Yard,rotate,wheelPoint as wp} from './alloy.js';

// Full circumference in metres for the alloy shader's panel seams. The
// deep web carries the split knees. Narrower lips protect the guide shoes.
function channel(){
  const profile=[
    [151,-29],[151,-26],[150,-25],[145,-25],[145,-24],[144,-23],
    [144,-10],[145,-9],[150,-9],[151,-8],[151,-5],[150,-4],
    [127,-4],[126,-5],[126,-9],[128,-11],[128,-24],[126,-25],
    [126,-29],[127,-30],[132,-30],[133,-29],[133,-28],[142,-28],
    [142,-29],[143,-30],[150,-30],[151,-29]
  ];
  const g=new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),96);
  const uv=g.attributes.uv;
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*865,uv.getY(i)*104);
  return g;
}

// The 70° spoke would pass through the optical port. Spread the load around
// the throat and bring two ties back to the bearing face. The pressure
// membrane itself stays unbroken behind the collector.
export function opticalPort(frame,side,shell,parent,rig){
  const yard=new Yard('Sunline • pressure port');
  const far=new Yard('Sunline • distant port');
  const center=aperture(side<0?DAWN:24-DAWN);
  center.y+=37;
  const axis=-side*70*TAU/360;
  const depth=h=>side*(L/2+h);
  const edge=(r,a,h)=>wp(r,a,depth(h));
  const port=(r,a,h)=>new T.Vector3(center.x+r*Math.sin(a),center.y-r*Math.cos(a),depth(h));
  const unit=new T.Vector3(1,1,1);
  // Replace ten bays of the 240-bay ring. The untouched arcs retain
  // their original joints all the way around the cylinder.
  const mid=-side*47,cut=5;
  const half=s=>(mid+s*cut)*TAU/240;
  for(const [r,w,h,c] of [[1820,31,-48,P.steel],[1850,6,-64,P.lip]]){
    const n=240-2*cut;
    frame.batch('bypass'+r,()=>new T.TorusGeometry(r,w,7,n,n*TAU/240),
      edge(0,0,h),unit,rotate(half(1)-TAU/4),c);
    for(const s of [-1,1]){
      const a=half(s);
      const end=edge(r,a,h);
      const t=Math.atan2(end.x-center.x,center.y-end.y);
      yard.rod(edge(r,a+s*9/r,h),edge(r,a-s*12/r,h),w*1.13,P.dark,2,16);
      far.rod(edge(r,a+s*9/r,h),edge(r,a-s*12/r,h),w*1.13,P.dark,2,24);
      for(const k of [-1,1]){
        const fork=port(138,t+.32*k,-17);
        frame.rod(end,fork,w*.61,c);
        if(w>10)frame.rod(end,port(138,t+.32*k,33),6.8,P.cable);
      }
    }
  }
  // From the rim the whole throat fits inside a few dozen pixels. Use
  // one low section and retain the absorber, feet and load-bearing webs.
  const low=[[151,-30],[151,-4],[149,42],[127,42],[126,-30],[151,-30]];
  far.batch('rim',()=>new T.LatheGeometry(low.map(([r,h])=>new T.Vector2(r,h)),32),
    port(0,0,0),unit,rotate(side*TAU/4,X),P.steel);
  far.rod(port(0,0,126),port(0,0,55),115,P.glass,1,24);
  yard.batch('port channel',channel,port(0,0,0),unit,rotate(side*TAU/4,X),P.steel);
  for(const [r,w,h,c] of [[138,11,33,P.zinc],[137.5,2.3,-29,P.dark],[129,1.18,-30,P.warm]]){
    yard.batch('port'+w,()=>new T.TorusGeometry(r,w,9,96),port(0,0,h),unit,rotate(0),c);
  }
  for(let i=0;i<24;i++){
    const a=i*TAU/24,orient=rotate(a);
    const p=port(138,a,-13),q=port(138,a,33);
    yard.rod(p,q,5.4,P.steel,0,8);
    yard.rod(p,port(138,a+TAU/24,33),2.4,P.cable,0,6);
    // Seat each spreader on the actual local depth and slope of the
    // pressure dome. Bearings at the high side are several metres longer.
    const radius=Math.hypot(q.x,R-q.y);
    const j=shell.findIndex(([r])=>r>=radius);
    const [r0,h0]=shell[j-1],[r1,h1]=shell[j];
    const slope=(h1-h0)/(r1-r0),h=h0+(radius-r0)*slope;
    const normal=new T.Vector3(q.x*slope/radius,(q.y-R)*slope/radius,-side).normalize();
    const foot=port(138,a,h).addScaledVector(normal,1.2);
    const base=new T.Quaternion().setFromUnitVectors(Z,normal).multiply(orient);
    frame.box(foot,27,25,6.2,base,P.dark,2);
    frame.rod(q,port(138,a,h),7.2,P.cable,2);
    yard.rod(port(138,a,h-10),port(138,a,h-1),10.21,P.zinc,0,12);
    yard.rod(port(138,a,43),port(138,a,47),8.01,P.lip,0,12);
    // Clamps bridge the slot in the outer flange. Every sixth carries a
    // passage lamp and a deeper maintenance cradle.
    const service=i%6===0;
    yard.box(port(138,a,-31),service?16:7,22,3.6,orient,P.cable);
    yard.box(port(138,a,-33),service?13:5,18,1.54,orient,service?P.warm:P.zinc,2);
    for(const r of [131.5,144.5])yard.rod(port(r,a,-33),port(r,a,-34.8),1.28,P.lip);
    if(service){
      yard.box(port(154,a,-14),15,13,27,orient,P.dark,2);
      yard.box(port(154,a,-28),13,9,2.7,orient,P.warm);
      yard.box(port(154,a,-29.5),9,2.5,1.1,orient,P.light,4);
    }
  }
  for(const s of [-1,1]){
    const tail=edge(354,axis,-63);
    const t=Math.atan2(tail.x-center.x,center.y-tail.y);
    const head=port(138,t+s*.38,-17);
    frame.rod(head,tail,2.1,P.cable);
    yard.rod(head,head.clone().lerp(tail,.021),4.25,P.warm,0,8);
  }
  // Stepped absorber and coated first stage behind the largest image.
  yard.rod(port(0,0,126),port(0,0,62),115,P.dark,2,48);
  yard.rod(port(0,0,67),port(0,0,59),106,P.warm,0,48);
  yard.rod(port(0,0,64),port(0,0,57),99,P.cable,0,48);
  for(let j=-4;j<=4;j++){
    const span=2*Math.sqrt(93*93-(j*19)**2);
    const p=port(0,0,55);p.y+=j*19;
    yard.box(p,span,15,3,rotate(.17,X),P.glass,1);
  }
  const close=yard.finish(parent,rig),distant=far.finish(parent,rig);
  distant.visible=false;
  return (eye,focal)=>{
    const range=focal*(close.visible?4.05:3.6);
    close.visible=eye.distanceToSquared(center)<range*range;
    distant.visible=!close.visible;
  };
}
