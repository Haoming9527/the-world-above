import {V,tau,clamp,mix,smooth,materials,coat} from './skin.js';
import {cachedSkin} from './cache.js';
import {buildVisitorRig} from './rig.js';
import {track,outbound,inbound,outEnd,inEnd,landingYaw} from './path.js';

const {sin,cos,max,min,exp}=Math;
const PERCH=-1.423,PREP=.176,SETTLE=.286;
const wrapped=(a,b,t)=>a+Math.atan2(sin(b-a),cos(b-a))*t;
const pulse=(x,a,b,c,d)=>smooth(a,b,x)*smooth(d,c,x);

// The gaps between head saccades matter more than the micro-movements.
// The third eyelid sweeps horizontally across the eye during some turns.
const scan=[
  [0,-.484,-.052,.074],[.85,-.162,.193,-.081],[1.47,-.816,.21,-.151],
  [2.36,.281,.104,.034],[2.918,.078,-.421,.104],[3.59,-.327,-.165,-.005],
  [4.55,-.365,.139,.174],[5.72,-.741,.11,.15],[6.051,-.773,-.077,.15],
  [6.66,.117,.191,.057],[7.813,.762,-.047,.163],[8.13,.823,.016,-.09],
  [9.43,.266,.115,-.037],[10.01,-.688,.166,.097],[10.54,-.836,.295,-.154],
  [11.86,-1.142,.027,.011],[12.59,-.74,-.103,.05],[12.859,-.43,-.463,.092],
  [13.71,.231,.009,-.043],[14.19,.164,.23,-.096],[14.87,-.22,.22,.074],
  [15.554,-.832,.072,.221],[16.36,-.536,.179,-.016],[17.4,-.484,-.052,.074]
];
function glance(t,p,alert,viewer,travel){
  const local=(t+.047*sin(.76*t))%18.26;
  let i=0;
  while(i<scan.length-1&&local>=scan[i+1][0])i++;
  const b=scan[i],a=scan[max(0,i-1)];
  const s=local-b[0];
  const u=smooth(0,.065+.034*Math.abs(b[1]-a[1]),s);
  const turn=mix(a[1],b[1],u);
  const lift=mix(a[2],b[2],u);
  // The nearer eye sees more of a visitor than the tip of the bill.
  // Keep scanning but bias the turn towards a real nearby face. Passing
  // either end of the rail or crouching changes the angle independently.
  let aim=0,high=0;
  if(viewer&&alert){
    const x=viewer.x-travel.position.x,z=viewer.z;
    const C=cos(travel.rotation.y),S=sin(travel.rotation.y);
    const range=max(.09,Math.hypot(x,z));
    const side=Math.tanh(8*(C*x-S*z));
    aim=side*clamp(-.211-1.13*(S*x+C*z)/range,-1.142,.824);
    high=clamp(Math.atan2(viewer.y-.069,range)-.241,-.297,.374);
  }
  p.look=mix(turn,aim,.64*alert)+.013*sin(t*5.7);
  p.tilt=mix(lift,high,.61*alert)+.008*cos(t*4.5);
  p.roll=mix(a[3],b[3],u)+.009*cos(t*6.1);
  p.blink=i%3===1?pulse(s,0,.026,.033,.072):0;
}
const calls=[2.104,5.11,12.97,19.373,21.88];
function song(t,p){
  const q=t%29.751;
  let age=Infinity,breath=0;
  for(const call of calls){
    if(q>=call)age=q-call;
    breath+=pulse(q-call,-.179,-.025,.116,.334);
  }
  // Rise through the ankles before the two syllables. Both foot targets
  // remain on the timber, and the tail balances the small shift forward.
  p.hipY+=2.18*breath;
  p.hipZ-=1.27*breath;
  p.flick+=.106*breath;
  p.fan+=.097*breath;
  p.voice=pulse(age,0,.021,.048,.087)+.63*pulse(age,.127,.145,.176,.208);
  p.tilt+=p.voice*.083;
  return t-age;
}

function rest(t,p,travel,alert,landed,viewer){
  const start=landed?landingYaw:PERCH;
  const first=landed?1.061:4.19;
  const clock=t%23.76;
  let x=0,yaw=t<23.76?start:PERCH,jump=0,crouch=0,load=0,lean=0;
  const hops=[[first,.051,-1.036],[9.47,.008,-1.758],[17.782,-.046,-1.236],[21.032,0,PERCH]];
  for(const [at,destination,facing] of hops){
    const since=clock-at;
    if(since<-.079)break;
    const duration=.124;
    const f=clamp(since/duration);
    const velocity=(destination-x)*1000/duration;
    x=mix(x,destination,f);
    yaw=wrapped(yaw,facing,smooth(0,1,f));
    jump=.5*9.81*duration*duration*f*(1-f);
    crouch=pulse(since,-.079,-.036,-.024,.003)+.84*pulse(since,.123,.148,.153,.24);
    // Match the ballistic velocity on both sides of the contact. Only
    // the breast and folded legs move during the initial push and braking.
    const speed=.5*9.81*duration;
    const extend=.00994/speed,brake=.84*extend;
    const push=smooth(-.079,-.038,since)*(1-clamp(1+since/extend)**2);
    const stop=(1-(1-clamp((since-duration)/brake))**2)*smooth(.237,.157,since);
    load=push+.84*stop;
    lean=.5*velocity*(stop*brake-push*extend);
    if(f<1)break;
  }
  travel.position.set(x,jump,0);
  travel.rotation.y=yaw;
  const breath=sin(t*13.71+.19*sin(1.704*t))+.26*sin(26.14*t);
  const flick=t%3.719;
  const twitch=pulse(flick,.41,.48,.53,.683);
  p.pitch=.478+.011*breath+.019*sin(2.25*t)+.094*alert-.115*crouch;
  p.hipY=37.6+.37*breath+.58*sin(3.04*t)-4.97*load+1.07*alert;
  p.hipX=cos(yaw)*lean;
  p.hipZ=-.61*sin(2.64*t)-.58*crouch+sin(yaw)*lean;
  p.flick=.038*sin(3.165*t)+.141*twitch+.183*crouch+.068*alert;
  p.rudder=.055*sin(t*3.47);
  p.sway=.023*sin(t*1.83);
  p.lift=jump*171;
  p.fan=.061+.087*twitch;
  glance(t,p,alert,viewer,travel);
  return song(t,p);
}

function blendPose(p,a,b,f){
  for(const key of Object.keys(a))p[key]=mix(a[key],b[key]??0,f);
  for(const key of Object.keys(b))if(!(key in a))p[key]=b[key]*f;
}
function launch(s,p,travel,prep){
  // The last 32 ms drive the girdle 18.88 mm forward and 13.76 mm
  // upwards. Its velocity at toe-off is the first flight spline tangent.
  const load=smooth(-.143,-.059,s);
  const push=clamp((s+.032)/.032)**2;
  const lean=load*(1-smooth(-.032,0,s));
  const phase=smooth(-PREP,-.051,s);
  const f={
    pitch:.413-.117*load-.018*lean,hipY:37.6-7.48*load+13.76*push,
    hipZ:7.38*load-18.88*push,look:.132,tilt:.101,roll:0,blink:0,
    sway:.043,spread:smooth(-.067,-.001,s),phase:0,beat:.82,
    fan:.071+.607*smooth(-.089,0,s),flick:.138+.113*lean
  };
  blendPose(p,prep.pose,f,phase);
  travel.position.set(prep.x,0,0);
  travel.rotation.y=prep.yaw;
}

function airborne(time,p,travel,leaving,prep,controls){
  const s=leaving?time:time-inEnd;
  track(leaving?prep.knots:inbound,time,travel.position,controls);
  const start=leaving?smooth(0,.152,s):1;
  const braking=leaving?0:smooth(-.435,-.035,s);
  const clearance=leaving?smooth(0,.135,s):smooth(0,-.103,s);
  if(leaving)travel.position.x+=prep.x;
  travel.rotation.y=leaving?wrapped(prep.yaw,controls.angle,start):
    wrapped(controls.angle,landingYaw,smooth(-.089,0,s));
  const phase=tau*(14.317*s+.79*(1-exp(-3.19*Math.abs(s)))*Math.sign(s)+.069*sin(s*6.78));
  const bound=leaving?pulse(s,.673,.743,.814,.908)+.76*pulse(s,1.362,1.421,1.524,1.619):0;
  const power=1-.803*bound;
  p.phase=phase;
  p.beat=mix(leaving?.82:.476,power,clearance);
  p.spread=1-.72*bound;
  p.bank=controls.bank;
  p.pitch=mix(.296,mix(.102+controls.elevation,.643,braking),start)+.011*sin(phase)*power*clearance;
  p.hipY=37.6+(leaving?6.28*(1-start):4.72*braking)-.64*sin(phase-.24)*clearance;
  p.hipZ=leaving?-11.5*(1-start):-3.1*braking;
  p.sway=leaving?.043*(1-start):0;
  p.look=mix(.132,controls.bank*.337,start);
  p.tilt=mix(.101,controls.elevation*.62-.047-.145*braking,start);
  p.tuck=leaving?smooth(.008,.094,s):smooth(-.106,-.325,s);
  p.reach=leaving?0:pulse(s,-.281,-.163,-.086,0);
  p.lift=leaving?0:p.reach*3.35;
  p.fan=leaving?mix(.678,.24,start)+.36*Math.abs(controls.bank):.23+.674*braking;
  p.flick=leaving?mix(.138,-.13,start)-.049*bound:-.122-.193*braking+.361*smooth(-.113,-.003,s);
  p.rudder=-.281*controls.bank;
}
function touchdown(s,p,travel){
  const settle=pulse(s,0,.042,.051,.155);
  const q=smooth(0,SETTLE,s);
  p.pitch=mix(.643,.478,q)-.191*settle;
  // Decelerate over 26 ms through the hock while both feet stay planted.
  const stop=1-(1-clamp(s/.026))**2;
  p.hipY=mix(42.32-8.84*stop,37.6,smooth(.036,.172,s));
  p.hipZ=mix(-3.1-13*Math.hypot(.86,.549)*stop,0,smooth(.036,.232,s));
  p.look=-.484*q;p.tilt=mix(-.55,-.044,q);p.roll=.083*q;
  p.fan=.061+.843*(1-q);p.flick=.046*(1-q)+.142*settle;
  p.spread=smooth(.138,.004,s);
  p.beat=.476*smooth(.148,0,s);
  travel.position.set(0,0,0);travel.rotation.y=landingYaw;
}

export function controller(model,light){
  const {body,travel,pose}=model;
  const origin=V(),observer=V(),controls={};
  let mode='perch',epoch=0,last=-Infinity,lastCall=-Infinity,near=0;
  let prep,returnAt=0,visits=0,landed=false,announce=false;
  function update(t,dt,viewer,options={}){
    let sound='';
    const night=(light?.uniforms?.uNight?.value??0)>.68;
    if(t<last||!Number.isFinite(last)){
      mode=night?'away':'perch';epoch=t;lastCall=-Infinity;near=0;visits=0;
      returnAt=t;landed=false;announce=false;
    }
    last=t;
    body.getWorldPosition(origin);
    if(viewer)observer.subVectors(viewer,origin);
    const d=viewer?Math.hypot(observer.x-travel.position.x,observer.z,observer.y-.064):Infinity;
    const home=!viewer||(observer.z>2.803&&observer.z<10.797&&
      observer.x>-3.66&&observer.x<4.86&&observer.y>-1.11&&observer.y<1.94);
    const close=options.forceAway||night||d<1.12;
    body.visible=true;
    const p={};
    let s=t-epoch;
    if(mode==='away'){
      if(home&&!night&&!options.forceAway&&t>=returnAt){
        epoch=t;s=0;mode='return';announce=false;
      } else {body.visible=false;return '';}
    }
    if(mode==='return'&&s>=inEnd+SETTLE){
      mode='perch';epoch+=inEnd+SETTLE;s=t-epoch;
      lastCall=-Infinity;landed=true;near=0;
    }
    if(mode==='perch'){
      near=close?near+min(.095,max(0,dt)):max(0,near-2.6*max(0,dt));
      const note=rest(s,p,travel,smooth(1.97,.76,d),landed,viewer?observer:null);
      if(note>lastCall+.001){
        lastCall=note;
        if(s-note<.112&&!night)sound='call';
      }
      const trigger=near>mix(.221,1.38,smooth(.43,1.12,d))||options.forceAway||night;
      if(trigger&&travel.position.y===0){
        mode='launch';epoch=t+PREP;
        const yaw=travel.rotation.y,knots=outbound.slice();
        knots[0]=[0,0,0,0,-1.18*sin(yaw),.86,-1.18*cos(yaw)];
        prep={x:travel.position.x,yaw,pose:{...p},knots};
        announce=false;
      }
    }else if(mode==='launch'){
      if(s<0)launch(s,p,travel,prep);
      else if(s<=outEnd){
        airborne(s,p,travel,true,prep,controls);
        if(!announce){announce=true;sound='fly';}
      }else{
        body.visible=false;mode='away';
        returnAt=t+69+22*(1+sin(++visits*2.194));
        return '';
      }
    }else if(mode==='return'){
      if(s<inEnd){
        airborne(s,p,travel,false,null,controls);
        if(!announce&&s>inEnd-.294){announce=true;sound='fly';}
      }else touchdown(s-inEnd,p,travel);
    }
    pose(p);
    return sound;
  }
  function setLightField(room){
    // The room finish is assembled after the geometry. Attach the live
    // six-direction field before the first shader is compiled.
    const local=model.mesh.material[coat].userData.local;
    if(room?.movingLight)local.birdField=room.movingLight;
  }
  return {body,mesh:model.mesh,update,setLightField};
}

export async function createVisitor(assets,rig){
  const prepared=materials(assets,rig);
  const geometry=await cachedSkin();
  return controller(buildVisitorRig(assets,rig,false,geometry,prepared),rig);
}
