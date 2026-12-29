import {PerspectiveCamera,Vector3} from 'three';
import {plan,axis} from '../../src/stations/stairs/plan.js';
import {BODY,EYE,Player} from '../../src/controls/physics.js';
import {COURT} from '../../src/quay/address.js';
import {toSHZ} from '../../src/base/space.js';

const signs=[-1,1];
export function exercise(app){
  const assert=(test,message)=>{if(!test)throw new Error(message)};
  const st=app.stations.get('rim-tamarind');
  const {barriers,world,ward}=app;
  const user=new Player(new PerspectiveCamera(61,1.74,.038,26000),barriers);
  const way=({x,y,z})=>[x,y,z].map(q=>q.toFixed(3)).join(', ');
  let routes=0,ticks=0,peakSpeed=0,peakEye=0,minWalk=Infinity,peakFloor=0;
  let gateJn=0,rails=0,clear=0,width=Infinity,layout=0;
  function push(s,z,y,reject){
    const p=new Vector3(s,y,z);
    barriers.resolve(p,world.obstacles?.(p));
    const d=Math.hypot(p.x-s,p.z-z);
    if(reject)assert(d>.1,'No guard at '+way({x:s,y,z}));
    else assert(d<1e-5,'Blocked path at '+way({x:s,y,z})+' by '+d.toFixed(3)+' m');
    return Math.abs(p.z-z);
  }
  for(const side of signs)for(const end of signs){
    const p=plan(st,side,end),z=st.z-side*axis;
    const turn=(p.summit+p.tail)*.5;
    const metric=1-st.h/2560;
    for(const f of p.legs){
      for(const e of f.edges){
        const q=st.inverse(p.coord(e.t),z);
        layout=Math.max(layout,Math.abs(end*q.z-e.t),Math.abs(side*q.x-axis));
        assert(Math.abs(e.dt*p.scale(e.y)-.281)<1e-10,'Incorrect going');
        assert(Math.abs((e.y-p.rise*.5)-p.walk(e.t))<.00021,'Incorrect support on riser '+e.t);
      }
      assert(f.edges.length===12,'Step count');
      assert(f.landing>=1.86,'Landing too short');
    }
    for(let u=p.foot-.25;u<p.summit-.019;u+=.127){
      const s=p.coord(u),y=p.walk(u);
      for(const sign of signs){
        const d=push(s,z+sign*.891,y,true);rails++;
        width=Math.min(width,2*(.891-d+BODY));
      }
      const f=ward.access.floor(s,z,y);
      assert(f&&Math.abs(f.h-y)<.00003,'Missing step support at '+u);
    }
    for(let u=p.summit+.33;u<p.tail-.345;u+=.081){
      for(let a=6.1;a<axis+.3;a+=.18){
        if(a>axis-1.425&&u<p.summit+.648)continue;
        push(p.coord(u),st.z-side*a,st.H,false);gateJn++;
      }
    }
    // At both shops keep the pedestrian through-way under the platform
    // independent from the stair. The two outer runs are 1.8 m wide.
    for(let u=0;u<56;u+=.133){
      for(const a of [5.24,6.14,7.04]){
        push(p.coord(u),st.z-side*a,COURT,false);clear++;
      }
    }
    for(const run of [false,true])for(const hz of [10,30,60])for(const down of [false,true])for(const offset of [-.49,0,.49]){
      const start=p.coord(p.foot-2.189),top=p.coord(turn);
      const path=[[start,COURT,z+offset],[top,st.H,z+offset],[top,st.H,st.z-side*6.093]];
      if(down)path.reverse();
      const dt=1/hz;
      user.pose(path[0],0,0);
      for(const [s,y,Z] of path.slice(1)){
        const heading=Math.atan2(user.p.x-s,user.p.z-Z);
        user.yaw=heading;user.velocity.set(0,0,0);
        let done=false;
        for(let i=0;i<hz*31;i++){
          const gap=Math.hypot(s-user.p.x,Z-user.p.z);
          if(gap<(run?4.28:1.54)*dt*.53+.011){done=true;break}
          const was=user.p.clone();
          user.tick(dt,{x:0,z:-1,run},world,true);ticks++;
          const u=end*(user.p.x-st.s)*metric;
          const h=p.walk(u);
          assert(Math.abs(h-user.p.y)<.001,'Mismatch '+way(user.p)+' expected '+h);
          const dy=Math.abs(user.p.y-was.y);
          peakFloor=Math.max(peakFloor,dy);
          peakSpeed=Math.max(peakSpeed,dy/dt);
          peakEye=Math.max(peakEye,Math.abs(toSHZ(user.camera.position).y-user.p.y-EYE));
          if(i>hz*.35)minWalk=Math.min(minWalk,user.speed);
          assert(Math.hypot(user.p.x-was.x,user.p.z-was.z)>1e-5,
            'Stopped at '+way(was)+' toward '+[s,y,Z]+' velocity '+way(user.velocity));
        }
        assert(done,'Path did not complete');
        assert(Math.abs(user.p.y-y)<.002,'Missed datum at '+way(user.p));
      }
      routes++;
    }
  }
  assert(peakSpeed<2.565&&minWalk>1.40,'Unexpected slope velocity');
  assert(peakEye<1e-6&&layout<.00001,'Camera or setting-out error');
  assert(width>1.83,'Narrow stairs '+width);
  return {routes,ticks,peakSpeed,peakEye,peakFloor,minWalk,width,gateJn,rails,clear,layout};
}
