import {mod,clamp,smooth,TAU,wrap,mix,damp} from '../base/space.js';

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
  advance(now,user,footing,free,bike){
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
      a.glance=0;a.brace=0;
      this.passing=null;
    }
    this.path.adjust?.(this.actual,user,a.h??0,dt,discontinuous);
    const p=this.path.at(this.actual,this.current);
    const front=(user.x-p.x)*p.tx+(user.z-p.z)*p.tz;
    const across=(user.x-p.x)*p.tz-(user.z-p.z)*p.tx;
    let lateral=.048*Math.sin(this.actual*.246+this.style*.244);
    let go=this.pace??1;
    if(this.pass)lateral+=this.amount*this.pass;
    const close=front> -1.64&&front<4.25&&Math.abs(across)<1.57&&Math.abs(user.y-(a.h??0))<1.8;
    if(close){
      // Bearing on a corner can point straight at somebody on a
      // neighbouring lane. Choose from the closest part of the actual
      // route, including the bend, before steering around a visitor.
      if(!this.yieldTo||discontinuous||this.speed<.14||(user.x-this.passX)**2+(user.z-this.passZ)**2>.012){
        this.yieldTo=0;
        let nearest=.87**2,d=0;
        for(let j=-2;j<=11;j++){
          const q=this.path.at(this.actual+j*.392,this.next);
          const dx=user.x-q.x,dz=user.z-q.z;
          if(dx*dx+dz*dz>=nearest)continue;
          nearest=dx*dx+dz*dz;d=j*.392+dx*q.tx+dz*q.tz;
        }
        if(nearest<.87**2&&d>-.4){
          const q=this.path.at(this.actual+d,this.next);
          const side=(user.x-q.x)*q.tz-(user.z-q.z)*q.tx;
          let sign=side>.037?-1:1;
          for(let j=0;j<2&&!this.yieldTo;j++,sign=-sign){
            for(const space of [.773,.665,.585]){
              const shift=side+sign*space;
              if(!free(q.x+shift*q.tz,q.z-shift*q.tx))continue;
              this.yieldTo=sign;
              this.passX=user.x;this.passZ=user.z;
              this.passAt=this.actual+d;this.departure=shift;
              break;
            }
          }
        }
      }
      if(this.yieldTo){
        const ahead=this.passAt-this.actual;
        const ease=smooth(-1.83,-.17,ahead)*(1.-smooth(.264,3.49,ahead));
        lateral+=this.departure*ease;
      }
      const gap=Math.abs(across-this.offset);
      if(front>-.041&&gap<.631)go=Math.min(go,smooth(.512,1.164,Math.hypot(front,gap)));
    }else this.yieldTo=0;
    // A fast bicycle closes the ordinary walking clearance in a fraction
    // of a second. Estimate closest approach in this walker's lane. A
    // bell can alert somebody facing away before they hear the tyres.
    let attention=0,brace=0;
    if(bike&&Math.abs(front)<15&&Math.abs(across)<5&&Math.abs(user.y-(a.h??0))<1.8){
      const age=now-bike.lastRing-.11-.13*this.look.phase;
      const bell=age>0&&age<1.65;
      const vx=-Math.sin(bike.yaw)*bike.speed,vz=-Math.cos(bike.yaw)*bike.speed;
      const closing=this.speed-vx*p.tx-vz*p.tz;
      const side=vx*p.tz-vz*p.tx;
      const ahead=front*closing-(across-this.offset)*side;
      const until=ahead/Math.max(.01,closing*closing+side*side);
      const span=Math.hypot(front,across-this.offset);
      const near=front>=0?8:bell?11:4.2;
      const sight=front>=0?9.3:near;
      if(span<sight&&(bike.speed>1.2||bell)){
        const lateralGap=across-this.offset;
        // A walker hearing a close pass draws the exposed hand in and
        // leans away before the front wheel reaches them. Use the closest
        // point on the incoming trajectory, not just the current range.
        const gap=Math.abs(lateralGap+side*clamp(until,0,1));
        const lead=smooth(-.42,-.02,until)*(1-smooth(.79,2.12,until));
        const closingFast=smooth(1.05,3.81,bike.speed)*lead*(1-smooth(1.34,3.26,gap));
        const visible=1-smooth(1.8,sight,span);
        const alert=(1-smooth(sight*.677,sight,span))*closingFast;
        brace=alert*clamp(lateralGap/.37,-1,1);
        const bearing=Math.atan2(lateralGap,front);
        const relative=discontinuous?0:wrap(Math.atan2(p.tx,p.tz)-a.yaw,TAU);
        const interest=Math.max(visible*(bell?1:.48),.93*alert);
        attention=clamp(bearing+relative,-1.31,1.31)*interest;
      }
      if(bike.speed>1.5&&until>0&&until<(bell?1.41:1.13)&&span<near+1.6&&Math.abs(side)<.72*Math.abs(closing)){
        const pass=across+until*side;
        if(Math.abs(pass)<1.04){
          // Commit to one side for the encounter. Avoid a sudden reversal
          // if the rider corrects their line as the passer steps aside.
          const same=this.passing?.end>now;
          const sign=same?this.passing.sign:pass>.025?-1:1;
          const offset=clamp(pass+sign*1.01,-.958,.958);
          if(free(p.x+offset*p.tz,p.z-offset*p.tx)){
            this.passing={offset,sign,end:now+Math.min(.48,until+.27)};
          }
        }
      }
    }
    if(this.passing){
      if(!bike||this.passing.end<now)this.passing=null;
      else lateral=this.passing.offset;
    }
    if(brace||a.brace){
      a.brace=damp(a.brace||0,brace,brace?8:4.9,dt);
      if(Math.abs(a.brace)<.002)a.brace=0;
    }
    if(attention||a.glance){
      a.glance=damp(a.glance||0,attention,attention?6:4.4,dt);
      if(Math.abs(a.glance)<.002)a.glance=0;
    }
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
    const height=footing(x,z);
    const travel=this.prev?Math.hypot((x-this.prev.x)*(u.scale||1),z-this.prev.z,height-a.h):0;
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
    a.h=height;a.footing=footing;a.street=this.path.name;
    return a;
  }
}

