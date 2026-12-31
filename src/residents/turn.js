import * as T from 'three';
import {TAU,Y,clamp,mix,smooth,wrap} from '../base/space.js';

// Mean of both lip margins during the two notes in the logical yaw
// frame. The turn toward a nearby listener carries her chin to the left.
const gateMouth=[.008,1.509,.146],benchMouth=[.059,1.525,.131];
export const replyMouth=atGate=>atGate?gateMouth:benchMouth;

const pace=.884,release=.49;
export const yawRate=5.92;
// The damped torso trails the moving bench bearing by about 1/yawRate.
// Place the returning foot where the idle clip will resume.
export const recoverAfter=pace+release-1/yawRate;

// Commit to each pair of steps. Small changes in attention during the
// two chimes must never reverse a shoe in mid-air.
function pair(state,to,returning){
  state.from=state.to;
  const span=returning?1.46:1.074;
  state.to=state.from+clamp(to-state.from,-span,span);
  if(Math.abs(state.to-state.from)<.216&&!returning)state.to=state.from;
  state.time=0;
  state.returning=returning;
}
// Advance with the shift, even outside the view and shadow frusta.
export function standingTurn(actor,dt,base,bearing,attention,pending,ready,recovery){
  const target=base+bearing*attention;
  if(!ready||dt<0||dt>1){actor.plant=null;return target}
  let turn=actor.plant;
  if(!turn){
    if(!attention)return target;
    turn=actor.plant={balance:0,origin:actor.yaw,anchor:actor.yaw,end:1,to:0};
    pair(turn,.727*wrap(base+bearing-actor.yaw,TAU),false);
  }
  turn.attention=attention;
  turn.time+=dt;
  if(turn.time>=pace){
    const follow=attention>.89&&Math.abs(wrap(target-turn.origin-turn.to,TAU))>.69;
    if(!turn.returning&&attention<.61)pair(turn,wrap(recovery-turn.origin,TAU),true);
    else if(follow||(turn.returning&&pending&&attention>0)){
      // If the next tug catches the end of the return, restart from
      // the exact planted angles, including any change of instance frame.
      turn.origin=turn.anchor;
      turn.to*=turn.end;
      pair(turn,turn.to+.727*wrap(base+bearing-turn.origin-turn.to,TAU),false);
    }else if(turn.returning&&!attention&&turn.time>pace+release){
      actor.plant=null;
      return target;
    }
  }
  const ease=turn.returning&&turn.time>.73;
  turn.balance=clamp(turn.balance+dt*(ease?-2.38:3.71),0,1);
  const phase=turn.time/pace;
  // Return to the unaltered standing clip once its idle sway catches up.
  const settle=turn.returning?smooth(pace,pace+release,turn.time):0;
  turn.anchor=turn.origin+settle*turn.to
    +smooth(.97,1,settle)*wrap(actor.yaw-turn.origin-turn.to,TAU);
  turn.end=1-settle;
  const first=mix(turn.from,turn.to,smooth(.131,.456,phase));
  const last=mix(turn.from,turn.to,smooth(.554,.879,phase));
  turn.left=turn.end*(turn.to>turn.from?first:last);
  turn.right=turn.end*(turn.to>turn.from?last:first);
  // Limit both twist and speed if the listener circles behind her.
  const centre=turn.origin+.5*(first+last);
  const aim=centre+clamp(wrap(target-centre,TAU),-.749,.749);
  return actor.yaw+clamp(wrap(aim-actor.yaw,TAU),-.61,.61);
}

const local=new T.Quaternion(),dual=new T.Quaternion(),yaw=new T.Quaternion();
const result=new T.Quaternion(),guide=new T.Quaternion();
const pivot=new T.Vector3(),offset=new T.Vector3(),origin=new T.Vector3();
const body=new T.Vector3(),limb=new T.Vector3(),dir=new T.Vector3();
const axis=new T.Vector3(),knee=new T.Vector3(),bend=new T.Vector3();
const legs=[10,18].map(i=>({i,hip:new T.Vector3(),foot:new T.Vector3(),a:0,b:0,angle:0}));
function unpack(pose,i){
  local.fromArray(pose,i*8);
  const scale=2/local.length();
  local.normalize();
  dual.fromArray(pose,i*8+4).multiply(local.conjugate());
  local.conjugate();
  return origin.set(dual.x,dual.y,dual.z).multiplyScalar(scale);
}
function write(pose,i,q,xyz){
  q.toArray(pose,i*8);
  dual.set(.5*xyz.x,.5*xyz.y,.5*xyz.z,0).multiply(q).toArray(pose,i*8+4);
}
function move(pose,i,rotation,translation){
  unpack(pose,i).applyQuaternion(rotation).add(translation);
  write(pose,i,local.premultiply(rotation),origin);
}

const hinge=new T.Euler();
// Rotate a connected region around a posed joint. Both ends of each
// shared seam see the same transformation even while the gait advances.
function adjust(pose,joints,i,end,x,y,z){
  unpack(pose,i);
  pivot.fromArray(joints[i]).applyQuaternion(local).add(origin);
  yaw.setFromEuler(hinge.set(x,y,z,'YXZ'));
  offset.copy(pivot).applyQuaternion(yaw).negate().add(pivot);
  for(let k=i;k<=end;k++)if(k<10||k>=14)move(pose,k,yaw,offset);
}

// Balance the sidestep over the planted sole. The arriving shoulder
// yields first, the near elbow folds and the far arm counterbalances.
// Do not re-time the baked step or disturb its heel and toe contacts.
export function passClearance(pose,{joints},actor,look){
  const side=actor.brace,weight=Math.abs(side);
  const phase=TAU*(actor.travel/look.stride+look.phase);
  const stride=Math.cos(phase-.12)*actor.walk;
  // Some people tuck the forearm high while others chiefly turn the
  // shoulder. The preference is stable across each resident's encounters.
  const tuck=.5+.5*Math.sin(TAU*3*look.phase);
  const energy=weight*(.53+.72*tuck*tuck);
  adjust(pose,joints,1,17,-.049*weight,.107*weight*stride,.125*side);
  adjust(pose,joints,4,5,.073*weight,-.107*weight*stride,-.094*side);
  for(let i=7;i<=15;i+=8){
    const sign=i===7?1:-1;
    const near=side*sign>0;
    const drive=-sign*stride;
    const flex=energy*(near?1.08-.16*drive:.25+.118*drive);
    adjust(pose,joints,i,i+2,energy*(near?.029-.164*tuck:.034-.08*drive),0,
      sign*(near?.025:.129)*weight-.096*side);
    adjust(pose,joints,i+1,i+2,-flex,-sign*flex*.113,0);
    adjust(pose,joints,i+2,i+2,.17*flex,-sign*flex*.19,-sign*flex*.14);
  }
}

// A brief look over the shoulder. Turn the upper body around the
// moving thorax, then the head about the transformed base of the neck.
// The foot locks, pelvis, stride timing and original arm swing survive.
export function glanceAtRider(pose,{joints},angle){
  adjust(pose,joints,2,17,0,.27*angle,0);
  adjust(pose,joints,4,5,0,.73*angle,0);
}
function link(pose,joints,i,a,b,angle){
  guide.setFromAxisAngle(Y,angle);
  pivot.fromArray(joints[i]);
  limb.fromArray(joints[i+1]).sub(pivot).normalize().applyQuaternion(guide);
  result.setFromUnitVectors(limb,dir.subVectors(b,a).normalize()).multiply(guide);
  write(pose,i,result,pivot.applyQuaternion(result).negate().add(a));
}

// Rotate within the original instance. Its non-uniform width scale must
// remain stationary or even the loaded heel would describe an ellipse.
export function plantFeet(pose,{joints},actor){
  const {from,to,time,anchor,left,right}=actor.plant;
  const phase=time/pace,step=to-from,side=Math.sign(step);
  const strength=step===0?0:.65+.35*smooth(0,.755,Math.abs(step));
  const shoulders=wrap(actor.yaw-anchor,TAU);
  const centre=.5*(left+right);
  const pelvis=centre+clamp(.48*(shoulders-centre),-.258,.258);
  const sway=side*strength*smooth(.005,.256,phase)*(2*smooth(.272,.688,phase)-1)*(1-smooth(.724,.994,phase));
  const bendIn=strength*smooth(.011,.223,phase)*(1-smooth(.765,.981,phase));
  body.set(.033*sway,-.0056*bendIn-.0012*sway*sway,.005*sway).applyAxisAngle(Y,pelvis);

  // Find each stamped footprint and bend the loaded leg just enough to
  // reach it. Ball and heel share the exact same rigid motion.
  for(let j=0;j<2;j++){
    const leg=legs[j],{i,foot,hip}=leg;
    const lead=side===(1-2*j);
    const flight=lead?smooth(.074,.511,phase):smooth(.515,.952,phase);
    leg.angle=j===0?left:right;
    const height=4*flight*(1-flight)*strength*(lead?.022:.018);
    yaw.setFromAxisAngle(Y,leg.angle);
    offset.set(0,height,0);
    move(pose,i+2,yaw,offset);
    move(pose,i+3,yaw,offset);
    const patch=pose.length-8+4*j;
    pose[patch+3]=4+leg.angle;
    pivot.fromArray(pose,patch).applyQuaternion(yaw).add(offset).toArray(pose,patch);
    unpack(pose,i+2);
    foot.fromArray(joints[i+2]).applyQuaternion(local).add(origin);
    unpack(pose,0);
    hip.fromArray(joints[i]).applyQuaternion(local).add(origin).applyAxisAngle(Y,pelvis);
    leg.a=limb.fromArray(joints[i+1]).distanceToSquared(pivot.fromArray(joints[i]));
    leg.b=limb.distanceToSquared(pivot.fromArray(joints[i+2]));
    const reach=Math.sqrt(leg.a)+Math.sqrt(leg.b)-.0012;
    const h=reach*reach-(hip.x+body.x-foot.x)**2-(hip.z+body.z-foot.z)**2;
    // Ease into the reach limit over the last 1.8 mm to avoid a stiff
    // knee on touchdown. Keep the exact standing height at rest.
    const limit=foot.y+Math.sqrt(h)-hip.y;
    const cushion=Math.max(0,.0018-Math.abs(body.y-limit));
    body.y=Math.min(body.y,limit)-cushion*cushion/.0072*smooth(0,.093,bendIn+Math.abs(shoulders-centre));
  }
  for(let j=0;j<2;j++){
    const {i,hip,foot,a,b,angle}=legs[j];
    hip.add(body);
    const d=axis.subVectors(foot,hip).length();
    axis.normalize();
    const along=(a-b+d*d)/(2*d);
    const direction=mix(pelvis,angle,.44);
    bend.set((1-2*j)*.088,0,1).applyAxisAngle(Y,direction);
    bend.addScaledVector(axis,-axis.dot(bend)).normalize();
    knee.copy(hip).addScaledVector(axis,along).addScaledVector(bend,Math.sqrt(Math.max(0,a-along*along)));
    link(pose,joints,i,hip,knee,pelvis);
    link(pose,joints,i+1,knee,foot,direction);
  }
  // Share the lead of the shoulders between the lumbar and thoracic
  // joints, keeping the neck and hat on the original clip.
  yaw.setFromAxisAngle(Y,pelvis);
  for(let i=0;i<18;i++){
    if(i>=10&&i<=13)continue;
    if(i>0&&i<=3){
      unpack(pose,i);
      pivot.fromArray(joints[i]).applyQuaternion(local).add(origin);
      offset.copy(pivot).applyQuaternion(yaw);
      yaw.setFromAxisAngle(Y,mix(pelvis,shoulders,i/3));
      body.add(offset.sub(pivot.applyQuaternion(yaw)));
    }
    move(pose,i,yaw,body);
  }
}

export function clearApron(pose,{joints},actor){
  if(actor.id!==63||!actor.service||actor.cycle||actor.seat||actor.matrix)return;
  const weight=1-smooth(0,.3,actor.walk??(actor.travel?1:0));
  if(!weight)return;
  const shoulders=actor.plant?wrap(actor.yaw-actor.plant.anchor,TAU):0;
  const balance=actor.plant?smooth(0,1,actor.plant.balance):0;
  // Give the apron room to follow the changing thighs. The hanging arm
  // drifts out at the shoulder. A raised greeting hand keeps its arc.
  for(let i=7;i<=15;i+=8){
    unpack(pose,i+2);
    const h=pivot.fromArray(joints[i+2]).applyQuaternion(local).add(origin).y;
    const lift=i===7?.101+.008*balance:-.04-.036*balance;
    const angle=lift*weight*(1-smooth(.974,1.213,h));
    if(!angle)continue;
    unpack(pose,i);
    pivot.fromArray(joints[i]).applyQuaternion(local).add(origin);
    yaw.setFromAxisAngle(dir.set(0,0,1).applyAxisAngle(Y,shoulders),angle);
    offset.copy(pivot).applyQuaternion(yaw).negate().add(pivot);
    for(let k=i;k<=i+2;k++)move(pose,k,yaw,offset);
  }
}

// The shoe contact plane follows the grade, while gravity continues to
// act radially. Rotate the upper chain back about its moving hip centre.
// The slight uphill inclination is shared by the head and both arms.
export function upright(pose,{joints},tilt){
  if(tilt.w>.99999999)return;
  unpack(pose,0);
  pivot.fromArray(joints[0]).applyQuaternion(local).add(origin);
  guide.copy(tilt).invert();
  yaw.identity().slerp(guide,1.16);
  offset.copy(pivot).applyQuaternion(yaw).negate().add(pivot);
  for(let i=0;i<18;i++)if(i<10||i>=14)move(pose,i,yaw,offset);
}
