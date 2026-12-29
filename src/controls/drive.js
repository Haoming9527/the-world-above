import * as T from 'three';
import {clamp,mix} from '../base/space.js';

// A reversible two-landing drive. The same simulated car carries the floor,
// doorway, camera and acoustic source. All distances in metres, times in s.
export const OPENING=1.24, LEAF_TIME=1.434;
export const rise=x=>x*x*x*(10+x*(6*x-15));
export const rate=x=>30*x*x*(x-1)*(x-1);
export const accel=x=>60*x*(2*x*x-3*x+1);

export function liftSeconds(metres){
  // Choose the duration from the exact extrema of the minimum-jerk profile.
  const d=Math.abs(metres);
  return Math.max(1.875*d/6,Math.sqrt(10*Math.sqrt(3)/3*d/1.12),Math.cbrt(60*d/1.75));
}

export function liftDrive(stops,initial=1,signal=()=>{}){
  if(!(stops[1]>stops[0]))throw Error('The upper stop must be above the well.');
  const seconds=liftSeconds(stops[1]-stops[0]);
  let cursor=0,doors=0,quiet=0,hold=0;
  const drive={
    stops,seconds,from:initial,target:initial,h:stops[initial],phase:'parked',gap:0,speed:0,velocity:0,acceleration:0,
    reset,advance,request,
    get dock(){return drive.phase==='moving'?-1:drive.from},
    get busy(){return drive.phase==='moving'||drive.phase==='locking'||drive.phase==='closing'},
    get onboard(){return drive.phase==='open'||drive.phase==='opening'},
    get openWidth(){return drive.gap*OPENING}
  };
  function reset(i=initial,open=false){
    cursor=quiet=hold=0;doors=open?1:0;
    Object.assign(drive,{h:stops[i],phase:open?'open':'parked',speed:0,velocity:0,acceleration:0,from:i,target:i,gap:doors});
  }
  function set(phase){
    drive.phase=phase;cursor=0;quiet=0;hold=0;
    if(phase==='opening'||phase==='closing')signal('liftDoor',drive);
  }
  function request(i){
    if((i!==1&&i!==0)||drive.phase==='moving')return false;
    if(i===drive.from){
      quiet=0;
      if(drive.onboard)return false;
      drive.target=i;set('opening');return true;
    }
    if(drive.busy)return false;
    drive.target=i;
    if(doors>0)set('closing');else set('locking');
    return true;
  }
  function advance(dt,blocked=false,attended=false){
    if(dt<=0)return;
    if(blocked&&(drive.phase==='closing'||drive.phase==='locking')){
      drive.target=drive.from;set('opening');
    }
    switch(drive.phase){
      case 'opening':
        doors=Math.min(1,doors+dt/LEAF_TIME);
        if(doors===1)set('open');
        break;
      case 'open':
        quiet=(blocked||attended)?0:quiet+dt;
        if(quiet>11)set('closing');
        break;
      case 'closing':
        doors=Math.max(0,doors-dt/LEAF_TIME);
        if(doors===0)set(drive.target===drive.from?'parked':'locking');
        break;
      case 'locking':
        hold+=dt;
        if(hold>=.285)set('moving');
        break;
      case 'moving':{
        cursor+=dt;
        const u=clamp(cursor/seconds,0,1),delta=stops[drive.target]-stops[drive.from];
        drive.h=mix(stops[drive.from],stops[drive.target],rise(u));
        drive.velocity=rate(u)*delta/seconds;
        drive.acceleration=accel(u)*delta/(seconds*seconds);
        drive.speed=Math.abs(drive.velocity)/6;
        if(u>=1){
          drive.h=stops[drive.target];drive.from=drive.target;
          signal('chime',drive);set('opening');
        }
        break;
      }
    }
    drive.gap=rise(doors);
  }
  return drive;
}

// A well's origin is the centre of the landing threshold, with +Z into the
// car. This frame belongs to the supporting building rather than to the rider.
export function connectLift({prefix,stops,x,z,yaw=0,user,barriers,actions,sound,titles,initial=1,point,notify=true}){
  const c=Math.cos(yaw),s=Math.sin(yaw);
  const p=user.p;
  const dx=()=>(p.x-x)*c-(p.z-z)*s, dz=()=>(p.z-z)*c+(p.x-x)*s;
  const socket=(X,H,Z)=>point(x+X*c+Z*s,H,z-X*s+Z*c);
  const soundAt=(name,motor)=>{
    const pos=socket(0,motor.h+2.06,.18);
    if(pos.distanceToSquared(user.camera.position)<2704)
      sound.play(name,pos,name==='chime'?.715:.78);
  };
  const motor=liftDrive(stops,initial,soundAt);
  const gate=(X,Z,w,d,active=null)=>barriers.box(x+X*c+Z*s,z-X*s+Z*c,w,d,stops[0]-.4,stops[1]+3,yaw,active);
  for(const side of [-1,1]){
    gate(side*1.349,1.313,.478,2.85);
    gate(side*1.1,.053,.96,.326);
  }
  gate(0,2.536,2.78,.365);
  // An open car at the other stop must never release this landing.
  gate(0,.071,OPENING,.291,()=>motor.gap<.985||Math.abs(p.y-motor.h)>.168);
  const aligned=()=>!user.flight&&Math.abs(p.y-motor.h)<.155;
  const inside=()=>aligned()&&Math.abs(dx())<1.11&&dz()>.155&&dz()<2.377;
  const aboard=()=>inside()&&dz()>.571;
  const nearDoor=(i)=>!user.flight&&Math.abs(p.y-stops[i])<.176&&Math.abs(dx())<2.81&&dz()<.078&&dz()>-3.64;
  function summon(i){
    if(!motor.request(i))return false;
    if(i!==motor.from)return {message:'Lift arriving'};
  }
  for(let i=0;i<2;i++){
    const enabled=()=>nearDoor(i)&&!(motor.target===i&&(motor.busy||motor.onboard));
    const id=prefix+'-call-'+i,call=()=>summon(i);
    actions.add({id,point:socket(0,stops[i]+1.421,-.113),label:'Call lift',enabled,radius:.975,reach:3.22,sound:'call',use:call});
    actions.add({id:id+'-plate',point:socket(-.886,stops[i]+1.16,-.129),label:'Call lift',enabled,radius:.384,reach:2.42,sound:'call',use:call});
  }
  const ahead=new T.Vector3();
  let showExit=0;
  actions.add({
    id:prefix+'-ride',enabled:()=>aboard()&&motor.onboard&&showExit===0,
    point:()=>user.camera.getWorldDirection(ahead).add(user.camera.position),
    label:()=>'Ride to '+titles[1-motor.from],radius:.556,
    use:()=>{if(!motor.request(1-motor.from))return false;sound.play('call',socket(-.866,motor.h+1.17,.255))}
  });
  const well={
    x,z,yaw,stops,motor,inside,aboard,
    update(dt){
      const close=aligned()&&Math.abs(dx())<.904,passenger=inside();
      const sensing=close&&dz()>-.402&&dz()<.515;
      showExit=passenger?Math.max(0,showExit-dt):0;
      const prior=motor.phase;
      motor.advance(dt,sensing,passenger||nearDoor(motor.from));
      if(passenger)p.y=motor.h;
      if(notify&&passenger&&motor.phase==='opening'&&prior==='moving'){
        showExit=5.2;
        const exitDot=-Math.sin(user.yaw)*s-Math.cos(user.yaw)*c;
        actions.notice(titles[motor.from]+(exitDot>0?'  ·  Turn around to step out':''));
      }
    },
    support(q,priorY){
      const a=(q.x-x)*c-(q.z-z)*s,b=(q.z-z)*c+(q.x-x)*s;
      if(Math.abs(a)>1.17||b<-.112||b>2.45)return false;
      if(Math.abs(priorY-motor.h)<.167){q.y=motor.h;return true}
      return false;
    }
  };
  return well;
}
