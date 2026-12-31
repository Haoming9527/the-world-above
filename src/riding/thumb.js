import {Quaternion,Vector3} from 'three';
import {smooth} from '../base/space.js';
import {spindle,paddle,face,stroke} from './bell.js';
import {fitSeams} from './seams.js';

// Wrist movement along and about the grip. These are also the transforms
// used by the arm solver, before steering, leaning and road camber.
export const rollGrip=t=>.061+.104*t;
export const slide=t=>-.003-.011*t;

// The rider has a single palm bone. Prepare just the mobile part of the
// left mitt in its bind space. Cockpit and chase use the same attributes.
export function* fitThumb(attrs,index,origin,inv,lateral,across,up,forward){
  const {position,finish,lids,blend,ids}=attrs;
  const entries=[],ranges=[];
  const local=(x,y,z)=>across.clone().multiplyScalar(x).addScaledVector(up,y).addScaledVector(forward,z);
  const rest=origin.clone().applyQuaternion(inv);
  const knuckle=local(.045,-.008,-.052).add(rest);
  const extension=local(-.006,.003,-.004);
  const lift=local(.125,-.085,-.487),angle=lift.length();
  lift.normalize();
  // Express the actual bell axle in the extended palm. Once the pad is
  // touched, the thumb follows its arc exactly, even at steering lock.
  const unroll=new Quaternion().setFromAxisAngle(lateral,-rollGrip(1));
  const toPalm=({x,y,z})=>new Vector3(-x-.218,y-1.083,.223-z)
    .addScaledVector(lateral,-slide(1)).applyQuaternion(unroll).add(origin).applyQuaternion(inv);
  const pivot=toPalm(spindle),pad=toPalm(new Vector3(...paddle));
  const inward=new Vector3(face.x,-face.y,face.z).applyQuaternion(unroll).applyQuaternion(inv);
  const axis=new Vector3(0,1,0).applyQuaternion(unroll).applyQuaternion(inv);
  function compression(point,w,x){
    // Measure the fully extended pad once. The paddle and the extended
    // thumb share a pivot, so the pressure field travels with the lever.
    const delta=point.clone().sub(knuckle).applyAxisAngle(lift,angle*w)
      .add(knuckle).addScaledVector(extension,w).sub(pad);
    const d=-delta.dot(inward);
    const radius=delta.addScaledVector(inward,d).length();
    if(radius>.022||d<0||d>.025)return;
    const edge=1-smooth(.008,.014,radius);
    const travel=.00274;
    const advance=travel*(1-smooth(.009,.022,radius))*(1-smooth(.015,.025,d))*(1-smooth(46,50,x));
    if(!advance)return;
    // Flatten against the knurl, and let the tissue outside it expand.
    // Retain some thickness between adjacent layers of the pad. A
    // hard planar clamp folds triangles just behind the contact patch.
    const gap=d-.00423;
    const relief=.056*Math.max(0,gap)+.343*Math.max(0,gap-.0015);
    const yieldAtFace=Math.max(0,advance-gap+relief)*edge;
    const press=delta.multiplyScalar(.166*advance/travel*(1-smooth(.006,.012,d)))
      .addScaledVector(inward,advance-yieldAtFace);
    const release=Math.max(smooth(.012,.021,radius),smooth(.012,.023,d));
    return {press,flatten:Math.min(.94,.88*yieldAtFace/travel),release};
  }
  for(let i=0;i<position.count;i++){
    if(i%8192===0)yield;
    if(finish.getX(i)!==13||position.getX(i)<0)continue;
    const y=lids.getZ(i)-256,z=lids.getY(i)-4,x=lids.getX(i)+74-.44*z;
    // In the flat pattern the thumb lies beside the middle finger.
    // After curling, its tip is at the lock ring. Distribute the bend
    // across that fitted distance to avoid folding the finger web over.
    const point=new Vector3().fromBufferAttribute(position,i);
    const axial=point.dot(across)-rest.dot(across);
    const weight=(1-smooth(.016,.047,axial))*(1-smooth(-23,16,y))*
      (1-smooth(-19,-11,z))*smooth(-73,-47,z);
    // The index finger pivots at the knuckle. Its distal pads stay on
    // the brake when the rest of the hand slides along the leather.
    const stay=(1-smooth(25,54,x))*smooth(.002,.063,point.dot(forward)-rest.dot(forward));
    // As the thumb opens, stretch the gusset and draw a fold through
    // the knit towards the thumb web. Ease to zero before the grip pads.
    // Carry the whole vent along before the pull tails off at the
    // outside of the hand. A gradient inside the vent stretches its rim.
    const tug=smooth(-7,20,y)*smooth(-113,-85,z)*(1-smooth(-36,-10,z))*
      smooth(37,54,x)*(1-smooth(101,138,x));
    const flex=smooth(-116,-84,z)*(1-smooth(-45,-26,z))*smooth(-46,-23,y)*
      smooth(21,36,x)*(1-smooth(122,144,x));
    if(!weight&&!stay&&!tug&&!flex)continue;
    let pull,tilt,pucker;
    if(tug){
      // Two bias folds fan out from the thumb opening. Their radii
      // grow as they run out towards the seam at the heel of the hand.
      const a=(z+73+.61*(x-73))/7.1,b=(z+65+.38*(x-73))/8.3;
      const valley=.00214*Math.exp(-a*a),ridge=.00164*Math.exp(-b*b);
      const va=2*valley*a/.0071,rb=2*ridge*b/.0083;
      pull=local(-.0058*tug,.0004*tug,.00466*tug)
        .addScaledVector(new Vector3().fromBufferAttribute(attrs.normal,i),(ridge-valley)*tug);
      tilt=local((.38*rb-.61*va)*tug,0,(rb-va)*tug);
      // The thumb web pushes the leather under the fixed strap. As
      // the paddle loads, a single fold closes against the gusset and
      // dies out before the vent. Keep the gripping surfaces at rest.
      const active=tug*smooth(1,21,y)*(1-smooth(77,94,x));
      if(active){
        const d=(z+67+.36*(x-57)+.12*(y-24))/7.3;
        const low=.00138*active*Math.exp(-d*d);
        const high=.00109*active*Math.exp(-((d+1.34)**2));
        if(high+low>.000005){
          const slope=2*(high*(d+1.34)-low*d)/.0073;
          pucker={depth:high-low,tilt:local(.36*slope,.12*slope,slope)};
        }
      }
      // Abducting the thumb pulls across the first dorsal interosseous.
      // The loose gusset seats in its hollow between the metacarpals.
      // The adjacent material has to go somewhere: it rolls over the
      // edge of the strap, leaving a short diagonal ridge at its base.
      const seat=smooth(11,33,y)*(1-smooth(51,64,y))*tug;
      if(seat){
        const g=(x-68+.35*(y-38)-.18*(z+72))/10.3,h=(z+77+.26*(x-68))/12.6;
        const hollow=.00306*seat*Math.exp(-g*g-h*h);
        const roll=.00173*seat*Math.exp(-((g-1.39)**2)-1.24*h*h);
        const acrossSlope=2*(roll*(g-1.39)-hollow*g)/.0103;
        const alongSlope=2*(1.24*roll-hollow)*h/.0126;
        pull.addScaledVector(new Vector3().fromBufferAttribute(attrs.normal,i),roll-hollow);
        tilt.add(local(acrossSlope+.26*alongSlope,.35*acrossSlope,alongSlope-.18*acrossSlope));
      }
    }
    const brake=stay&&blend.getX(i)===1?new Vector3(ids.getY(i)-128,
      ids.getZ(i)-128,ids.getW(i)-128).multiplyScalar(1/6000):null;
    const radius=Math.hypot(point.dot(up)-rest.dot(up),point.dot(forward)-rest.dot(forward));
    const load=weight?compression(point,weight,x):null;
    const give=flex*smooth(.022,.033,radius)*(load?.release??1);
    entries.push({i,weight,stay,brake,point,pull,tilt,pucker,give,load,
      normal:new Vector3().fromBufferAttribute(attrs.normal,i)});
    const range=ranges.at(-1);
    if(!range||i-range.end>64)ranges.push({start:i,end:i+1});
    else range.end=i+1;
  }
  const p=new Vector3(),n=new Vector3(),radial=new Vector3(),q=new Quaternion();
  function pose(reach,turn,braking){
    for(const e of entries){
      const w=reach*e.weight;
      p.copy(e.point);n.copy(e.normal);
      if(w){
        q.setFromAxisAngle(lift,angle*w);
        p.sub(knuckle).applyQuaternion(q).add(knuckle).addScaledVector(extension,w);
        n.applyQuaternion(q);
        if(turn){
          if(e.load){
            const pressure=-turn/stroke;
            p.addScaledVector(e.load.press,pressure);
            n.lerp(inward,e.load.flatten*pressure).normalize();
          }
          q.setFromAxisAngle(axis,turn*e.weight);
          p.sub(pivot).applyQuaternion(q).add(pivot);
          n.applyQuaternion(q);
          // The underside can roll back against the tapered lock ring.
          // Keep the skin outside its cone without moving the rigid mitt.
          const t=radial.subVectors(p,rest).dot(across),x=t+slide(reach);
          if(x>-.019&&x<.011){
            const radius=radial.addScaledVector(across,-t).length();
            const lip=.018-.001*(x+.019)/.0298;
            if(radius<lip&&radius>.001)p.addScaledVector(radial,lip/radius-1);
          }
        }
      }else if(e.stay&&reach){
        const t=reach*e.stay;
        q.setFromAxisAngle(across,rollGrip(0)-rollGrip(t));
        if(e.brake)p.addScaledVector(e.brake,braking);
        p.sub(rest).applyQuaternion(q).add(rest).addScaledVector(across,slide(0)-slide(t));
        if(e.brake)p.addScaledVector(e.brake,-braking);
        n.applyQuaternion(q);
      }
      if(e.pull&&reach){
        p.addScaledVector(e.pull,reach);
        n.addScaledVector(e.tilt,reach).normalize();
        if(e.pucker){
          const compression=.34*reach-.66*turn/stroke;
          p.addScaledVector(e.normal,e.pucker.depth*compression);
          n.addScaledVector(e.pucker.tilt,compression).normalize();
        }
      }
      if(e.ease&&reach){
        const force=-turn/stroke;
        p.addScaledVector(e.ease,reach-force).addScaledVector(e.press,force);
        n.addScaledVector(e.lift,reach-force).addScaledVector(e.bend,force).normalize();
      }
      position.setXYZ(e.i,p.x,p.y,p.z);
      attrs.normal.setXYZ(e.i,n.x,n.y,n.z);
    }
  }
  yield* fitSeams(position,index,lids,entries,pose,stroke);
  let previous=0,pressed=0,pull=0;
  return function articulate({reach,turn},braking){
    if(reach===previous&&turn===pressed&&(!reach||pull===braking))return;
    previous=reach;pressed=turn;pull=braking;
    pose(reach,turn,braking);
    for(const a of [position,attrs.normal]){
      a.clearUpdateRanges();
      for(const {start,end} of ranges)a.addUpdateRange(start*3,(end-start)*3);
      a.needsUpdate=true;
    }
  };
}
