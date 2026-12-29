import { Vector3 } from 'three';
import { smooth } from '../base/space.js';

// For a circular aperture the hemisphere still occupied by daylight is
// proportional to 1 - d / sqrt(d² + r²). The equivalent radius follows the
// actual crown and spring. Keep a continuous transition through both mouths
// and leave overflying cameras and the open ground entirely outdoors.
const apertureSquared=(2*5.74*2.11+.5*Math.PI*5.74*4.56)/Math.PI;
export function boreExposure(portals,observer){
  const {x,y,z:d}=observer;
  if(Math.abs(x)>5.74||y<-.44)return 0;
  const roof=2.11+4.56*Math.sqrt(1-(x/5.74)**2);
  if(y>roof)return 0;
  for(const t of portals.bores){
    const depth=Math.min(d-t.start,t.end-d);
    if(depth<=-13)continue;
    const solid=.5+.5*depth/Math.sqrt(depth*depth+apertureSquared);
    return solid*smooth(-13,-5,depth)+(1-solid)*smooth(10,22,depth);
  }
  return 0;
}

// A straight optical path to a portal must pass through every intervening
// transverse section. Project an *oversized* section on two angular axes and
// intersect the resulting intervals. If either interval becomes empty, that
// portal is occluded for all viewing directions. An inconclusive test keeps
// the exterior visible. No camera forward vector or field of view is needed.
const sides=[-5.97,5.97],heights=[-1.02,7.07];
export function boreWindow(portals){
  const {line}=portals;
  const axis=new Vector3(),normal=new Vector3(),side=new Vector3();
  const ray=new Vector3(),delta=new Vector3();
  const span={start:0,end:0};
  function horizon(eye,d,sign,limit){
    let minX=-Infinity,maxX=Infinity,minY=-Infinity,maxY=Infinity;
    for(let r=17;r<limit;r+=12){
      const f=line.frame(d+r*sign);
      delta.subVectors(f.p,eye);
      let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;
      for(const x of sides)for(const y of heights) {
        ray.copy(delta).addScaledVector(f.x,x).addScaledVector(f.y,y);
        const depth=sign*ray.dot(axis);
        if(depth<5)return Infinity;
        const u=ray.dot(side)/depth,v=ray.dot(normal)/depth;
        x0=Math.min(x0,u);x1=Math.max(x1,u);
        y0=Math.min(y0,v);y1=Math.max(y1,v);
      }
      minX=Math.max(minX,x0);maxX=Math.min(maxX,x1);
      minY=Math.max(minY,y0);maxY=Math.min(maxY,y1);
      if(minX>maxX+.003||minY>maxY+.003)return r+8;
    }
    return Infinity;
  }
  return function visibleInterval(eye,d){
    const bore=portals.bores.find(b=>d>b.start+25&&d<b.end-25);
    if(!bore)return null;
    const frame=line.frame(d);
    delta.subVectors(eye,frame.p);
    const x=Math.abs(delta.dot(frame.x)),y=delta.dot(frame.y);
    // A free-flight camera can occupy the same plan coordinate above the
    // mountain, below the floor, or in the soil alongside the bore.
    if(Math.abs(delta.dot(frame.z))>1||x>5.27||y<(x>3.72?.58:.087))return null;
    const roof=2.11+4.56*Math.sqrt(1-(x/5.74)**2);
    if(y>roof-.35)return null;
    axis.copy(frame.z);side.copy(frame.x);normal.copy(frame.y);
    const front=horizon(eye,d,1,Math.min(757,bore.end-d-9));
    if(!Number.isFinite(front))return null;
    const back=horizon(eye,d,-1,Math.min(757,d-bore.start-9));
    if(!Number.isFinite(back))return null;
    span.start=d-back;span.end=d+front;
    return span;
  };
}
