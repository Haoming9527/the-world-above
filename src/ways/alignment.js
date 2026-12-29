// The walking surface, edge ironwork and traffic barriers all query this
// alignment. Distances run from the first survey peg towards the last.
import {Vector3} from 'three';
import {clamp,mix,smooth,toXYZ} from '../base/space.js';
import {Frame} from '../quay/works.js';

const names={
  weir:'Weir Bridge',locks:'Lock Crossing',works:'Foundry Crossing',
  wetlands:'Reed Walk',gardens:'Garden Bridge',library:'Library Bridge',
  east:'East Bridge',ramp:'East Station • North ramp',
  nursery:'Nursery Bridge',island:'Island Walk'
};

export function alignments(network,terrain){
  const routes=[];
  for(const b of network.bridges){
    routes.push(alignment(b,terrain));
    if(b.ramp)routes.push(alignment({id:'ramp',width:3,points:b.ramp},terrain));
  }
  return routes;
}

export function alignment({id,width,points,span},terrain){
  const [x0,z0]=points[0],[x1,z1]=points.at(-1);
  const length=Math.hypot(x1-x0,z1-z0),radius=width/2;
  const ds=(x1-x0)/length,dz=(z1-z0)/length;
  const angle=-Math.atan2(dz,ds);
  const t=points.map(([x,z])=>(x-x0)*ds+(z-z0)*dz);
  const clear=span?.map(i=>t[i]);
  const ramp=id==='ramp',east=id==='east';
  const S=(u,q=0)=>x0+ds*u-dz*q,Z=(u,q=0)=>z0+dz*u+ds*q;
  const start=ramp ? .3 : 0;
  const grade=u=>{
    const a=clamp(u,0,length);
    let i=clamp(Math.floor(a/length*(t.length-1)),0,t.length-2);
    while(i>0&&t[i]>a)i--;
    while(i<t.length-2&&t[i+1]<a)i++;
    return mix(points[i][2],points[i+1][2],(a-t[i])/(t[i+1]-t[i]));
  };
  const surveyed=(u,q=0)=>terrain(S(u,q),Z(u,q));
  const first=surveyed(0),last=surveyed(length);
  // Bank cuts are oblique in several districts. Warp the first expansion
  // panel to the road's transverse slope rather than burying an outer edge.
  const h=(u,q=0)=>{
    let y=grade(u);
    if(!q)return y;
    const d=Math.min(u,length-u);
    const crown=ramp?0:smooth(5,23,Math.min(u,length-u-(east?18:0)));
    y-=.005*crown*Math.abs(q);
    if(d<16){
      if(!ramp&&u<16)y+=(surveyed(0,q)-first)*(1-smooth(0,16,u));
      if(!east&&length-u<16)y+=(surveyed(length,q)-last)*(1-smooth(0,16,length-u));
      y=Math.max(y,surveyed(u,q)+.062);
    }
    return y;
  };
  const point=(u,q=0,a=0,out=new Vector3())=>toXYZ(S(u,q),h(u,q)+a,Z(u,q),out);
  const frame=(u,q=0)=>new Frame(S(u,q),h(u,q),Z(u,q),angle);
  function cuts(a=start,b=length,step=3.9){
    const lines=[a];
    function append(u){
      const last=lines.at(-1),n=Math.ceil((u-last)/step-.00001);
      for(let i=1;i<n;i++)lines.push(mix(last,u,i/n));
      lines.push(u);
    }
    for(const u of t)if(u>a+.001&&u<b-.001)append(u);
    append(b);
    return lines;
  }
  // The transfer ramp occupies the negative-q side of East Bridge. Its
  // first 300 mm are inside the main paving, so only the exposed run is built.
  const rails=side=>east&&side<0?[[0,351.5],[354.5,length]]:[[start,length]];
  const from=(s,z)=>[(s-x0)*ds+(z-z0)*dz,(z-z0)*ds-(s-x0)*dz];
  return {id,name:names[id],width,radius,points,t,clear,start,length,angle,ds,dz,
    S,Z,h,point,grade,surveyed,frame,cuts,rails,from,east,ramp};
}

export function bearings(r){
  if(r.ramp)return [];
  const [a,b]=r.clear,piers=[];
  function approach(u,end){
    const n=Math.ceil(Math.abs(u-end)/28);
    for(let i=0;i<n;i++)piers.push(mix(u,end,i/n));
  }
  approach(a-1.96,0);
  approach(b+1.96,r.length);
  return piers.sort((a,b)=>a-b);
}

export function portals(app,access,r){
  const {barriers}=app;
  const {radius:w,h,S,Z,angle,ds,dz}=r;
  function slab(a,b){
    const cx=S(a),cz=Z(a),ex=S(b),ez=Z(b);
    const mx=w*Math.abs(dz)+.001,mz=w*Math.abs(ds)+.001;
    access.register(Math.min(cx,ex)-mx,Math.max(cx,ex)+mx,Math.min(cz,ez)-mz,Math.max(cz,ez)+mz,
      (s,z)=>{
        const x=s-cx,y=z-cz,u=x*ds+y*dz,q=y*ds-x*dz;
        return u<-.001||u>b-a+.001||Math.abs(q)>w+.001?-Infinity:h(u+a,q);
      },r.name,'concrete',2);
  }
  for(let a=0;a<r.length;a+=24)slab(a,Math.min(r.length,a+24));
  for(const side of [-1,1]){
    const q=side*(w-.14);
    for(const [a,b] of r.rails(side)){
      const rows=r.cuts(a,b,4.1);
      for(let i=1;i<rows.length;i++){
        const k=rows[i-1],j=rows[i],u=(k+j)/2;
        const y=h(j,q),v=h(k,q);
        barriers.box(S(u,q),Z(u,q),j-k,.28,Math.min(y,v)-1.5,Math.max(y,v)+1.24,angle);
      }
    }
  }
  // Headroom closes progressively on each approach. Only the lower volume
  // blocks the player. Keeping the surface open lets the same point support
  // walkers who are already on top.
  const rows=r.cuts(r.start,r.length,2.01);
  for(let i=1;i<rows.length;i++){
    const a=rows[i-1],b=rows[i],u=(a+b)/2;
    const low=Math.min(h(a,0),h(b,0),h(a,-w),h(b,-w),h(a,w),h(b,w));
    if(h(u)-r.surveyed(u)>.25)barriers.box(S(u),Z(u),b-a,r.width-.12,low-1.5,low-.11,angle);
  }
}
