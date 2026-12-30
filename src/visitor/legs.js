import * as T from 'three';
import {V,Q,random,tau,legUV,bodyUV,coat,horn,tube} from './skin.js';

const TIBIA=27,TARSUS=17.8;
const {sqrt}=Math;
const matrix=new T.Matrix4();
const X=V(1,0,0),Y=V(),Z=V(),U=V();
function segment(bone,from,to){
  Y.subVectors(to,from).normalize();
  Z.crossVectors(X,Y).normalize();
  U.crossVectors(Y,Z);
  bone.position.copy(from);
  bone.quaternion.setFromRotationMatrix(matrix.makeBasis(U,Y,Z));
}

function toes(skin,foot,s){
  const uv=(u,v)=>legUV(.32+.64*u,.06+.53*v);
  const pink=[1.06,1.081,1.16],sides=8;
  const flexors=[],ids=new Set([foot.userData.slot]);
  const heel=skin.p.length;
  tube(skin,'Heel pad',foot,horn,[
    [0,1.3,2.21,0],[0,1.3,1.66,1.34,1.1,pink],[0,1.3,0,2.04,1.3,pink],
    [0,1.3,-1.59,1.73,1.12,pink],[0,1.28,-2.3,0]
  ],12,uv);
  for(let i=heel+1;i<skin.p.length;i+=3)if(skin.p[i]<.21)skin.p[i]=0;
  // Three anterior toes and a shorter opposing hallux. Keep each digit's
  // actual pad on the support plane, allowing for the curve of the tube.
  for(const [digit,x,z,k] of [['I',-1.29,8.47,.96],['II',-6.44,-9.03,.75],['III',-.29,-12.29,.83],['IV',7.84,-8.38,.79]]){
    const start=skin.p.length,rows=[];
    function center(f,h,r,tint){
      const lateral=s*x*(f*.81+.19*f*f);
      return [lateral,h,z*f,k*r,k*r*.858,tint];
    }
    for(const [f,h,r] of [
      [0,1.36,1.12],[.136,1.47,1.08],[.26,.99,1.14],[.33,.914,1.15],[.39,.956,.991],
      [.53,1.335,.906],[.62,.87,1.058],[.68,.863,1.096],[.74,.944,.97],[.831,1.204,.849],
      [.92,.924,1.038],[.969,.967,.971],[1,1.057,.655]
    ])rows.push(center(f,h,r,pink));
    const digitBase=skin.bone(foot,'Proximal '+digit);
    const tip=skin.bone(digitBase,'Distal '+digit);
    ids.add(digitBase.userData.slot);ids.add(tip.userData.slot);
    const dir=V(s*x,0,z).normalize();
    const angle=Math.atan2(s*x,Math.abs(z))*(z<0?1:-1);
    const axis=V(dir.z,0,-dir.x);
    const pivot=V(...rows[6].slice(0,3));
    flexors.push({digitBase,tip,pivot,axis,angle});
    tube(skin,'Digit '+digit,digitBase,horn,rows,sides,uv,[0,1,0],tip);
    const claw=[
      center(.964,1.033,.66,.807),center(1.038,1.31,.581,.685),center(1.134,1.62,.458,.53),
      center(1.221,1.41,.334,.446),center(1.271,1.08,.221,.387),center(1.312,.621,.141,.306),
      center(1.336,.03,0,.238)
    ];
    const clawStart=skin.p.length;
    tube(skin,'Claw '+digit,tip,horn,claw,7,(u,v)=>legUV(.4*u,.87+.05*v),[0,1,0]);
    if(skin.cache)continue;
    let min=Infinity;
    for(let i=start+1;i<clawStart;i+=3)min=Math.min(min,skin.p[i]);
    // The fleshy pads flatten against the cap while the short
    // phalanges arch a little clear of the wood between them.
    for(let i=start+1;i<clawStart;i+=3){
      const j=Math.floor((i-start)/(3*(sides+1)));
      const contact=j===2||j===3||j===6||j===7||j===10;
      const h=Math.max(0,skin.p[i]-min-.12);
      skin.p[i]=contact&&h<.21?0:h;
    }
    for(let i=clawStart+1;i<skin.p.length;i+=3)skin.p[i]-=.03;
  }
  const sweep=Q(),vertical=V(0,1,0),anchor=V(0,1.36,0),q=V();
  function rotate(bone,pivot){
    q.copy(pivot).applyQuaternion(bone.quaternion);
    bone.position.subVectors(pivot,q);
  }
  function set(close){
    // The outer toes gather as the ankle folds. The short distal joints
    // flex back towards the pad. The claw remains fixed to the last joint.
    for(const {digitBase,tip,pivot,axis,angle} of flexors){
      sweep.setFromAxisAngle(vertical,angle*.81*close);
      digitBase.quaternion.setFromAxisAngle(axis,.238*close).premultiply(sweep);
      rotate(digitBase,anchor);
      tip.quaternion.setFromAxisAngle(axis,.857*close);
      rotate(tip,pivot);
    }
  }
  return {set,ids};
}

function leg(skin,s){
  const knee=skin.bone(skin.base,s>0?'Right knee':'Left knee');
  const hock=skin.bone(skin.base,s>0?'Right hock':'Left hock');
  const foot=skin.bone(skin.base,s>0?'Right foot':'Left foot');
  tube(skin,'Feathered shank',knee,coat,[
    [0,0,0,0],[0,4,0,3.7],[0,8,0,4.5],[0,14,0,3.95],[0,19,0,3.19],
    [0,21.84,0,2.61],[0,24.17,0,2.03],[0,25.6,0,1.74],[0,26.7,0,1.23]
  ].map(([x,y,z,r])=>[x,y,z,r,r,[.96-.019*y,.93-.023*y,.91-.024*y]]),12,(u,v)=>bodyUV(s>0?.04+.144*u:.78+.16*u,.35-.161*v));
  const seed=random(s>0?741:94);
  for(let j=0;j<121;j++){
    // The shank narrows into the hock. Short, parted tufts lay back
    // along the whole taper and leave the scales of the tarsus exposed.
    const angle=tau*seed(),at=13.21+10.53*seed();
    const width=.029+.133*seed(),length=Math.min(27.5-at,2.64+2.29*seed());
    const tone=.74+seed()*.59;
    skin.patch('Tibial down',knee,coat,1,2,(u,v)=>{
      const a=angle+(u-.5)*width*2*(1-v)+.046*v;
      const y=at+v*length;
      const r=4.38-(y-11)*.144-.061*Math.max(0,y-19)-.411+1.184*v;
      const uv=bodyUV(.12+.04*(u-.5),.46-.191*v);
      const normal=V(Math.cos(a),.184,Math.sin(a)).normalize();
      return [Math.cos(a)*r,y,Math.sin(a)*r,uv,[tone*.793,tone*.652,tone*.568],0,normal];
    },{flip:true,plume:(u,v)=>[v,.78]});
  }
  const rows=[[-1.03,0],[-.74,.91],[-.34,1.33],[.25,1.47],[.89,1.44],[1.52,1.15]];
  for(let j=0;j<7;j++){
    const t=1.76+j*2.02;
    rows.push([t,1.123-.026*j],[t+.41,1.079-.026*j],[t+1.68,1.065-.026*j]);
  }
  rows.push([15.96,.968],[16.97,1.091],[17.81,1.19],[18.34,.88],[18.83,0]);
  tube(skin,'Scaled tarsus',hock,horn,rows.map(([y,r])=>[0,y,0,r,r*.939,[1.04,1.018,1.06]]),10,legUV);
  const digits=toes(skin,foot,s);

  // A flat cap supports a staggered stance. Set the right foot just
  // ahead of the left and retain the same targets throughout each hop.
  const K=V(),H=V(),P=V(),pole=V(),along=V(),target=V(),rest=V(s*9.92,0,.77-4.17*s);
  function solve(trunk,tuck,reach,travel){
    // Foot targets live outside the moving torso. The hock folds behind the
    // knee, then swings up under the flank when the foot is off the rail.
    K.set(s*7.55,-7.5,-5.56).applyQuaternion(trunk.quaternion).add(trunk.position);
    target.set(s*6.24,-11.16,25.67).applyQuaternion(trunk.quaternion).add(trunk.position);
    foot.position.copy(rest);
    foot.position.z-=reach*10.32;
    foot.position.y+=travel;
    foot.position.lerp(target,tuck);
    foot.rotation.set((trunk.rotation.x-2.626)*tuck+.139*reach,-s*(.184+.03*s+.18*reach),s*.086*tuck,'YXZ');
    digits.set(tuck+.049*travel*(1-reach)*(1-tuck));
    P.set(0,1.46,0).applyQuaternion(foot.quaternion).add(foot.position);
    along.subVectors(P,K);
    const d=along.length();
    along.divideScalar(Math.max(.001,d));
    pole.crossVectors(along,X).normalize();
    const proj=(d*d+TIBIA*TIBIA-TARSUS*TARSUS)/(2*Math.max(.001,d));
    const bend=sqrt(Math.max(0,TIBIA*TIBIA-proj*proj));
    H.copy(K).addScaledVector(along,proj).addScaledVector(pole,bend);
    segment(knee,K,H);segment(hock,H,P);
    return d;
  }
  return {knee,hock,foot,digits,solve,K,H,P};
}
export const buildLegs=skin=>[leg(skin,-1),leg(skin,1)];
