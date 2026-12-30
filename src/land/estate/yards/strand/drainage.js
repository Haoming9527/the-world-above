import {Vector3,Matrix4} from 'three';
import {R,toXYZ} from '../../../../base/space.js';
import {Frame} from '../../../../quay/works.js';
import {apronWidth} from '../../../../fold/landing.js';
import {S,Z} from '../../../../fold/route.js';
import {bents} from './supports.js';
import {pitching,cutting} from './scarp.js';

// Fit each casting to the two local gradients, then bed it against
// the highest point of its footprint. A single level plane over the
// whole cut would put the downhill side well above the soil.
function bedding(height,s,z,yaw,w,d){
  const base=new Frame(s,height(s,z),z,yaw);
  const sample=(frame,u,v)=>{
    const p=frame.intrinsic(u,0,v);
    return height(p.x,p.z)-p.y;
  };
  const a=(sample(base,.5*w,0)-sample(base,-.5*w,0))/w;
  const b=(sample(base,0,.5*d)-sample(base,0,-.5*d))/d;
  const x=new Vector3(1,a,0).normalize(),n=new Vector3(-a,1,-b).normalize();
  const matrix=new Matrix4().makeBasis(x,n,new Vector3().crossVectors(x,n));
  const fit=Frame.matrix(matrix.premultiply(base.mat),yaw);
  let low=0,high=0;
  for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
    const y=sample(fit,i*w*.25,j*d*.25);
    low=Math.min(low,y);high=Math.max(high,y);
  }
  return {f:fit.offset(0,(high+.005)*n.y,0),w,d,warp:high-low,grade:Math.hypot(a,b)};
}

// Intersect the radial through the walker with the inclined top of a
// grate or coping. Bounds and the contact plane share its instance.
export function plateFloor({f,w,d,top}){
  const v=new Vector3(),inverse=f.mat.clone().invert(),e=inverse.elements;
  return (s,z)=>{
    toXYZ(s,0,z,v).applyMatrix4(inverse);
    const sn=-Math.sin(s/R),cs=Math.cos(s/R);
    const h=(top-v.y)/(sn*e[1]+cs*e[5]);
    const x=v.x+h*(sn*e[0]+cs*e[4]),b=v.z+h*(sn*e[2]+cs*e[6]);
    return Math.abs(x)<=.5*w+.001&&Math.abs(b)<=.5*d+.001?h:-Infinity;
  };
}

// The same plates may predate a new service lane or a run of steps.
// A bedding course under a renewed surface has no exposed key. Reject
// the entire stone over its half diagonal, including the bevel.
export function occupied(paving=[],works=[]){
  const bins=[];
  for(const r of paving){
    if(r.kind<=3)bins.push({s:r.s,z:r.z,a:.5*r.w,b:.5*r.d,c:r.c,t:r.si});
  }
  for(const {s,z,width,depth,angle} of works)
    bins.push({s,z,a:width*.5,b:depth*.5,c:Math.cos(angle),t:Math.sin(angle)});
  return (s,z)=>{
    for(const b of bins){
      const x=s-b.s,y=z-b.z;
      if(Math.abs(b.c*x-b.t*y)<b.a+.39&&Math.abs(b.t*x+b.c*y)<b.b+.39)return true;
    }
    return false;
  };
}
export function drainagePlan(height,paving,works){
  const built=occupied(paving,works);
  const plates=[],pipes=[];
  for(const [station,s,z,yaw,side] of bents){
    const base=new Frame(s,height(s,z),z,yaw);
    const u=.786*side,v=1.238*side;
    const drop=base.intrinsic(u,0,v);
    const ground=height(drop.x,drop.z)-drop.y;
    pipes.push({base,station,u,v,ground});
    const centre=base.intrinsic(u,0,v+.425*side);
    let grate;
    for(const width of [.651,.534,.447,.382]){
      grate=bedding(height,centre.x,centre.z,yaw,width,width*.735);
      if(grate.warp<.032)break;
    }
    plates.push({...grate,kind:'grate',top:.018,station});
  }
  // Flanking slot drains return along the actual feathered joint of
  // the bridge. Stop before the narrow tongue meets the cross street.
  for(const side of [-1,1])for(const [start,end] of [[204.67,211.5],[211.5,216],[216,217.82]]){
    const x0=S+side*apronWidth(start),z0=Z(start);
    const dx=S+side*apronWidth(end)-x0,dz=Z(end)-z0;
    const length=Math.hypot(dx,dz),count=Math.ceil(length/.937),yaw=-Math.atan2(dz,dx);
    for(let i=0;i<count;i++){
      const t=(i+.5)/count;
      const x=x0+dx*t-.103*dz*side/length,z=z0+dz*t+.103*dx*side/length;
      const lip=bedding(height,x,z,yaw,length/count-.008,.196);
      plates.push({...lip,kind:'slot',top:.008});
    }
  }
  // Short courses of keyed stone interrupt erosion along the long
  // faces. Stop at the level berms at either end of each course.
  // The first reach is occupied by the service approach.
  for(const [u,v,a,b,w] of pitching.slice(1)){
    const [s,z]=cutting(u,v),[x,y]=cutting(a,b);
    const run=Math.hypot(x-s,y-z),yaw=-Math.atan2(y-z,x-s);
    const count=Math.ceil(run/18),n=Math.floor((w-1.85)/.681);
    for(let j=0;j<count;j++){
      const t=(j+.47)/count;
      for(let k=0;k<n;k++){
        const along=(k+.5-.5*n)*.682;
        const sx=s+(x-s)*t+Math.sin(yaw)*along,sz=z+(y-z)*t+Math.cos(yaw)*along;
        if(built(sx,sz))continue;
        const key=bedding(height,sx,sz,yaw,.313,.682);
        if(key.warp>.039||key.grade<.182)continue;
        plates.push({...key,kind:'key',top:.021});
      }
    }
  }
  return {plates,pipes};
}

export function drainage(app,b,paving,works){
  const {plates,pipes}=drainagePlan(app.land.height,paving,works),m=app.quay.m;
  const iron=0xc5c1b4;
  for(const {base,u,v,ground} of pipes){
    // The standard boot ends 132 mm below pier datum. Extend it only
    // where the downslope has exposed its end. The coupling remains
    // inside the 159 mm collision sleeve of the existing downpipe.
    b.set(base).detail(3);
    if(ground<-.094){
      const bottom=ground-.172;
      b.post(m.steelBlue,u,.5*(bottom-.096),v,.119,-.096-bottom,{seg:12,tone:1.657});
      b.post(m.rail,u,-.117,v,.141,.064,{seg:12,color:iron});
    }
    b.post(m.rail,u,ground-.012,v,.147,.125,{seg:12,color:iron});
  }
  for(const plate of plates){
    const {f,w,d,kind,top}=plate;
    const {x,z}=f.intrinsic(0,0,0),r=.53*Math.hypot(w,d);
    app.ward.access.register(x-r,x+r,z-r,z+r,plateFloor(plate),
      kind==='slot'?'North landing':'Viaduct walk',kind==='key'?'concrete':'metal',1);
    b.set(f).detail(3);
    if(kind==='key'){
      b.box(m.limestone,0,top-.095,0,w,.19,d,{tone:.364+.098*Math.cos(x)});
      continue;
    }
    b.box(m.sable,0,-.062,0,w,.124,d,{tone:.387});
    if(kind==='slot'){
      for(const t of [-1,1])b.box(m.limestone,0,.003,.053*t,w,.01,.087,{tone:.335});
      continue;
    }
    for(const t of [-1,1]){
      b.box(m.rail,0,.009,(d*.5-.017)*t,w,top,.034,{color:iron});
      b.box(m.rail,(w*.5-.017)*t,.009,0,.034,top,d-.068,{color:iron});
    }
    const n=Math.round((w-.068)/.048);
    for(let i=0;i<n;i++)b.box(m.rail,(w-.068)*((i+.5)/n-.5),.009,0,.021,top,d-.069,{color:iron});
  }
}
