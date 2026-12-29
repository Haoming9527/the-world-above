import { Matrix4, Vector3 } from 'three';
import { R, toXYZ, mod, clamp } from '../base/space.js';

export const TRACK = 2.15, SHUNT = 280;
const abscissa = [0.5, 0.23076534494715845, 0.7692346550528415,
                   0.046910077030668, 0.953089922969332];
const weight = [0.28444444444444444, 0.23931433524968324, 0.23931433524968324,
                0.11846344252809454, 0.11846344252809454];

export function lowerIndex(knots, x) {
  let lo = 0, hi = knots.length - 1;
  while (lo + 1 < hi) {
    const i = (lo + hi) >> 1;
    if (knots[i] <= x) lo = i;
    else hi = i;
  }
  return lo;
}

// Solve the non-uniform cubic spline in XYZ. The tri-diagonal system has
// off-diagonal absolute row sum 1/2 after normalization, so this also solves
// the periodic seam to double precision without an exceptional boundary case.
function coefficients(points, chord, closed) {
  const n = chord.length;
  const count = closed ? n : n + 1;
  const raw = new Float64Array(3 * count);
  for (let i = closed ? 0 : 1; i < n; i++) {
    const prev = i ? i - 1 : n - 1, l = chord[prev], r = chord[i];
    for (let j = 0; j < 3; j++) {
      const a = points[prev].getComponent(j), b = points[i].getComponent(j);
      const c = points[i+1].getComponent(j);
      raw[i*3+j] = 3 * ((c-b) / r - (b-a) / l) / (l+r);
    }
  }
  let cur = raw.slice(), next = new Float64Array(3 * count);
  for (let k=0; k<48; k++) {
    for (let i = closed ? 0 : 1; i<n; i++) {
      const prev = i ? i-1 : n-1, following = (i+1) % count;
      const l = chord[prev], r = chord[i], scale = 0.5 / (l+r);
      for (let j=0; j<3; j++) {
        next[i*3+j] = raw[i*3+j] - scale * (l*cur[prev*3+j] + r*cur[following*3+j]);
      }
    }
    const swap=cur; cur=next; next=swap;
  }
  const result = new Float64Array(n*12);
  for (let i=0; i<n; i++) {
    for (let j=0; j<3; j++) {
      const p = points[i].getComponent(j), q = points[i+1].getComponent(j);
      const m = cur[3*i+j], end = cur[3*((i+1)%count)+j], l = chord[i];
      const t = 12*i+j;
      result[t] = p;
      result[t+3] = (q-p)/l - l * (2*m+end)/6;
      result[t+6] = m/2;
      result[t+9] = (end-m)/(6*l);
    }
  }
  return result;
}

// All scratch is owned by one railway. Public calls copy into caller targets.
class Frame {
  p = new Vector3();
  x = new Vector3();
  y = new Vector3();
  z = new Vector3();
  dx = new Vector3();
  speed = 0;
  matrix(out) {
    return out.makeBasis(this.x,this.y,this.z).setPosition(this.p);
  }
  evaluate(c, i, t, offset, slope) {
    const a=12*i, x=this.x, y=this.y, z=this.z, p=this.p, dx=this.dx;
    for (let j=a; j<a+3; j++) {
      const c1 = c[j+3], c2 = c[j+6], c3 = c[j+9];
      p.setComponent(j-a, c[j] + t * (c1 + t * (c2 + t*c3)));
      z.setComponent(j-a, c1 + t * (2*c2 + 3*t*c3));
      y.setComponent(j-a, 2*c2 + 6*t*c3);
    }
    // Lateral direction X = normalize(radialUp × P'). Its derivative keeps
    // the tangent correct on the inner and outer tracks and at a turnout.
    const h=R-p.y;
    x.set(h*z.z,p.x*z.z,-p.x*z.y-h*z.x);
    const k=1/x.length();
    x.multiplyScalar(k);
    if (offset || slope) {
      dx.set(h*y.z-z.y*z.z, p.x*y.z+z.x*z.z, -p.x*y.y-h*y.x);
      dx.addScaledVector(x,-x.dot(dx)).multiplyScalar(k);
      p.addScaledVector(x,offset);
      if (slope) z.addScaledVector(x,slope*z.length());
      z.addScaledVector(dx,offset);
    }
    this.speed=z.length();
    z.multiplyScalar(1/this.speed);
    if (slope) x.addScaledVector(z,-z.dot(x)).normalize();
    y.crossVectors(z,x);
    return this;
  }
}

// Fifth-order transition, sharing position, tangent and curvature with both
// ordinary tracks. Increasing duplex chainage always takes the switch from
// local left to right. The north shunt traverses it backwards.
class Crossover {
  constructor(line, station, sign) {
    this.id = station.id;
    this.line = line;
    this.d0 = station.d + sign * 150 - 70;
    this.d1 = this.d0 + 140;
    if (station.d + sign*SHUNT < 47 || station.d + sign*SHUNT > line.length - 47)
      throw Error('Insufficient turnback clearance beyond '+station.id);
  }
  value(d) {
    const t = clamp((d-this.d0)/140,0,1);
    return TRACK*(2*t*t*t*(10+t*(-15+6*t))-1);
  }
  slope(d) {
    const t = clamp((d-this.d0)/140,0,1);
    return (60*TRACK/140)*t*t*(1-t)*(1-t);
  }
  matrix(d,out=new Matrix4()) {
    return this.line.frame(d,this.value(d),this.slope(d)).matrix(out);
  }
  point(d,x=0,y=0,out=new Vector3()) {
    const f = this.line.frame(d,this.value(d),this.slope(d));
    return out.copy(f.p).addScaledVector(f.x,x).addScaledVector(f.y,y);
  }
}

function residual(u,h,t,a,b) {
  const w=t*(1-t);
  return (u-h*t-w*(a*(1-t)+b*t))/(w*w);
}

// A separate odometer is essential. The two running lines do not have equal
// length around a curve. A service path also uses one crossover at its far end.
class RunningLine {
  constructor(line, dir, crossover) {
    this.line=line;
    this.dir=dir;
    this.offset=-dir*TRACK;
    this.turn=crossover;
    this.distances = new Float64Array(line.distances.length);
    this.inverse = new Float64Array(4*line.chord.length);
    for (let i=0; i<line.chord.length; i++) {
      this.distances[i+1]=this.distances[i]+line.integral(i,line.chord[i],this);
      this.prepareInverse(i);
    }
    this.length=this.distances.at(-1);
  }
  // A bogie samples this inverse repeatedly. Fit a fifth-order polynomial
  // with exact boundary values and slopes and two interior constraints.
  // Check a third interior point. Fall back to quadrature/Newton at switches
  // and anywhere the inverse misses its tolerance.
  prepareInverse(i) {
    const line=this.line, turn=this.turn, k=4*i, h=line.chord[i];
    const p=this.inverse;
    p[k]=NaN;
    if (turn && line.distances[i+1]>=turn.d0 && line.distances[i]<=turn.d1) return;
    const length=this.distances[i+1]-this.distances[i];
    const a=length/this.atParam(i,0).speed-h;
    const b=h-length/this.atParam(i,h).speed;
    const t0=line.integral(i,h/3,this)/length;
    const t1=line.integral(i,2*h/3,this)/length;
    const y0=residual(h/3,h,t0,a,b);
    const y1=residual(2*h/3,h,t1,a,b);
    p[k]=a;
    p[k+1]=b;
    p[k+3]=(y1-y0)/(t1-t0);
    p[k+2]=y0-p[k+3]*t0;
    if (Math.abs(line.integral(i,this.predict(i,.5),this)-length/2)>1e-9) p[k]=NaN;
  }
  predict(i,t) {
    const p=this.inverse, k=4*i, w=t*(1-t);
    return this.line.chord[i]*t+w*(p[k]*(1-t)+p[k+1]*t+w*(p[k+2]+p[k+3]*t));
  }
  atParam(i,u) {
    const l=this.line, b=this.turn;
    if (!b) return l.f.evaluate(l.c,i,u,this.offset,0);
    if (l.distances[i+1] < b.d0) return l.f.evaluate(l.c,i,u,-TRACK,0);
    if (l.distances[i] > b.d1) return l.f.evaluate(l.c,i,u,TRACK,0);
    const d=l.distances[i]+l.integral(i,u);
    return l.f.evaluate(l.c,i,u,b.value(d),b.slope(d));
  }
  // Convert duplex chainage d to physical metres on this running line.
  distance(d) {
    const l=this.line, lap=l.closed ? Math.floor(d/l.length) : 0;
    const x=clamp(d-lap*l.length,0,l.length);
    const i=lowerIndex(l.distances,x);
    const u=l.param(i,x);
    return lap*this.length+this.distances[i]+l.integral(i,u,this);
  }
  // Inverse, unwrapped for subsequent route cycles.
  center(meters) {
    const l=this.line, lap=l.closed ? Math.floor(meters/this.length) : 0;
    const x=clamp(meters-lap*this.length,0,this.length);
    const i=lowerIndex(this.distances,x);
    return lap*l.length+l.distances[i]+l.integral(i,l.param(i,x,this));
  }
  frame(meters) {
    const x=this.line.closed ? mod(meters,this.length) : clamp(meters,0,this.length);
    const i=lowerIndex(this.distances,x);
    return this.atParam(i,this.line.param(i,x,this));
  }
  matrix(meters,out=new Matrix4()) { return this.frame(meters).matrix(out); }
  point(meters,out=new Vector3()) { return out.copy(this.frame(meters).p); }
}

export class Alignment {
  constructor(route, data) {
    this.route=route;
    this.closed=route==='rim';
    this.tracks=[-TRACK,TRACK];
    this.f=new Frame();
    const xyz=data.points.map(([s,z,h])=>toXYZ(s,h,z));
    if (this.closed) {
      if (xyz.at(-1).distanceTo(xyz[0])>0.02) throw Error('Open seam on '+route);
      xyz[xyz.length-1].copy(xyz[0]);
    }
    this.chord=new Float64Array(xyz.length-1);
    for (let i=0; i<this.chord.length; i++) {
      this.chord[i]=xyz[i].distanceTo(xyz[i+1]);
      if (!(this.chord[i]>0.01 && this.chord[i]<50))
        throw Error(route+' alignment discontinuity at '+i);
    }
    this.c=coefficients(xyz,this.chord,this.closed);
    this.distances=new Float64Array(xyz.length);
    for (let i=0; i<this.chord.length; i++)
      this.distances[i+1]=this.distances[i]+this.integral(i,this.chord[i]);
    this.length=this.distances.at(-1);
    this.stations=data.stations.map(station=>{
      const d=this.distances[station.index], [s,z,h]=station.point;
      if(!Number.isFinite(d) || toXYZ(s,h,z).distanceTo(xyz[station.index])>0.01)
        throw Error('Missing station vertex for '+station.id);
      return {...station,d,matrix:this.matrix(d)};
    }).sort((a,b)=>a.d-b.d);
    this.crossovers=this.closed?[]:[
      new Crossover(this,this.stations[0],-1),
      new Crossover(this,this.stations.at(-1),1)
    ];
    this.running={
      1:new RunningLine(this,1,this.crossovers[1]),
      '-1':new RunningLine(this,-1,this.crossovers[0])
    };
  }
  // Evaluate continuous arc length with a five-point Gauss-Legendre rule.
  integral(i,t,path=null) {
    if (!t) return 0;
    let d=0;
    for (let j=0; j<5; j++) {
      const u=t*abscissa[j];
      if (path) {
        d += weight[j]*path.atParam(i,u).speed;
      } else {
        let v=0;
        for (let k=12*i; k<12*i+3; k++) {
          const a=this.c[k+3] + u*(2*this.c[k+6] + 3*u*this.c[k+9]);
          v+=a*a;
        }
        d+=weight[j]*Math.sqrt(v);
      }
    }
    return t*d;
  }
  param(i,meters,path=null) {
    const lengths=path?path.distances:this.distances, h=this.chord[i];
    const s=meters-lengths[i], width=lengths[i+1]-lengths[i];
    if (s<=0) return 0;
    if (s>=width) return h;
    if (path && Number.isFinite(path.inverse[4*i])) return path.predict(i,s/width);
    let u=h*s/width;
    for (let step=0; step<3; step++) {
      const err=this.integral(i,u,path)-s;
      if (Math.abs(err)<1e-10) break;
      u-=err/(path?path.atParam(i,u).speed:this.f.evaluate(this.c,i,u,0,0).speed);
    }
    return clamp(u,0,h);
  }
  frame(d,x=0,slope=0) {
    d=this.closed?mod(d,this.length):clamp(d,0,this.length);
    const i=lowerIndex(this.distances,d);
    return this.f.evaluate(this.c,i,this.param(i,d),x,slope);
  }
  matrix(d,x=0,target=new Matrix4()) {
    return this.frame(d,x).matrix(target);
  }
  point(d,x=0,y=0,target=new Vector3()) {
    const f=this.frame(d,x);
    return target.copy(f.p).addScaledVector(f.y,y);
  }
  station(id) {
    return this.stations.find(s=>s.id===id);
  }
}
