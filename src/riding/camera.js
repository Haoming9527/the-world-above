import {Euler,Quaternion,Vector3} from 'three';
import {C,TAU,clamp,damp,groundQuat,mix,smooth,toSHZ,toXYZ,wrap} from '../base/space.js';
import {defaultFov} from '../controls/walk.js';

// Sweep the near plane from the rider to the lens. The barrier grid is in
// arc length, not world X. Work in a continuous chart across the meridian.
function sightLine({world,barriers,crowd}){
  const origin=new Vector3(),end=new Vector3(),point=new Vector3();
  let dx,dy,dz,r,stop;
  function visit(items){
    if(!items)return;
    for(const o of items){
      const x=wrap(origin.x-o.x,C),z=origin.z-o.z;
      const low=o.low-origin.y-r,high=o.high-origin.y+r;
      if(low>Math.max(0,dy)||high<Math.min(0,dy))continue;
      let enter=0,leave=stop;
      if(Math.abs(dy)>1e-8){
        enter=Math.max(enter,(dy>0?low:high)/dy);
        leave=Math.min(leave,(dy>0?high:low)/dy);
      }
      if(o.r!==undefined){
        // Vertical cylinder. Only the interval between both roots is solid.
        const a=dx*dx+dz*dz,b=x*dx+z*dz,d=x*x+z*z-(o.r+r)**2;
        if(a<1e-12){if(d>0)continue}
        else{
          const disc=b*b-a*d;
          if(disc<0)continue;
          const root=Math.sqrt(disc);
          enter=Math.max(enter,(-b-root)/a);
          leave=Math.min(leave,(-b+root)/a);
        }
      }else{
        // The same axes as Barriers.resolve, with padding for the corners
        // of the camera frustum. Test thin panels even at glancing angles.
        const a=o.a+r,b=o.b+r,u=x*o.c-z*o.s,v=x*o.s+z*o.c;
        const du=dx*o.c-dz*o.s,dv=dx*o.s+dz*o.c;
        if(Math.abs(du)<1e-8){if(Math.abs(u)>a)continue}
        else{
          const t=-u/du,h=a/Math.abs(du);
          enter=Math.max(enter,t-h);leave=Math.min(leave,t+h);
        }
        if(Math.abs(dv)<1e-8){if(Math.abs(v)>b)continue}
        else{
          const t=-v/dv,h=b/Math.abs(dv);
          enter=Math.max(enter,t-h);leave=Math.min(leave,t+h);
        }
      }
      if(enter>leave||o.active&&!o.active())continue;
      // Other people can briefly overlap the subject in the foreground.
      // Only the lens itself must stay outside their volume. Treating a
      // passing shoulder as a wall cuts 3 m off a side view in one frame.
      if(leave<1&&(crowd?.bodies?.includes(o)||crowd?.traffic?.includes(o)))continue;
      stop=enter;
    }
  }
  return (pivot,eye,radius)=>{
    toSHZ(pivot,origin);toSHZ(eye,end);
    dx=wrap(end.x-origin.x,C);dy=end.y-origin.y;dz=end.z-origin.z;
    r=radius;stop=1;
    visit(barriers.huge);
    // Adjacent grid cells have overlapping margins. Walk the cells once
    // and query nearby trees and the uppermost deck under the sight line.
    const steps=Math.max(1,Math.ceil(pivot.distanceTo(eye)/.25));
    let previous;
    for(let i=0;i<=steps&&i<=stop*steps+1;i++){
      const t=i/steps;
      point.set(wrap(origin.x+t*dx,C),origin.y+t*dy,origin.z+t*dz);
      const key=Math.floor(point.x/8)*65536+Math.floor(point.z/8);
      if(key!==previous){visit(barriers.grid.get(key));previous=key}
      visit(world.obstacles?.(point));
      if(world.surface?.(point.x,point.z,point.y)>point.y-r){
        stop=Math.min(stop,Math.max(0,(i-1)/steps));break;
      }
    }
    return stop;
  };
}

// Lift a low orbit just above nearby heads before the near plane reaches
// them. Measure distance to the actual footprint in the local tangent plane.
function passAbove(eye,crowd,r,point){
  if(!crowd?.bodies?.length&&!crowd?.traffic?.length)return;
  toSHZ(eye,point);
  let lift=0;
  function check(bodies){
    if(!bodies)return;
    for(const o of bodies){
      const gap=o.high+r+.093-point.y;
      if(gap<=0||point.y<o.low-r)continue;
      const x=wrap(point.x-o.x,C),z=point.z-o.z;
      const d=o.r!==undefined?Math.hypot(x,z)-o.r:
        Math.hypot(Math.max(0,Math.abs(x*o.c-z*o.s)-o.a),Math.max(0,Math.abs(x*o.s+z*o.c)-o.b));
      lift=Math.max(lift,gap*(1-smooth(r+.052,r+1.21,d)));
    }
  }
  check(crowd.bodies);check(crowd.traffic);
  if(lift>0)toXYZ(point.x,point.y+lift,point.z,eye);
}

export function createBikeCamera(app){
  const {camera,user,settings}=app,clear=sightLine(app);
  const oldEye=new Vector3(),oldAim=new Quaternion(),pivot=new Vector3();
  const base=new Vector3(),seat=new Vector3(),arm=new Vector3(),goal=new Vector3();
  const rim=new Quaternion(),aim=new Quaternion(),q=new Quaternion(),angles=new Euler(0,0,0,'YXZ');
  let third=false,blend=0,elapsed=0,fade=0,oldFov;
  let blocked=false,availability=1;
  let pan=0,tilt=0,targetPan=0,targetTilt=0,idle=0,follow=0,extension=1,grade=0,turn=0;
  let h=0,pace=0,pulse=0,kick=0,drop=0;
  function transition(seconds){
    oldEye.copy(camera.position);oldAim.copy(camera.quaternion);oldFov=camera.fov;
    elapsed=0;fade=settings.reduce?.13:seconds;
  }
  function reset(){
    fade=0;pan=tilt=targetPan=targetTilt=idle=0;
    blocked=false;availability=1;
  }
  function mount(state){
    reset();transition(state.pickup?.88:.51);
    follow=state.yaw;grade=state.pitch;turn=state.lean;
    h=state.p.y;extension=1;pace=pulse=kick=drop=0;
    state.third=third;state.hideRider=true;state.mountBlend=0;
    blend=state.viewBlend=third?1:0;
  }
  function dismount(state){
    transition(.44+.2*state.viewBlend);
    state.hideRider=true;state.mountBlend=0;
  }
  function toggle(state){
    third=state.third=!third;
  }
  function look(dx,dy){
    targetPan=third||blend>0?wrap(targetPan-dx,TAU):clamp(targetPan-dx,-1.65,1.65);
    targetTilt=third?clamp(targetTilt-dy,-.83,.51):clamp(targetTilt-dy,-.94,1.18);
    idle=0;
  }
  function finish(fov,dt,margin){
    // A teleport invalidates a pending handoff. A dismount, by contrast,
    // can include several walking steps around the corner of a building.
    if(fade&&camera.position.distanceToSquared(oldEye)>100)fade=0;
    if(fade){
      elapsed+=dt;
      const t=smooth(0,fade,elapsed);
      camera.position.lerp(oldEye,1-t);
      camera.position.lerp(pivot,1-clear(pivot,camera.position,margin));
      camera.quaternion.slerp(oldAim,1-t);
      fov=mix(oldFov,fov,t);
      if(elapsed>=fade)fade=0;
    }
    if(Math.abs(camera.fov-fov)>1e-5){
      camera.fov=fov;camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld();
    user.world.copy(camera.position);
    camera.getWorldDirection(user.forward);
    user.up.set(0,1,0).applyQuaternion(camera.quaternion);
  }
  function update(state,dt){
    if(!state){
      // Walking updates the unmodified target first. Interpolate toward
      // that live pose, including any turn or input during the handoff.
      if(fade){pivot.copy(camera.position);finish(camera.fov,dt,.123)}
      return;
    }
    const {p,yaw,speed,crank}=state,still=settings.reduce;
    idle+=dt;
    if(idle>1.2&&speed>.45){
      targetPan=damp(targetPan,0,3.55,dt);targetTilt=damp(targetTilt,0,3.55,dt);
    }
    const t=clamp(dt/(still?.16:.56),0,1);
    blend=clamp(blend+(third?t:-t),0,1);
    const mixView=smooth(0,1,blend);
    // In orbit, track the shortest angular delta through the rear view.
    // Only recenter after the rider starts moving again.
    if(blend>0)pan=wrap(pan+wrap(targetPan-pan,TAU)*(1-Math.exp(-29*dt)),TAU);
    else{
      targetPan=clamp(targetPan,-1.65,1.65);
      pan=damp(clamp(pan,-1.65,1.65),targetPan,39,dt);
    }
    tilt=damp(tilt,targetTilt,34,dt);
    const lag=wrap(follow-yaw,TAU)*Math.exp(-dt*8.8);
    follow=yaw+(still?0:clamp(lag,-.265,.265));
    grade=damp(grade,state.pitch,13,dt);
    turn=damp(turn,state.lean,16,dt);
    pace=damp(pace,smooth(1,12,speed),4,dt);
    pulse=damp(pulse,!still&&state.pedalling&&state.grounded?smooth(.5,3,speed):0,10,dt);

    // A damped suspension in the rider's neck takes the edge off joints
    // between paving stones. Preserve the trajectory of an actual hop.
    h=state.grounded?p.y+clamp((h-p.y)*Math.exp(-dt*19),-.089,.089):p.y;
    if(dt>0&&state.impact>0&&!still)kick+=Math.min(.48,state.impact*.088);
    const decay=Math.exp(-dt*11);
    drop=(drop+kick*dt)*decay;kick*=decay;

    groundQuat(p.x,rim);user.flightQuat.copy(rim);
    toXYZ(p.x,h,p.z,base);
    toXYZ(p.x,h+1.5,p.z,pivot);
    const portrait=1-smooth(.42,1,camera.aspect);
    const fov=defaultFov(camera.aspect);
    // The swept-back grips sit 297 mm forward of centre and 1.093 m
    // above the road. Leave room for the nearer grip in a tight turn.
    const pitch=clamp(-.285+tilt+grade*.9,-1.46,1.34);
    const firstFov=Math.max(fov,66,Math.min(95,360/Math.PI*Math.atan(.465/camera.aspect)));
    const rearFov=Math.max(fov,58);
    // Counter-lean the upper body slightly. Most of the angular bank is
    // stabilized by the rider's head, independently of the eye position.
    const bank=turn*.76;
    aim.copy(rim).multiply(anglesToQuat(grade,yaw,bank));
    seat.set(.006*pulse*Math.sin(crank),1.5-drop+.004*pulse*Math.sin(2*crank),
      .12+.09*portrait).applyQuaternion(aim).add(base);

    // Keep the camera on the rider's side of walls. Retract immediately,
    // then ease out as space opens up again. If a full chase camera won't
    // fit, use the cockpit rather than showing the inside of the rider.
    const wide=firstFov+4;
    const radius=Math.max(.123,camera.near*Math.hypot(1,Math.hypot(1,camera.aspect)*Math.tan(wide*Math.PI/360))+.03);
    const chasePitch=-.225+clamp(tilt,-.83,.51)+grade*.62;
    const reach=3.66+.32*portrait+.24*smooth(0,.32,grade);
    let view=0,distance=0;
    if(mixView>0){
      aim.copy(rim).multiply(anglesToQuat(chasePitch,follow+pan,0));
      arm.set(0,0,reach).applyQuaternion(aim).add(pivot);
      passAbove(arm,app.crowd,radius+.025,base);
      const limit=clear(pivot,arm,radius+.025);
      extension=Math.min(limit,damp(extension,limit,4.7,dt),extension+dt*1.08);
      if(limit-extension<.0001)extension=limit;
      // A static wall must settle into a whole view. Use separate
      // release and retract distances so curb jitter cannot leave the
      // lens hovering in the middle of the rider's shoulder fade.
      const room=extension*reach;
      blocked=room<(blocked?1.47:1.245);
      availability=clamp(availability+(blocked?-1:1)*dt/(still?.072:.21),0,1);
      view=mixView*smooth(0,1,availability)*smooth(.75,1.16,room);
      distance=view*extension;
    }else{
      extension=availability=1;
      blocked=false;
    }
    goal.copy(seat);
    if(distance){
      goal.lerp(pivot,view).lerp(arm,distance);
      if(distance<1)passAbove(goal,app.crowd,radius,base);
    }
    const safe=distance===1?1:clear(pivot,goal,radius);
    camera.position.copy(pivot).lerp(goal,safe);
    state.viewBlend=distance*safe;
    const facing=mix(yaw,follow,view)+mix(clamp(pan,-1.65,1.65),pan,mixView)+(still?0:.1*turn*(1-view));
    camera.quaternion.copy(rim).multiply(anglesToQuat(mix(pitch,chasePitch,view),facing,still?0:turn*mix(.142,.044,view)));
    finish(mix(firstFov,rearFov,view)+(still?0:3.65*pace),dt,radius);
    state.mountBlend=fade?smooth(0,fade,elapsed):1;
    state.hideRider=state.viewBlend<.116||camera.position.distanceToSquared(pivot)<.4**2;
  }
  function anglesToQuat(pitch,yaw,roll){return q.setFromEuler(angles.set(pitch,yaw,roll))}
  return {mount,dismount,toggle,look,update,reset};
}
