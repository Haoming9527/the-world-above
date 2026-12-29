import {mod,clamp,smooth,TAU,wrap,mix} from '../base/space.js';

// A tangent-continuous path whose trimmed corners stay inside the
// control polygon. Parameterise by distance, so a turn does not accelerate
// the feet. Coordinates are [arc distance, axial distance, turn radius].
export function circuit(knots){
  const nodes=[];
  let length=0;
  let last;
  const point=(x,z)=>{
    if(last){
      const step=Math.hypot(x-last.x,z-last.z);
      if(step<1.e-8)return;
      length+=step;
    }
    const item={x,z,d:length};
    nodes.push(item);last=item;
  };
  const n=knots.length;
  for(let k=0;k<n;k++){
    const a=knots[(k-1+n)%n],b=knots[k],c=knots[(k+1)%n];
    const d=Math.hypot(a[0]-b[0],a[1]-b[1]),e=Math.hypot(c[0]-b[0],c[1]-b[1]);
    const r=Math.min(.457*d,.457*e,b[2]??1.56);
    const m=Math.max(12,Math.ceil(r/.066));
    for(let j=0;j<=m;j++){
      const u=j/m;
      const f=(1-u)**2*r/d,t=u*u*r/e;
      point(a[0]*f+b[0]*(1-f-t)+c[0]*t,a[1]*f+b[1]*(1-f-t)+c[1]*t);
    }
  }
  point(nodes[0].x,nodes[0].z);
  const test={},ahead={},behind={};
  function pos(distance,out){
    const d=mod(distance,length);
    let a=0,b=nodes.length-1;
    while(b-a>1){
      const k=(a+b)>>1;
      if(nodes[k].d<d)a=k;else b=k;
    }
    const pa=nodes[a],pb=nodes[b],t=clamp((d-pa.d)/(pb.d-pa.d),0,1);
    out.x=mix(pa.x,pb.x,t);out.z=mix(pa.z,pb.z,t);
    return out;
  }
  function at(distance,out={}){
    const a=pos(distance-.19,behind),b=pos(distance+.19,ahead),p=pos(distance,out);
    const k=1./Math.hypot(b.x-a.x,b.z-a.z);
    p.tx=(b.x-a.x)*k;p.tz=(b.z-a.z)*k;
    return p;
  }
  return {length,nodes,at,pos};
}

export class Walking {
  constructor(id,model,path,spacing,skin){
    this.look=model;this.path=path;this.actor={id,travel:0,walk:1,seat:0};
    this.distance=spacing;this.actual=spacing;
    this.offset=0;this.closing=0;this.speed=model.speed;
    this.prev=null;this.lastTime=-Infinity;this.yieldTo=0;
    this.style=skin;
    this.current={};this.next={};
  }
  advance(now,user,footing,free){
    if(this.path.height)footing=this.path.height;
    const base=this.look.speed;
    const a=this.actor;
    const elapsed=now-this.lastTime;
    const discontinuous=elapsed<0||elapsed>1.4;
    const dt=discontinuous?0:Math.max(0,elapsed);
    this.lastTime=now;
    // A long time jump (changing vehicle or signing in mid-route)
    // changes the whole path phase, never an accumulated step count.
    if(discontinuous){
      this.actual=this.distance+now*base;
      this.offset=0;this.speed=base;this.prev=null;
      a.travel=this.actual;
    }
    const p=this.path.at(this.actual,this.current);
    const front=(user.x-p.x)*p.tx+(user.z-p.z)*p.tz;
    const across=(user.x-p.x)*p.tz-(user.z-p.z)*p.tx;
    let lateral=.048*Math.sin(this.actual*.246+this.style*.244);
    let go=this.pace??1;
    if(this.pass)lateral+=this.amount*this.pass;
    const close=front> -1.64&&front<4.25&&Math.abs(across)<1.57&&Math.abs(user.y-(a.h??0))<1.8;
    if(close){
      if(this.yieldTo===0){
        let sign=across>0?-1:1;
        for(let i=0;i<2;i++){
          const space=sign*(.952+Math.max(0,across*sign));
          const q=this.path.at(this.actual+clamp(front,.0,3.4),this.next);
          if(free(q.x+space*q.tz,q.z-space*q.tx)){this.yieldTo=sign;break}
          sign=-sign;
        }
      }
      const ease=smooth(-1.64,-.07,front)*(1.-smooth(.32,4.25,front))*(1.-smooth(.478,1.57,Math.abs(across)));
      if(this.yieldTo)lateral+=(this.yieldTo*.952+across)*ease;
      if(front>-.041&&Math.abs(across-this.offset)<.602)go=Math.min(go,smooth(.649,1.794,front));
    }else this.yieldTo=0;
    if(dt>0){
      this.offset+=clamp(lateral-this.offset,-.853*dt,.853*dt);
      this.speed+=clamp(go*base-this.speed,-dt*3.2,dt*1.737);
      this.actual+=dt*this.speed;
    }
    const u=this.path.at(this.actual,p);
    let x=u.x+this.offset*u.tz,z=u.z-this.offset*u.tx;
    if(Math.abs(this.offset)>.05&&!free(x,z)){
      const m=Math.max(0,Math.abs(this.offset)-.05);
      this.offset=Math.sign(this.offset)*m;
      x=u.x+this.offset*u.tz;z=u.z-this.offset*u.tx;
    }
    const travel=this.prev?Math.hypot((x-this.prev.x)*(u.scale||1),z-this.prev.z):0;
    const yaw=Math.atan2(u.tx,u.tz);
    let target=yaw;
    if(this.prev&&travel>.0001)target=Math.atan2((x-this.prev.x)*(u.scale||1),z-this.prev.z);
    if(!this.prev)this.prev={x,z};
    if(discontinuous)a.yaw=yaw;
    if(dt>0){
      a.travel+=travel;
      a.walk+=clamp(clamp(travel/dt/base,0,1)-a.walk,-dt*4.5,dt*5.7);
      a.yaw+=wrap(target-a.yaw,TAU)*(1-Math.exp(-dt*9.4));
    }
    this.prev.x=a.s=x;this.prev.z=a.z=z;
    a.h=footing(x,z);
    return a;
  }
}

