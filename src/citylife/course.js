import {R,mod,clamp,smooth} from '../base/space.js';

// In the rolled survey the metric is dh² + (1−h/R)² ds² + dz².
// Fit in the tangent metric at each corner and retain circular arcs instead
// of using time as the parameter of a polynomial through the junctions.
const angle=a=>Math.atan2(Math.sin(a),Math.cos(a));
export function course(knots,altitude){
  const n=knots.length;
  const spans=[];
  let length=0;
  const nodes=[];
  for(let i=0;i<n;i++){
    const [x,z,r,scale=1]=knots[i],a=knots[(i+n-1)%n],b=knots[(i+1)%n];
    const before=Math.atan2((x-a[0])*scale,z-a[1]),after=Math.atan2((b[0]-x)*scale,b[1]-z);
    const delta=angle(after-before);
    const tangent=r*Math.tan(.5*Math.abs(delta));
    const ax=x-tangent*Math.sin(before)/scale,az=z-tangent*Math.cos(before);
    const ex=x+tangent*Math.sin(after)/scale,ez=z+tangent*Math.cos(after);
    nodes.push({ax,az,ex,ez,scale,delta,before,after,r});
  }
  const put=(s,z,yaw,scale,run,k=0)=>{
    if(run<=.0001)return;
    const dx=Math.sin(yaw),dz=Math.cos(yaw);
    const bits={s,z,yaw,scale,k,dx,dz,d:length,end:length+run};
    if(k){bits.cx=s+dz/(k*scale);bits.cz=z-dx/k}
    spans.push(bits);length+=run;
  };
  for(let i=0;i<n;i++){
    const a=nodes[i],b=nodes[(i+1)%n];
    const x=(b.ax-a.ex)*a.scale,z=b.az-a.ez;
    if(x*Math.sin(a.after)+z*Math.cos(a.after)<-.0035)throw Error('Overlapping tangent arcs');
    put(a.ex,a.ez,Math.atan2(x,z),a.scale,Math.hypot(x,z));
    if(b.r)put(b.ax,b.az,b.before,b.scale,Math.abs(b.delta)*b.r,Math.sign(b.delta)/b.r);
  }
  if(!(length>2))throw Error('Degenerate itinerary');
  let last=0;
  function locate(run,out={}){
    const d=mod(run,length);
    if(d<spans[last].d||d>=spans[last].end){
      let a=0,b=spans.length;
      while(a+1<b){const m=(a+b)>>1;if(d<spans[m].d)b=m;else a=m}
      last=a;
    }
    const e=spans[last],u=d-e.d;
    const yaw=e.yaw+u*e.k;
    const tx=e.k?Math.sin(yaw):e.dx,tz=e.k?Math.cos(yaw):e.dz;
    out.x=e.k?e.cx-tz/(e.k*e.scale):e.s+tx*u/e.scale;
    out.z=e.k?e.cz+tx/e.k:e.z+tz*u;
    out.tx=tx;out.tz=tz;out.scale=e.scale;
    out.yaw=yaw;out.curvature=e.k;out.span=last;out.station=d;
    return out;
  }
  function speedLimit(p,base,sideAcceleration,brake=1.65){
    // Bound the required centripetal acceleration over the entire braking
    // distance, including the following arc when two corners are adjacent.
    let v2=base*base,distance=0;
    for(let i=0;i<spans.length&&2*brake*distance<v2;i++){
      const e=spans[(p.span+i)%spans.length];
      if(e.k)v2=Math.min(v2,sideAcceleration/Math.abs(e.k)+2*brake*distance);
      distance+=e.end-(i?e.d:p.station);
    }
    return Math.sqrt(v2);
  }
  return {length,spans,at:locate,height:altitude,speedLimit};
}

export function crossings(decks,height){
  if(!decks.length)return height;
  return (x,z)=>{
    for(const r of decks){
      const [u,q]=r.from(x,z);
      if(u< -1.47||u>r.length+1.47||Math.abs(q)>r.radius)continue;
      if(u>=0&&u<=r.length)return r.h(u,q);
      const t=u<0?0:r.length;
      return height(x,z)+(r.h(t,q)-r.surveyed(t,q))*(1-smooth(0,1.47,Math.abs(t-u)));
    }
    return height(x,z);
  };
}

export function itineraries(buffer,routes,height){
  const a=new Float32Array(buffer),raw=[],lookup=new Map();
  if(a[0]!==2)throw Error('Wrong street index version');
  let at=2;
  for(let i=0;i<a[1];i++){
    const n=a[at],mode=a[at+1],mask=a[at+2],margin=a[at+3];
    const s0=a[at+4],s1=a[at+5],z0=a[at+6],z1=a[at+7];
    const offset=at+8;
    at=offset+4*n;
    const record={i,offset,n,mode,mask,margin,s0,s1,z0,z1};
    raw.push(record);
    for(let j=Math.floor(s0/256);j<=Math.floor(s1/256);j++){
      for(let k=Math.floor(z0/256);k<=Math.floor(z1/256);k++){
        const key=j*65536+k;
        let bucket=lookup.get(key);
        if(!bucket)lookup.set(key,bucket=[]);
        bucket.push(record);
      }
    }
  }
  if(at!==a.length)throw Error('Truncated street index');
  function make(r){
    const knots=[];
    for(let i=0;i<r.n;i++){
      const j=r.offset+4*i;
      knots.push([a[j],a[j+1],a[j+2],a[j+3]]);
    }
    return course(knots,crossings(routes.filter((route,k)=>r.mask&(1<<k)),height));
  }
  function near(x,z,radius,out=new Set()){
    out.clear();
    for(let j=Math.floor((x-radius)/256);j<=Math.floor((x+radius)/256);j++){
      for(let k=Math.floor((z-radius)/256);k<=Math.floor((z+radius)/256);k++){
        const list=lookup.get(j*65536+k);
        if(list)for(const r of list){
          if(x<r.s0-radius||x>r.s1+radius||z<r.z0-radius||z>r.z1+radius)continue;
          out.add(r);
        }
      }
    }
    return out;
  }
  return {raw,near,make};
}

