import {C,R,OMEGA,TAU,wrap,clamp,smooth,damp} from '../base/space.js';
import {HUB,WHEELBASE} from '../cycles/wheels.js';
import {createTerrain} from './terrain.js';
export {indoorTitle} from './terrain.js';

const half=WHEELBASE/2,gear=22/50;
const maxSpeed=14.2,jump=2.52;
const maxStep=.068;

// Positive s is spinward. In the rotating habitat the load on the
// contact patches changes even on level ground at constant road speed.
function gravity(h,v){
  const r=R-h;
  return (OMEGA*r+v)**2/r;
}

export function createMotion(app){
  const {placement,free,pathFree,nearestPlacement,collect,collision,support}=createTerrain(app);
  const track={},flight={blocked:new Set()},projections=[];
  // Pick up the front, tuck the rear after the apex and settle toward
  // the grade at touchdown. Both the clearance sweep and rider use it.
  function attitude(pitch,start,end,air,t){
    const nose=.098*Math.sin(Math.min(1,air/.43)*TAU)*(1-smooth(.31,.43,air));
    return damp(pitch,start+(end-start)*smooth(.23,.45,air)+nose,16,t);
  }
  // A front wheel can sail over a rail but still strand the rear on
  // it. Before leaving the ground, sweep both contact patches through
  // the ballistic arc. An obstacle we cannot fully clear must stop or
  // deflect the bike at its leading edge, not halfway through it.
  function forecast({p,yaw,speed,pitch,vy}){
    flight.blocked.clear();
    flight.deflected=false;
    const fx=-Math.sin(yaw),fz=-Math.cos(yaw),arc=speed*Math.cos(pitch);
    const g=gravity(p.y,fx*arc);
    const t=1/Math.max(240,arc/.028);
    const limit=2*jump/g+.2;
    collect(p,1.4+arc*limit);
    let x=p.x,y=p.y,z=p.z,nose=pitch,grade=pitch,floor=p.y,n=0;
    for(let air=t;air<=limit;air+=t){
      const drift=(y-p.y)*(2*OMEGA+fx*arc/(R-y));
      x=wrap(x+(fx*arc+drift)*t/(1-y/R),C);z+=fz*arc*t;
      y+=(vy-g*t*.5)*t;vy-=g*t;
      if(!support(x,z,floor,yaw,grade,track,y,nose))break;
      floor=track.y;grade=track.pitch;
      const pose=projections[n]??(projections[n]={});
      n++;
      pose.x=x;pose.y=floor;pose.z=z;pose.grade=grade;
      flight.y=floor;flight.slope=Math.sin(grade);
      // Include the vertical interval between samples on the tyre arc.
      if(collision(x,y-Math.abs(vy)*t-.004,z,yaw,nose,0,flight).depth>.00001)break;
      nose=attitude(nose,pitch,grade,air,t);
      if(y<=floor+half*Math.abs(Math.sin(nose)-flight.slope))break;
    }
    // If a second obstacle shortens the jump, project back to the last
    // place the whole bicycle could come to rest.
    flight.mark=true;
    for(let i=n-1;i>=0;i--){
      const {x,y,z,grade}=projections[i];
      flight.y=y;flight.slope=Math.sin(grade);
      if(collision(x,y,z,yaw,grade,0,flight).depth<.00001)break;
    }
    flight.mark=false;
  }
  function roomToLean(b,tilt){
    if(Math.abs(tilt)<=.02)return tilt;
    const {p,pitch,yaw}=b;
    if(collision(p.x,p.y,p.z,yaw,pitch,tilt).depth<.00001)return tilt;
    // A seated rider cannot plant their foot through a nearby wall.
    // Use as much bank as will fit without moving the parked tyres.
    let lo=0,hi=tilt;
    for(let i=0;i<7;i++){
      const m=(lo+hi)*.5;
      if(collision(p.x,p.y,p.z,yaw,pitch,m).depth<.00001)lo=m;
      else hi=m;
    }
    return lo;
  }
  function step(b,dt,control={}){
    const {p}=b;
    const throttle=clamp(-(control.z??0),0,1),brake=clamp(control.z??0,0,1);
    const turn=clamp(-(control.x??0),-1,1);
    b.distance=0;b.impact=0;b.cadence=0;
    b.braking=brake>.01;b.pedalling=false;
    if(!(dt>0))return;
    dt=Math.min(dt,.1);
    if(b.grounded){
      b.groundY=p.y;b.groundPitch=b.pitch;
      if(control.hop&&!b.hopHeld){
        b.grounded=false;
        b.vy=jump+b.speed*Math.sin(b.pitch);
        b.air=0;b.launchHeight=p.y;b.launchPitch=b.pitch;
        forecast(b);
      }
    }
    b.hopHeld=!!control.hop;
    // Sweep through the smallest bollards even on a long frame. The
    // maximum displacement of either contact includes its steering arc.
    collect(p,1.35+(b.speed+.75)*dt*1.29);
    const steps=Math.ceil(dt*Math.max(90,(b.speed+.75)*1.29/maxStep));
    const t=dt/steps;
    for(let i=0;i<steps;i++){
      const {speed,grounded,yaw,pitch,groundY,groundPitch}=b;
      const g=gravity(p.y,-Math.sin(yaw)*speed*Math.cos(grounded?pitch:b.launchPitch));
      const drive=grounded&&throttle>.01&&speed<(control.run?11.8:8.65);
      // Torque-limited from a start, then power-limited. Ease off as
      // the rear hub overruns the fastest cadence in this gear.
      const force=drive?throttle*(control.run?Math.min(3.71,11.8/Math.max(speed,.01)):
        Math.min(2.37,5.84/Math.max(speed,.01)))*(1-smooth(control.run?10.4:7.1,control.run?11.8:8.65,speed)):0;
      const resistance=.008*g+.0067*speed*speed;
      const braking=brake*Math.min(6.7,g*.72);
      const a=force-resistance-braking-g*Math.sin(groundPitch);
      const v=grounded?(speed<.025&&!drive?0:clamp(speed+a*t,0,maxSpeed)):speed;
      const path=.5*(speed+v)*t;
      // Grip limits lateral acceleration, so the same full-lock gesture
      // can negotiate a narrow dock or carve a broad fast turn.
      const lock=Math.atan(WHEELBASE*.54*g/(7.85+v*v));
      b.steer=damp(b.steer,turn*lock,turn?10.8:15.7,t);
      const curvature=Math.tan(b.steer)/WHEELBASE;
      const arc=path*Math.cos(grounded?groundPitch:b.launchPitch);
      // A planted foot can shuffle the bicycle clear of a dead end even
      // when there is no room to roll forward. S remains a brake.
      const pivot=turn*1.33*(1-smooth(.05,1.16,v));
      const rotation=grounded?arc*curvature+pivot*t:0;
      const angle=yaw+rotation*.5;
      const fx=-Math.sin(angle),fz=-Math.cos(angle);
      const metric=1-p.y/R;
      const side=grounded?.5*WHEELBASE*arc*curvature:0;
      // During a hop angular momentum about the shaft is conserved.
      // A rising wheel leads its original point on the rotating street.
      let drift=0;
      if(!grounded){
        const r=R-p.y,start=R-b.launchHeight;
        drift=(start-r)*(OMEGA*(start+r)+fx*speed*Math.cos(b.launchPitch))/r*t;
      }
      let x=wrap(p.x+(fx*arc+fz*side+drift)/metric,C),z=p.z+fz*arc-fx*side;
      const heading=wrap(yaw+rotation,TAU);
      let airY=p.y+(b.vy-.5*g*t)*t;
      let ok=false;
      for(let i=0;i<4;i++){
        if(!support(x,z,groundY,heading,groundPitch,track,grounded?groundY:airY,pitch))break;
        const projected=grounded?track.y:Math.max(track.y,airY);
        if(!grounded){flight.y=track.y;flight.slope=Math.sin(track.pitch)}
        const airborne=grounded?undefined:flight;
        const hit=collision(x,projected,z,heading,grounded?track.pitch:pitch,b.lean,airborne);
        if(hit.depth<.00001){ok=true;break}
        // A side swipe or a roof invalidates the planned landing range.
        // Require a clear place to set the bike down from that point.
        if(!grounded)flight.deflected=true;
        if(!grounded&&airY>p.y){
          // A roof above this position absorbs the vertical impulse.
          // The same obstruction seen from the side blocks horizontal motion.
          if(collision(x,p.y,z,heading,pitch,b.lean,flight).depth<.00001){
            let lo=p.y,hi=airY;
            for(let j=0;j<8;j++){
              const h=(lo+hi)*.5;
              if(collision(x,h,z,heading,pitch,b.lean,flight).depth<.00001)lo=h;
              else hi=h;
            }
            airY=lo;b.vy=0;ok=true;break;
          }
          collision(x,projected,z,heading,pitch,b.lean,flight);
        }
        // Resolve a glancing contact along its face. Don't allow a moving
        // pedestrian or closing gate to eject a stationary vehicle.
        if(hit.depth>maxStep+.019||!path&&!rotation&&grounded)break;
        x=wrap(x+hit.x*(hit.depth+.00001),C);
        z+=hit.z*(hit.depth+.00001);
      }
      let travelled=0;
      if(ok){
        const ds=wrap(x-p.x,C)*metric,dz=z-p.z;
        // Only the component along the rear wheel's rolling axis turns
        // the sprocket. A corrective wall slide cannot power the drive.
        const forward=clamp((ds-drift)*fx+dz*fz,0,arc);
        travelled=forward/Math.cos(grounded?groundPitch:b.launchPitch);
        b.speed=arc>1e-7?v*forward/arc:v;
        p.x=x;p.z=z;b.yaw=heading;
        b.groundY=track.y;b.groundPitch=track.pitch;
      }else{
        b.speed=0;
      }
      const wheel=grounded?travelled:path;
      b.distance+=travelled;
      b.spin-=wheel/HUB;
      b.frontSpin-=wheel/HUB/(grounded?Math.cos(b.steer):1);
      if(drive&&travelled>0){
        b.pedalling=true;
        b.crank-=travelled/HUB*gear;
        b.cadence+=travelled/HUB*gear/dt;
      }
      if(!grounded){
        b.air+=t;
        b.vy-=g*t;
        p.y=airY;
        b.pitch=attitude(pitch,b.launchPitch,b.groundPitch,b.air,t);
        if(p.y<=b.groundY+half*Math.abs(Math.sin(b.pitch)-Math.sin(b.groundPitch))){
          b.impact=Math.max(0,b.speed*Math.sin(b.groundPitch)-b.vy);
          b.grounded=true;
        }
      }
      if(b.grounded){
        p.y=b.groundY;b.pitch=b.groundPitch;b.vy=0;
      }
      b.rest=damp(b.rest??0,b.grounded&&!drive?1-smooth(.01,.87,b.speed):0,13,t);
      const bank=b.grounded?Math.atan(b.speed*b.speed*curvature/g):0;
      const tilt=damp(b.lean,bank*(1-b.rest)+.133*b.rest,12,t);
      b.lean=b.grounded?roomToLean(b,tilt):tilt;
    }
  }
  return {step,placement,free,pathFree,nearestPlacement};
}
