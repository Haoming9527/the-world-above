import { Vector3 } from 'three';
import { R, OMEGA, clamp } from '../base/space.js';
import { lowerIndex } from './alignment.js';

// Limits for the autonomous services. The lateral limit is evaluated after
// Coriolis acceleration in the co-rotating frame. Body loading is also checked
// along the trailing and leading ends, rather than at the centre alone.
export const limits = Object.freeze({
  express:50, rim:25, shunt:11, tangential:25,
  longitudinal:0.96, jerk:0.60, lateral:0.68, lateralJerk:0.40,
  profileNormal:0.15
});
const delta = limits.longitudinal * 2 / limits.jerk;
const pad = limits.longitudinal * delta / 4 + 0.015;

function cap(a,b,limit) {
  // Positive root of a v² + b v = limit, stable for small curvature.
  return 2*limit / (b + Math.sqrt(b*b + 4*a*limit));
}

// A local cubic may change curvature rapidly at the end of a bend. Limiting
// only v²/r there would still give a visible snap as the train straightens.
function lateralSpeed(k,c,kp,cp,v) {
  const a=limits.longitudinal;
  const rate = x => ((kp*x+cp)*x+2*a*k)*x + a*c;
  if (rate(v)<=limits.lateralJerk) return v;
  let lo=0,hi=v;
  for (let j=0;j<14;j++) {
    const mid=(lo+hi)*0.5;
    if(rate(mid)>limits.lateralJerk) hi=mid;
    else lo=mid;
  }
  return lo;
}

function sampleLimits(path,start,step,n,half,ceiling) {
  const dir=path.dir;
  const extent=Math.ceil((half+4)/step);
  const count=n+2*extent+1;
  const lateral=new Float64Array(count), coriolis=new Float64Array(count);
  const caps=new Float64Array(count);
  const angular=new Vector3(), k=new Vector3(), a=new Vector3();
  for (let i=0;i<count;i++) {
    const u=start+(i-extent)*step*dir;
    a.copy(path.frame(u-1.5).z);
    k.subVectors(path.frame(u+1.5).z,a).multiplyScalar(1/3);
    const f=path.frame(u), p=f.p, r=Math.hypot(p.x,R-p.y);
    angular.set((R-p.y)/r,p.x/r,0);
    const vs=angular.dot(f.z);
    const gy=(f.y.y*(R-p.y)-f.y.x*p.x)/r;
    // Remove the inherent centripetal term of travel around the habitat
    // before limiting bumps caused by changes of alignment grade.
    const kz=Math.abs(k.dot(f.y)-vs*vs*gy/r);
    lateral[i]=k.dot(f.x);
    coriolis[i]=2*OMEGA*(-f.z.y*f.x.x+f.z.x*f.x.y);
    const raw=Math.min(limits.tangential/Math.abs(vs),
      Math.sqrt(limits.profileNormal/kz),
      cap(Math.abs(lateral[i]),Math.abs(coriolis[i]),limits.lateral));
    caps[i]=Math.min(ceiling+pad,raw);
  }
  for (let i=0;i<count;i++) {
    const a=Math.max(0,i-1), b=Math.min(i+1,count-1);
    const grad=1/((b-a)*step);
    const kp=Math.abs(lateral[b]-lateral[a])*grad;
    const cp=Math.abs(coriolis[b]-coriolis[a])*grad;
    caps[i]=lateralSpeed(Math.abs(lateral[i]),Math.abs(coriolis[i]),kp,cp,caps[i]);
  }
  // Lower the entire train envelope, including a bound on the time-filter
  // displacement and a guard distance at the survey sample cadence.
  const result=new Float64Array(n+1);
  for (let i=0;i<=n;i++) {
    let v=ceiling+pad;
    for (let j=i;j<=i+2*extent;j++) v=Math.min(v,caps[j]);
    result[i]=Math.min(v-pad,ceiling);
    if (!(result[i]>0)) throw Error('Invalid speed envelope near track metre '+(start+i*step*dir));
  }
  return result;
}

const tail=()=>({s:0,v:0,a:0,area:0});

// A forward acceleration and a reverse braking pass bound the speed at each
// chainage sample. The resulting continuous, piecewise linear velocity curve
// is convolved analytically with a box of width 2A/J. This preserves its
// integral exactly and guarantees continuous acceleration and bounded jerk.
export class Run {
  constructor(path,from,to,shunt=false) {
    this.path=path;
    this.start=path.distance(from);
    this.end=path.distance(to);
    this.length=(this.end-this.start)*path.dir;
    this.shunt=shunt;
    this.ceiling=shunt ? limits.shunt : limits[path.line.route];
    const n=Math.ceil(this.length/3.75);
    if (n<2) throw Error('Station order does not match track direction');
    this.ds=this.length/n;
    const v=this.v=sampleLimits(path,this.start,this.ds,n,path.line.closed?27:45,this.ceiling);
    const gain=2*limits.longitudinal*this.ds;
    v[0]=v[n]=0;
    for (let i=1;i<n;i++) v[i]=Math.min(v[i],Math.sqrt(v[i-1]*v[i-1]+gain));
    for (let i=n-1;i>0;i--) v[i]=Math.min(v[i],Math.sqrt(v[i+1]*v[i+1]+gain));

    this.t=new Float64Array(n+1);
    this.area=new Float64Array(n+1);
    this.a=new Float64Array(n);
    for (let i=0;i<n;i++) {
      const dt=2*this.ds/(v[i]+v[i+1]);
      this.a[i]=(v[i+1]-v[i])/dt;
      this.t[i+1]=this.t[i]+dt;
      this.area[i+1]=this.area[i]+dt*(i*this.ds+dt*(v[i]/2+this.a[i]*dt/6));
    }
    this.rawDuration=this.t[n];
    this.duration=this.rawDuration+delta;
    this.left=tail();
    this.right=tail();
  }
  raw(t,out) {
    if (t<=0) {
      out.s=out.v=out.a=out.area=0;
    } else if (t>=this.rawDuration) {
      out.s=this.length;
      out.v=out.a=0;
      out.area=this.area[this.area.length-1]+(t-this.rawDuration)*this.length;
    } else {
      const i=lowerIndex(this.t,t), u=t-this.t[i];
      out.a=this.a[i];
      out.v=this.v[i]+u*out.a;
      out.s=i*this.ds+u*(this.v[i]+u*out.a/2);
      out.area=this.area[i]+u*(i*this.ds+u*(this.v[i]/2+u*out.a/6));
    }
  }
  at(seconds,out={}) {
    if (seconds<=0 || seconds>=this.duration) {
      out.distance=seconds<=0 ? 0 : this.length;
      out.speed=out.acceleration=out.jerk=0;
      out.u=seconds<=0 ? this.start : this.end;
      return out;
    }
    const l=this.left, r=this.right;
    this.raw(seconds-delta,l);
    this.raw(seconds,r);
    out.distance=clamp((r.area-l.area)/delta,0,this.length);
    out.speed=Math.max(0,(r.s-l.s)/delta);
    out.acceleration=(r.v-l.v)/delta;
    out.jerk=(r.a-l.a)/delta;
    out.u=this.start+this.path.dir*out.distance;
    return out;
  }
}
