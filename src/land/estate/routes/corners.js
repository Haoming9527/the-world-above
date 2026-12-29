import {R} from '../../../base/space.js';

const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const entry=part=>({node:part.a,refs:[part]});
const arc=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));

function lineGap(a,b,p){
  const u=b.s-a.s,v=b.z-a.z;
  const x=p.s-a.s,z=p.z-a.z;
  const t=clamp((x*u+z*v)/Math.max(1.e-12,u*u+v*v),0,1);
  return Math.hypot(x-t*u,z-t*v);
}
function knotList(steps,user,loop){
  const chain=steps.map(entry);
  if(!loop)chain.push({node:steps.at(-1).b,refs:[]});
  // A long straight may be split dozens of times by doors. Collapsing
  // only the representation of the path gives a turn its full run-in.
  const tol=user.bit===1?.101:user.bit===2?.152:.188;
  for(let j=loop?0:1;j<chain.length-(loop?0:1)&&chain.length>3;){
    const n=chain.length,b=chain[j],a=chain[(j-1+n)%n],c=chain[(j+1)%n];
    const r=a.refs.at(-1),t=b.refs[0];
    if(r.e.kind===4||t.e.kind===4||Math.cos(t.heading-r.heading)<.861){j++;continue}
    let dev=0;
    for(const ref of a.refs)dev=Math.max(dev,lineGap(a.node,c.node,ref.b));
    for(const ref of b.refs)dev=Math.max(dev,lineGap(a.node,c.node,ref.a));
    if(dev>tol){j++;continue}
    a.refs.push(...b.refs);chain.splice(j,1);
  }
  return chain;
}

// Fit circular tangent arcs in physical metres about each junction.
// The bound uses the maximum distance from a circular fillet to the nearer
// incoming or outgoing straight, followed by independent swept-body tests.
export function corners(steps,user,loop){
  const chain=knotList(steps,user,loop),n=chain.length;
  const count=loop?n:n-1;
  for(let i=0;i<n;i++){
    const p=chain[i],a=p.node,b=chain[(i+1)%n].node;
    p.scale=1-a.h/R;
    p.span=Math.hypot((b.s-a.s)*p.scale,b.z-a.z);
    p.width=Infinity;p.theta=0;p.t=0;p.r=0;p.floor=0;
    let d=0;
    for(const section of p.refs){
      d+=section.e.length;section.end=d;
      p.width=Math.min(p.width,section.e.usableWidth);
    }
    p.run=d;
  }
  for(let i=loop?0:1;i<count;i++){
    const p=chain[i],a=chain[(i+n-1)%n],b=chain[(i+1)%n].node;
    const {s,z}=p.node;
    const before=Math.atan2((s-a.node.s)*p.scale,z-a.node.z);
    const after=Math.atan2((b.s-s)*p.scale,b.z-z);
    const theta=arc(before,after);
    if(Math.abs(theta)<.0001)continue;
    const loss=1-Math.cos(theta*.5);
    const space=.5*Math.min(a.width,p.width)-user.half;
    const permitted=(space+.043)/loss;
    if(permitted<user.radius||Math.abs(theta)>2.51)return {bad:p.refs[0].id};
    const r=clamp(.889*permitted,user.radius,user.comfortable);
    p.r=r;p.floor=user.radius*Math.tan(.5*Math.abs(theta));
    p.t=r*Math.tan(.5*Math.abs(theta));
    p.before=before;p.after=after;p.theta=theta;
  }
  for(let i=0;i<count;i++){
    const a=chain[i],b=chain[(i+1)%n];
    const need=a.t+b.t;
    if(need<=a.span-.001)continue;
    const low=a.floor+b.floor;
    if(need===0)continue;
    if(low+.002>a.span)return {bad:a.refs[0].id};
    const fraction=clamp((a.span-.001-low)/Math.max(1.e-6,need-low),0.,1.);
    for(const k of [a,b]){
      const d=k.floor+(k.t-k.floor)*fraction;
      if(k.t>0)k.r*=d/k.t;
      k.t=d;
    }
  }
  for(const p of chain){
    const {s,z}=p.node;
    p.ex=p.ax=s;p.ez=p.az=z;
    if(!p.t)continue;
    p.ax=s-p.t*Math.sin(p.before)/p.scale;p.az=z-p.t*Math.cos(p.before);
    p.ex=s+p.t*Math.sin(p.after)/p.scale;p.ez=z+p.t*Math.cos(p.after);
    p.signed=p.r*Math.sign(p.theta);
    p.cx=p.ax+p.signed*Math.cos(p.before)/p.scale;
    p.cz=p.az-p.signed*Math.sin(p.before);
  }
  return {chain,count};
}

