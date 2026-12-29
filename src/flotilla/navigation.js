// All navigation is in metres on the cylindrical water chart (s,z).
// Only the final vessel transform and the passenger frame are in XYZ.
import { CatmullRomCurve3, Quaternion, Vector3 } from 'three';
import { clamp, mix, mod, smooth, WATER, R, X,Y,Z, toXYZ, toSHZ, groundQuat } from '../base/space.js';

export const quay = {s:13, z:-145.15, edge:-141, deck:1, gap:.4};
export const intake = {s:-114, z:-146.45};
export const express = {kind:'express', length:23.6, beam:7.5, draft:.95, airDraft:4.4, demiOffset:2.55, demiBeam:2.036, entrance:6.34};
export const tender = {kind:'tender', length:11.5, beam:4.3, draft:1.05, airDraft:4.48};
export const step = {h:1.021,z:3.536,half:.775,run:.846};
export const doorwayTravel = {out:.179,along:.764};
const end=new Vector3();

// A free hinge bears on the lower of the two contact shoes when boarding.
// Correct the incidence as the deck heaves. The actuator lifts it outside
// the locked rail before the lateral thrusters come on.
export function stepAngle(hull,fold){
  if(fold>=1)return Math.PI*.5;
  let beta=0;
  for(let i=0;i<2;i++){
    let delta=-Infinity;
    const y=step.h+step.run*Math.sin(beta),z=step.z+step.run*Math.cos(beta);
    for(let x=-step.half;x<=step.half;x+=2*step.half){
      end.set(x,y,z).applyMatrix4(hull);
      delta=Math.max(delta,WATER+quay.deck-toSHZ(end,end).y);
    }
    beta+=delta/step.run;
  }
  return mix(beta,Math.PI*.5,fold);
}
const tmpQ=new Quaternion();
export function placeHull(v,object,time,seed){
  const phase=seed*2.088;
  const chop=Math.sin(1.621*time+phase)+.47*Math.sin(2.73*time+phase*1.35);
  const load=Math.min(1,v.speed/12.4);
  const heave=.008*chop+.023*load*load;
  const roll=.0019*Math.cos(time*1.51+phase)-.018*v.lateral;
  const pitch=.00074*Math.sin(time*1.897+phase)+.004*load*load;
  toXYZ(v.s,WATER+heave,v.z,object.position);
  const q=groundQuat(v.s,object.quaternion);
  q.multiply(tmpQ.setFromAxisAngle(Y,-v.yaw));
  q.multiply(tmpQ.setFromAxisAngle(X,roll));
  q.multiply(tmpQ.setFromAxisAngle(Z,pitch));
  object.updateMatrixWorld(true);
}

export const boardingWalk=new CatmullRomCurve3([
  [0,5.25],[0,4.15],[0,3.61],[.058,3.232],[.382,2.973],[1.12,2.959],
  [5.47,2.959],[6.649,2.887],[7.372,2.601],[8.124,1.714],[8.554,.553]
].map(([x,z])=>new Vector3(x,2.62,z)));
const tau = Math.PI*2;
const turnAngle = a => mod(a+Math.PI, tau)-Math.PI;
const arcScale = (R-WATER)/R;
const separation = (a,b) => Math.hypot((a[0]-b[0])*arcScale,a[1]-b[1]);

// Throw the azimuth drives briefly athwartships at the floating landing.
// No forward thrust until the fenders have completely cleared the pontoon.
const standOff=3.25, sideTime=9.6, gateTime=4.5, begin=sideTime+gateTime;
function shift(u){
  return u*u*u*(10+u*(6*u-15));
}

// Position displaced from the fairway, positive to starboard. Use the
// tangent on both sides of the survey station to avoid a discontinuous
// change of heading when crossing onto the next sounding.
function station(river,i,step,offset){
  const a=river[i-step],b=river[i+step],p=river[i];
  const ds=(b[0]-a[0])*arcScale,dz=b[1]-a[1],k=offset/Math.hypot(ds,dz);
  return [p[0]-dz*k/arcScale,p[1]+ds*k];
}

// Ease the helm before and after a bend. The middle of the turn has
// constant curvature. Reflection symmetry fixes the bearing of its chord.
function sweep(path,end,angle){
  const origin=path.at(-1);
  const dx=(end[0]-origin[0])*arcScale,dz=end[1]-origin[1];
  const heading=Math.atan2(dz,dx)-angle*.5;
  const length=Math.hypot(dx,dz);
  const count=2*Math.ceil(length*.35);
  const ramp=.2;
  const helm=t=>t<ramp?t*t/(2*ramp*(1-ramp)):(t-ramp*.5)/(1-ramp);
  let s=0,z=0;
  const delta=[];
  for(let i=0;i<count;i++){
    const t=(i+.5)/count;
    const yaw=heading+angle*(t<.5?helm(t):1-helm(1-t));
    s+=Math.cos(yaw);
    z+=Math.sin(yaw);
    delta.push([s,z]);
  }
  const factor=length/Math.hypot(s,z);
  for(const [a,b] of delta)path.push([origin[0]+a*factor/arcScale,origin[1]+b*factor]);
  path[path.length-1]=end;
}

// Subdivide the measured stations by cubic Hermite interpolation. Tangents
// use true interval lengths so a short transition onto a turn cannot kink.
function resample(path,closed){
  const last=path.length-1, sample=[];
  const tangent=path.map((point,i)=>{
    const p=path[closed?mod(i-1,last):Math.max(0,i-1)];
    const q=path[closed?mod(i+1,last):Math.min(last,i+1)];
    const d=separation(p,point)+separation(q,point);
    return [(q[0]-p[0])/d,(q[1]-p[1])/d];
  });
  let dist=0,prev=null;
  for(let i=0;i<last;i++){
    const a=path[i],b=path[i+1],d=separation(a,b);
    const count=Math.ceil(d/1.5);
    const interpolate=(k,t)=>mix(a[k],b[k],t*t*(3-2*t))+
      t*(1-t)*d*((1-t)*tangent[i][k]-t*tangent[i+1][k]);
    for(let j=0;j<count;j++){
      const t=j/count;
      const p=[interpolate(0,t),interpolate(1,t)];
      if(prev)dist+=separation(p,prev);
      sample.push({s:p[0],z:p[1],dist,node:i});
      prev=p;
    }
  }
  sample.push({s:path[last][0],z:path[last][1],dist:dist+separation(prev,path[last]),node:last});
  return sample;
}

function timetable(path,closed,cruise,accel=.49,lateral=.50){
  const nodes=resample(path,closed);
  const n=nodes.length-1,length=nodes[n].dist;
  const at=i=>nodes[closed?mod(i,n):clamp(i,0,n)];
  const arc=i=>closed?at(i).dist+Math.floor(i/n)*length:at(i).dist;
  for(let i=0;i<=n;i++){
    const a=at(i-2),b=at(i+2);
    nodes[i].yaw=Math.atan2(b.z-a.z,(b.s-a.s)*arcScale);
  }
  for(let i=0;i<=n;i++){
    const k=turnAngle(at(i+3).yaw-at(i-3).yaw)/(arc(i+3)-arc(i-3));
    const a=nodes[i];
    a.curvature=k;
    a.v2=Math.min(cruise*cruise,lateral/Math.max(.00001,Math.abs(k)));
    if(!closed){
      const d=Math.min(a.dist,length-a.dist);
      a.v2=Math.min(a.v2,2*.26*d,2.45**2+.43*Math.max(0,d-16));
    }
  }
  // Reach the next bend without exceeding the longitudinal acceleration
  // limit. The backwards pass performs braking ahead of the bend.
  for(let pass=0;pass<(closed?2:1);pass++){
    if(closed)nodes[0].v2=nodes[n].v2=Math.min(nodes[0].v2,nodes[n].v2);
    for(let i=1;i<=n;i++){
      const b=nodes[i-1],a=nodes[i];
      a.v2=Math.min(a.v2,b.v2+2*accel*(a.dist-b.dist));
    }
    for(let i=n-1;i>=0;i--){
      const b=nodes[i+1],a=nodes[i];
      a.v2=Math.min(a.v2,b.v2+2*accel*(b.dist-a.dist));
    }
  }
  let duration=0;
  for(let i=0;i<=n;i++){
    const a=nodes[i],b=nodes[i-1];
    a.speed=Math.sqrt(a.v2);
    if(b)duration+=2*(a.dist-b.dist)/(a.speed+b.speed);
    a.time=duration;
  }
  function sample(seconds,out={}){
    const time=closed?mod(seconds,duration):clamp(seconds,0,duration);
    let i=0,j=n;
    while(j-i>1){
      const k=(i+j)>>1;
      if(nodes[k].time<=time)i=k;
      else j=k;
    }
    const a=nodes[i],b=nodes[j],dt=time-a.time;
    const speed=mix(a.speed,b.speed,dt/(b.time-a.time));
    const d=.5*(speed+a.speed)*dt;
    const t=d/(b.dist-a.dist);
    const yaw=a.yaw+turnAngle(b.yaw-a.yaw)*t;
    out.s=mix(a.s,b.s,t);
    out.z=mix(a.z,b.z,t);
    out.yaw=yaw;
    out.ds=speed*Math.cos(yaw)/arcScale;
    out.dz=speed*Math.sin(yaw);
    out.speed=speed;
    out.lateral=speed*speed*mix(a.curvature,b.curvature,t);
    out.distance=a.dist+d;
    return out;
  }
  return {length,duration,sample,nodes};
}

// The express uses the two 7 m offset lanes at both low crossings and a
// broad turning basin beyond the main bend. Local traffic keeps to other
// reaches and the service lanes outside the express turning envelope.
export function expressRoute(river){
  const first=986,last=898;
  const off=i=>7+23*smooth(last+13,last,i);
  const point=(i,sign)=>station(river,i,-1,off(i)*sign);
  const [s,z]=[quay.s,quay.z-standOff];
  const path=[[s,z],[s+2,z]];
  sweep(path,[41,z-26],-Math.PI*.5);
  path.push([41,-199]);
  sweep(path,[67,-225],Math.PI*.5);
  for(let i=first;i>=last;i--)path.push(point(i,1));
  const a=path.length-1;
  sweep(path,point(last,-1),-Math.PI);
  const b=path.length-1;
  for(let i=last+1;i<=993;i++)path.push(point(i,-1));
  sweep(path,[river[993][0],z],-Math.PI);
  path.push([s,z]);
  const course=timetable(path,false,12.4,.54,.52);
  const turnStart=course.nodes.find(p=>p.node===a).time+begin;
  const turnEnd=course.nodes.find(p=>p.node===b).time+begin;
  const duration=course.duration+2*begin;
  const length=course.length+2*standOff;
  function sample(seconds,out={}){
    const t=clamp(seconds,0,duration),left=duration-t;
    out.state=t<gateTime?'closing':t<turnStart?'outbound':t<turnEnd?'turning':
      left>gateTime?'inbound':left>0?'opening':'arrived';
    out.gate=smooth(.1,2.1,Math.min(t,left));
    out.ramp=smooth(2,4.25,Math.min(t,left));
    out.progress=t/duration;
    out.remaining=left;
    if(t<begin||left<begin){
      const u=clamp((Math.min(t,left)-gateTime)/sideTime,0,1);
      out.s=s;
      out.z=quay.z-standOff*shift(u);
      out.yaw=out.ds=out.dz=out.lateral=0;
      out.speed=standOff*30*(u*(1-u))**2/sideTime;
      out.distance=t<begin?quay.z-out.z:length-(quay.z-out.z);
    }else{
      course.sample(t-begin,out);
      out.distance+=standOff;
    }
    return out;
  }
  return {length,duration,sample,turnStart,turnEnd,nodes:course.nodes};
}

function service(river,start,end,lane,width,speed){
  const step=Math.sign(end-start);
  const point=(i,k)=>station(river,i,step,lane(i)+k*width(i));
  const path=[];
  for(let i=start;i!==end;i+=step)path.push(point(i,-1));
  path.push(point(end,-1));
  sweep(path,point(end,1),Math.PI);
  for(let i=end-step;i!==start;i-=step)path.push(point(i,1));
  path.push(point(start,1));
  sweep(path,path[0],Math.PI);
  return timetable(path,true,speed,.47,.52);
}

export function navigation(river){
  const ride=expressRoute(river);
  const west=service(river,988,1046,
    i=>56*smooth(1026,1000,i),
    i=>18+6*smooth(1005,1028,i),8.9);
  const east=service(river,951,779,
    i=>(53+19*smooth(924,912,i))*smooth(867,892,i),
    i=>17-2.25*smooth(924,912,i)+13.25*smooth(889,868,i),10.5);
  return {ride,west,east};
}
