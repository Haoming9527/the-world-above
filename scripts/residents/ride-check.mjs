// Verify the final quantized rider against actual Aster dimensions. Origin
// 860 mm behind the front hub. Lengths are metres, angles are radians.
import * as T from 'three';
import {strict as assert} from 'node:assert';
import {readFile} from 'node:fs/promises';
import {decodeResidents} from '../../src/residents/load.js';
import {setupRide,align,seatedPedal,placeRider} from '../../src/residents/pedal.js';
import {attend,expression} from '../../src/residents/expression.js';
import {seatProfile} from './seat.mjs';

const data=await decodeResidents(await readFile(process.argv[2]||'public/residents/quay.bin'));
const fixture=seatProfile();
const UP=new T.Vector3(0,1,0);
const X=new T.Vector3(1,0,0),Z=new T.Vector3(0,0,1);
const PIVOT=new T.Vector3(0,.742,.860-.168);
const AXIS=new T.Vector3(0,1,-.364).normalize();
const drive=new T.Vector3(...fixture.bb);
drive.z=.860-drive.z;
const width=data.bones*8+8;
const mm=x=>+(x*1000).toFixed(3),deg=x=>+(x*180/Math.PI).toFixed(2);
const pose=new Float64Array(width),dq=new Float64Array(8);
const point=new T.Vector3();
const TAU=2*Math.PI;

// Orthographic projection of the crown and skirt. Sample pitch 0.5 mm.
function seatGrid(){
  const W=432,H=548;
  const grid=new Float64Array(W*H);
  const l=new Int32Array(H).fill(W),r=new Int32Array(H);
  const read=(j)=>[fixture.triangles[j]*2000+216,fixture.triangles[j+2]*2000-1400,fixture.triangles[j+1]];
  for(let i=0;i<fixture.triangles.length;i+=9){
    const [x,y,w]=read(i),[a,b,u]=read(i+3),[c,d,v]=read(i+6);
    const den=(a-x)*(d-y)-(c-x)*(b-y);
    if(Math.abs(den)<1e-6)continue;
    const left=Math.ceil(Math.min(x,a,c)),right=Math.max(x,a,c);
    const low=Math.ceil(Math.min(y,b,d)),high=Math.max(y,b,d);
    for(let yy=low;yy<=high;yy++)for(let xx=left;xx<=right;xx++){
      const f=((xx-x)*(d-y)-(yy-y)*(c-x))/den;
      const g=((yy-y)*(a-x)-(xx-x)*(b-y))/den;
      if(f< -1e-6||g< -1e-6||f+g>1.000001)continue;
      const k=yy*W+xx;
      grid[k]=Math.max(grid[k],w+(u-w)*f+(v-w)*g);
      r[yy]=Math.max(r[yy],xx);l[yy]=Math.min(l[yy],xx);
    }
  }
  function surface(p,drop){
    const x=Math.round(216+2000*p.x),y=Math.round(2000*(.86-p.z+.301*drop)-1400);
    if(x<0||y<0||x>=W||y>=H)return -1;
    return grid[y*W+x]-drop;
  }
  function depth(p,drop){
    const x=216+2000*p.x,y=Math.round(2000*(.86-p.z+.301*drop)-1400);
    return Math.min(x-l[y],r[y]-x)/2000;
  }
  return {surface,depth};
}
const leather=seatGrid();

function transform(x,y,z,q,o=0,out=point){
  const a=q[o],b=q[o+1],c=q[o+2],w=q[o+3];
  const i=q[o+4],j=q[o+5],k=q[o+6],r=q[o+7];
  const scale=2/(a*a+b*b+c*c+w*w);
  const nx=b*z-c*y+w*x+i,ny=c*x-a*z+w*y+j,nz=a*y-b*x+w*z+k;
  return out.set(x+scale*(b*nz-c*ny+w*i-r*a),y+scale*(c*nx-a*nz+w*j-r*b),z+scale*(a*ny-b*nx+w*k-r*c));
}
// Independent CPU equivalent of the survey interpolation in the GPU
// skinning pass. Compare the result to a raycast through the full leather.
function press(p,drop){
  if(!data.saddle)return;
  const v=p.y+drop,z=p.z-.301*drop;
  if(v<.716||v>.99||Math.abs(p.x)>.12)return;
  const at=500*(.152-z);
  if(at<=0||at>=132)return;
  const k=Math.floor(at),f=at-k;
  const [w,a,b,c]=data.saddle[k].map((v,i)=>.0005*((1.-f)*v+f*data.saddle[k+1][i]));
  if(w<.001||Math.abs(p.x)>w+.002)return;
  const q=Math.min(1.,Math.abs(p.x)/w),u=1.-Math.sqrt(1.-q*q);
  const top=.85+(1.-u)*a+u*c+4.*u*(1.-u)*(b-.5*(a+c));
  const side=w+.0015-Math.abs(p.x),h=top-.00065-v;
  if(h<=0||side<=0)return;
  const slide=h/Math.max(side,.0001);
  const weight=T.MathUtils.smoothstep(v,.716,.813);
  p.x+=weight*Math.sign(p.x)*side*T.MathUtils.smoothstep(slide,.22,.96);
  p.y+=weight*h*(1.-T.MathUtils.smoothstep(slide,1.04,1.8));
}
const result=[];
for(const model of data.models){
  const {ids,position,blend,finish}=model.attributes;
  const {height,drop}=model.ride;
  const gripBytes=new DataView(model.grip.buffer,model.grip.byteOffset);
  const active=[...new Set(model.indices[0].array)];
  const joint=(index,driver=index)=>transform(...model.joints[index],pose,driver*8,new T.Vector3()).multiplyScalar(height);
  function vertex(i){
    let x=position.getX(i),y=position.getY(i),z=position.getZ(i);
    if(finish.getX(i)%16===0&&(ids.getX(i)===9||ids.getX(i)===17)){
      const addr=8*(i%4096);
      if(model.grip[addr+6]){
        const key=gripBytes.getUint32(addr,true);
        x+=((key&1023)-512)/4096;
        y+=(((key>>10)&1023)-512)/4096;
        z+=(((key>>20)&1023)-512)/4096;
      }
    }
    dq.fill(0);
    for(let b=0;b<4;b++){
      const weight=blend.getComponent(i,b);
      if(weight===0)continue;
      const at=ids.getComponent(i,b)*8;
      for(let u=0;u<8;u++)dq[u]+=weight*pose[at+u];
    }
    return transform(x,y,z,dq).multiplyScalar(height);
  }
  const r=setupRide(),mat=new T.Matrix4(),look={phase:0.};
  const left=active.filter(i=>finish.getX(i)%16===5&&position.getX(i)>0);
  const right=active.filter(i=>finish.getX(i)%16===5&&position.getX(i)<0);
  const garments=active.filter(i=>finish.getX(i)%16===4&&position.getY(i)>model.joints[0][1]-.30);
  const hands=[9,17].map(b=>active.filter(i=>finish.getX(i)%16===0&&ids.getX(i)===b));
  let steering=0,minKnee=4,maxKnee=0,soleMin=1,soleMax=-1,seatClip=0;
  let arc=8,ease=1,elbow=0,gripGap=-1,ground=1,shoeWidth=1;
  let pressureGap=-1,atRest=0,roll=0,wristSwing=0;
  let leftClav=0,lower=0;
  const timeStep=.01;
  const phaseCount=96;
  for(let f=0;f<=phaseCount;f++){
    const phase=f*TAU/phaseCount;
    const angle=.095*Math.sin(phase*3.21);
    const actor={cycle:{speed:4.19,curvature:.269*Math.sin(phase*6.371)},pitch:angle,
      travel:phase*.35*50/22*model.ride.frame};
    mat.identity();align(r,f*timeStep,look,actor,model,mat,1);placeRider(mat,r);
    seatedPedal(pose,r,model);
    leftClav=Math.max(leftClav,joint(6).distanceTo(joint(6,3)),joint(14).distanceTo(joint(14,3)));
    const axis=new T.Quaternion().setFromAxisAngle(AXIS,r.steer);
    steering=Math.max(steering,Math.abs(r.steer));
    let bearing=1;
    const roadAt=mat.clone().premultiply(new T.Matrix4().makeRotationX(angle));
    // Transfer each steering-axis and hub point through the production
    // road transform. The 20 mm radius casing is seated on a 330 mm rim.
    const axle=X.clone().applyQuaternion(axis).transformDirection(roadAt);
    const hub=new T.Vector3(0,.35,.86).sub(PIVOT).applyQuaternion(axis).add(PIVOT)
      .multiplyScalar(1/height).applyMatrix4(roadAt);
    roll=Math.max(roll,Math.abs(hub.y-r.frame*(.33*Math.sqrt(1.-axle.y**2)+.02)));
    for(const i of garments){
      const p=vertex(i);
      press(p,drop);
      const surface=leather.surface(p,drop);
      if(surface<.2)continue;
      const gap=p.y-surface;
      if(p.z<.045+.301*drop&&p.z>-.097&&Math.abs(p.x)<.092&&gap>=-.008)
        bearing=Math.min(bearing,Math.abs(gap));
      seatClip=Math.max(seatClip,Math.min(-gap,leather.depth(p,drop)));
    }
    pressureGap=Math.max(pressureGap,bearing);
    for(let j=0;j<2;j++){
      const sign=j?-1:1,base=j?18:10;
      const knee=joint(base+1),foot=joint(base+2),hip=joint(base);
      const flex=knee.clone().sub(hip).angleTo(foot.clone().sub(knee));
      minKnee=Math.min(minKnee,flex);maxKnee=Math.max(maxKnee,flex);
      const mid=joint(base-2),wrist=joint(base-1),shoulder=joint(base-3);
      const bend=mid.clone().sub(shoulder).angleTo(wrist.clone().sub(mid));
      elbow=Math.max(bend,elbow);
      const a=phase+(j?0:Math.PI);
      const centre=drive.clone().add(new T.Vector3(sign*.145,.17*Math.cos(a),.17*Math.sin(a)));
      const q=new T.Quaternion().setFromAxisAngle(X,j?r.rightPitch:r.leftPitch);
      let gap=1;
      for(const i of j?right:left){
        const p=vertex(i).sub(centre).applyQuaternion(q);
        if(Math.abs(p.z)<.044&&Math.abs(p.x)<.048)gap=Math.min(gap,p.y-.01255);
        if(Math.abs(p.z)<.026&&p.y<.057)shoeWidth=Math.min(shoeWidth,.145+sign*p.x-.101);
      }
      soleMin=Math.min(soleMin,gap);soleMax=Math.max(soleMax,gap);
      const start=new T.Vector3(sign*.218,1.083,.86-.223);
      const end=new T.Vector3(sign*.307,1.103,.86-.322);
      const handle=end.clone().sub(start);
      const radial=handle.length();
      const up=UP.clone().cross(handle).normalize().applyQuaternion(axis);
      const side=handle.normalize().applyQuaternion(axis);
      const low=side.clone().cross(up);
      const thumb=side.clone().negate(),normal=UP.clone().negate().applyQuaternion(axis);
      normal.addScaledVector(thumb,-normal.dot(thumb)).normalize();
      const across=normal.clone().multiplyScalar(sign);
      const forward=thumb.clone().cross(across);
      const matrix=new T.Matrix4().makeBasis(forward,thumb,across)
        .multiply(new T.Matrix4().makeRotationY(-sign*11.5*Math.PI/180))
        .multiply(new T.Matrix4().makeRotationZ(26*Math.PI/180));
      const deviation=wrist.clone().sub(mid).angleTo(X.clone().transformDirection(matrix));
      wristSwing=Math.max(wristSwing,deviation);
      start.sub(PIVOT).applyQuaternion(axis).add(PIVOT);
      let mask=0,inside=1;
      for(const i of hands[j]){
        const p=vertex(i).sub(start);
        const along=p.dot(side)/radial;
        if(along<0.||along>1.)continue;
        const x=p.dot(up),z=p.dot(low);
        const gap=Math.hypot(x,z)-(.0155+.002*along);
        inside=Math.min(inside,gap);
        if(gap<.003)mask|=1<<Math.min(7,Math.floor((.5+Math.atan2(x,z)/TAU)*8));
      }
      arc=Math.min(arc,mask.toString(2).replaceAll('0','').length);
      ease=Math.min(ease,inside);gripGap=Math.max(gripGap,inside);
    }
  }
  // Stationary support and the transition to it. Measure the final
  // lowest tread in road coordinates after the bank and frame scaling.
  for(let k=0;k<=40;k++){
    const actor={cycle:{speed:.87*(1.-k/40),curvature:0},travel:0};
    mat.identity();align(r,3+k/60,look,actor,model,mat,1);placeRider(mat,r);
    seatedPedal(pose,r,model);
    let y=1;
    for(const i of left)y=Math.min(y,vertex(i).multiplyScalar(1/height).applyMatrix4(mat).y);
    lower=Math.min(lower,y);
    if(k===40){ground=y;atRest=r.lean}
  }
  const test=(x,name)=>assert(x,model.style+' '+name);
  test(steering>.28&&steering<=.326,'steering sweep');
  test(minKnee>.49&&maxKnee<2.12&&elbow<1.47&&wristSwing<.63,'limb angles');
  test(soleMin>-.00092&&soleMax<.00065&&shoeWidth>.002,'platform and crank clearance');
  test(pressureGap<.005&&seatClip<.0042,'saddle bearing and compression');
  test(ease>-.0005&&gripGap<.00072&&arc>=6,'grip and radial coverage');
  test(Math.abs(ground)<.00061&&lower>-.00036&&Math.abs(atRest+.133)<.0001,'foot down');
  test(roll<.00043&&leftClav<.00066,'road contact and arm attachment');
  result.push({style:model.style,knee:[deg(minKnee),deg(maxKnee)].join('–'),elbow:deg(elbow),
    wrist:deg(wristSwing),tyre:mm(roll),collar:mm(leftClav),pedal:[mm(soleMin),mm(soleMax)].join('..'),
    crank:mm(shoeWidth),rest:mm(ground),saddle:[mm(pressureGap),mm(seatClip)].join(' / '),
    handle:[mm(ease),mm(gripGap)].join('..'),arc});
}
console.table(result);

// Traverse a pair of bends, brake at 2.2 m/s², wait, then start again.
// Check the expression channels independently of the crank clock and
// require both cargo and standard bicycle motion to remain continuous.
const response=[];
for(const [id,model] of data.models.entries()){
  const look={phase:.057+.121*id,lids:3.17+.287*id,breath:5.27+.181*id};
  let reverse=0,forward=0,closure=0,mouthLow=10,mouthHigh=-10,move=0,wheelError=0;
  for(const trike of [true,false]){
    const rig=setupRide();
    const actor={id,travel:7.72+id*.39,cycle:{trike}};
    const signals=new Float32Array(6);
    const mat=new T.Matrix4();
    const eye=new T.Vector3(.18,1.55,3.16);
    let previous=0,crank=null,travel=0,blink=false,offset=0;
    const dt=1/120;
    const last=new T.Vector3();
    for(let i=0;i<=20/dt;i++){
      const t=i*dt;
      const v=t<3.4?5.72:t<6?2.2*(6.-t):t<10?0.:Math.min(5.72,1.47*(t-10.));
      actor.cycle.speed=v;
      actor.cycle.curvature=(t>1.1&&t<5.1?.052*Math.sin(Math.PI*.5*(t-1.1)):0.);
      const step=dt*(previous+v)*.5;
      if(i)actor.travel+=step;
      const priorSpin=rig.spin;
      align(rig,t,look,actor,model,mat.identity(),1);
      placeRider(mat,rig);
      seatedPedal(pose,rig,model);
      if(i){
        const omega=Math.atan2(Math.sin(rig.phase-crank),Math.cos(rig.phase-crank))/dt;
        reverse=Math.min(reverse,omega);
        forward=Math.max(forward,omega);
        wheelError=Math.max(wheelError,Math.abs((rig.spin-priorSpin)*.35*rig.frame+step));
      }
      assert(Math.abs(rig.lean)<.27&&(!trike||rig.lean===0));
      if(t>=6&&t<10)assert.equal(rig.rest,trike?0:1);
      const closed=expression(signals,look,t,actor,true)>.992;
      if(closed&&!blink&&!trike)closure++;
      blink=closed;
      mouthLow=Math.min(mouthLow,signals[0]);
      mouthHigh=Math.max(mouthHigh,signals[0]);
      attend(signals,pose,model,mat,eye,t,look,actor,9);
      const ankle=transform(...model.joints[12],pose,96).applyMatrix4(mat);
      if(i)move=Math.max(move,last.distanceTo(ankle)/dt);
      last.copy(ankle);
      previous=v;crank=rig.phase;
    }
  }
  assert(wheelError<1e-8&&move<3.75,'Tread speed and foot continuity');
  assert(forward<9.2&&reverse> -13,'Crank rate');
  assert(closure>=3&&mouthHigh-mouthLow>.19&&mouthHigh-mouthLow<.66,'Blink and lip animation');
  response.push({model:model.style,closures:closure,mouthRange:+(mouthHigh-mouthLow).toFixed(3),
    reverseRPM:Math.round(60*reverse/TAU),forwardRPM:Math.round(60*forward/TAU),
    peakAnkleMS:+move.toFixed(3),wheelSlipMM:mm(wheelError)});
}
console.table(response);
