// Check the ray from each fitted eye after animation and float packing.
// Targets are independently expressed in room space, including a
// translated and tilted section of cylinder and non-uniform actor width.
import {strict as assert} from 'node:assert';
import {expression,attend} from '../../src/residents/expression.js';
import * as T from 'three';
import {readFile} from 'node:fs/promises';
import {decodeResidents} from '../../src/residents/load.js';

const data=await decodeResidents(await readFile(process.argv[2]||'public/residents/quay.bin'));
function centreOf(m,side){
  const {position,lids,finish}=m.attributes,q=new T.Vector3(),v=new T.Vector3();let n=0;
  for(let i=0;i<position.count;i++){
    if(finish.getX(i)%16!==1||Math.sign(position.getX(i))!==side)continue;
    q.add(v.fromBufferAttribute(position,i)).addScaledVector(v.fromBufferAttribute(lids,i),-1/data.lids);
    n++;
  }
  return q.multiplyScalar(1/n);
}
function DQ(pose,index=40){
  const q=new T.Quaternion().fromArray(pose,index),d=new T.Quaternion().fromArray(pose,index+4);
  d.multiply(q.clone().conjugate());return new T.Matrix4().makeRotationFromQuaternion(q.clone().normalize())
    .setPosition(new T.Vector3(d.x,d.y,d.z).multiplyScalar(2/q.lengthSq()));
}

// Locate the lower jaw against workwear in the moving head pose.
// Include the upper edge of each panel, even on an alternate costume.
// The distance to a triangle is measured after the same weighted dual
// quaternion transform as the renderer.
function collar(m){
  const {position:p,finish:f,ids,blend:w}=m.attributes, ix=m.indices[0].array;
  const face=i=>ids.getX(i)===5&&f.getX(i)%16===0&&p.getY(i)<m.joints[5][1]+.009&&p.getZ(i)>m.joints[5][2]+.061;
  const panel=i=>[3,6].includes(f.getX(i)%16)&&p.getY(i)>m.joints[4][1]-.192&&Math.abs(p.getX(i))<.193;
  const take=test=>{
    const list=[];
    for(let i=0;i<ix.length;i+=3)if(test(ix[i])||test(ix[i+1])||test(ix[i+2]))list.push(ix[i],ix[i+1],ix[i+2]);
    return list;
  };
  const jaw=take(face),cloth=take(panel),parts=Array.from(new Set(jaw.concat(cloth)));
  const points=new Map(parts.map(i=>[i,new T.Vector3()]));
  const a=new T.Quaternion(),b=new T.Quaternion(),c=new T.Quaternion(),v=new T.Vector3(),q=new Float64Array(8);
  const vertices=Array.from(new Set(jaw));
  let gap=10;
  function pose(cue){
    for(const i of parts){
      q.fill(0);
      for(let j=0;j<4;j++){
        const wt=w.getComponent(i,j);
        if(wt===0)continue;
        const s=ids.getComponent(i,j)*8;
        for(let k=0;k<8;k++)q[k]+=wt*cue[s+k];
      }
      a.fromArray(q);b.fromArray(q,4).multiply(c.copy(a).conjugate());
      const offset=v.set(b.x,b.y,b.z).multiplyScalar(2/a.lengthSq());
      points.get(i).fromBufferAttribute(p,i).applyQuaternion(a.normalize()).add(offset);
    }
    const shell=new T.Box3();
    for(const id of jaw)shell.expandByPoint(points.get(id));
    const tri=new T.Triangle(),box=new T.Box3(),hit=new T.Vector3();
    for(let i=0;i<cloth.length;i+=3){
      tri.set(points.get(cloth[i]),points.get(cloth[i+1]),points.get(cloth[i+2]));
      box.makeEmpty().expandByPoint(tri.a).expandByPoint(tri.b).expandByPoint(tri.c);
      if(!shell.intersectsBox(box.expandByScalar(gap)))continue;
      for(const id of vertices){
        const a=points.get(id);
        if(!box.containsPoint(a))continue;
        const d=tri.closestPointToPoint(a,hit).distanceTo(a);
        gap=Math.min(gap,d);
      }
    }
  }
  assert.ok(jaw.length&&cloth.length);
  return {pose,millimetres:()=>+(gap*1000).toFixed(2)};
}

// Interpolate each clip at 120 Hz and look for snaps in gaze or
// turn rate. This sweep includes every entry into and exit from a cue.
function angularMotion(m,start,len,look,actor,view){
  const size=data.bones*8+8;
  const cueLength=actor.id===63?1.87:2*look.breath;
  const k=Math.ceil(cueLength*120);
  const viewer=new T.Vector3(.19,1.595,1.4).applyMatrix4(view);
  const signals=new Float32Array(6);
  let peak=0,ocular=0,accel=0,previous=null,a0;
  for(let i=0;i<k;i++){
    const f=len*i/k,j=Math.floor(f),blend=f-j;
    const time=cueLength*(2+i/k-look.phase);
    const pose=m.motion.slice((start+j)*size,(start+j+1)*size);
    const b=(start+(j+1)%len)*size;
    for(let l=0;l<size;l++)pose[l]+=blend*(m.motion[b+l]-pose[l]);
    expression(signals,look,time,actor,true);
    attend(signals,pose,m,view,viewer,time,look,actor,4);
    const axis=new T.Vector3(0,0,1).transformDirection(DQ(pose));
    const x=signals[2]+signals[4],y=signals[3]+signals[5];
    const where=new T.Vector3(x,y,Math.sqrt(1.-x*x-y*y)).transformDirection(DQ(pose));
    const gain=180*k/(cueLength*Math.PI);
    if(previous){
      const d=axis.angleTo(previous.axis)*gain;
      peak=Math.max(peak,d);
      if(i>1)accel=Math.max(accel,Math.abs(d-a0)*120);
      ocular=Math.max(ocular,where.angleTo(previous.where)*gain);
      a0=d;
    }
    previous={axis,where};
  }
  return {head:+peak.toFixed(2),eye:+ocular.toFixed(2),accel:+accel.toFixed(2)};
}

const results=[];
for(const [id,word] of [[3,'counter'],[5,'counter'],[51,'trade'],[53,'trade'],[63,'hello'],[55,'study'],[56,'study']]){
  const m=data.models[id%8],size=data.bones*8+8,[start,len]=m.cues[word];
  const check=collar(m);
  const centres=[-1,1].map(side=>centreOf(m,side));
  const width=1+.031*Math.sin(id+1);
  const look={phase:.172+.033*id,lids:4.54,breath:6.2,scale:new T.Vector3(width,1.,1.)};
  const signals=new Float32Array(6);
  const reading=word==='study';
  const room=new T.Matrix4().compose(new T.Vector3(730.,49.,8944.),
    new T.Quaternion().setFromEuler(new T.Euler(.01,id*.63,-.26)),new T.Vector3(1,1,1));
  const view=room.clone().scale(look.scale);
  const actor={id,service:!reading,greet:.93,carriage:false,matrix:room};
  const angles=[],errors=[],spots=[];
  let drift=0,quantized=0,sightX=0,sightY=0,low=100,top=0,lookups=0;
  for(let j=0;j<len;j++)for(const dx of [-.207,0,.207])for(const z of [.86,1.35,1.96]){
    const pose=m.motion.slice((start+j)*size,(start+j+1)*size);
    const head=DQ(pose);
    const down=-new T.Vector3(0,0,1).transformDirection(head).y;
    const neck=new T.Vector3().fromArray(m.joints[4]);
    const origin=neck.clone().applyMatrix4(DQ(pose,32));
    const time=2*look.breath*(5+j/len-look.phase);
    const viewer=new T.Vector3(dx*z,1.607+.054*Math.cos(.57*j),z).applyMatrix4(room);
    const blink=expression(signals,look,time,actor,true);
    const target=viewer.clone();
    if(reading){
      const u=.5+.5*Math.sin(.49*time+look.phase*6.28);
      target.set((id===55?.0965:-.018)+.52*width*signals[2],id===55?.8193:.7704,.725-.038*u).applyMatrix4(room);
    }
    const clip=((time/(2.*look.breath)+look.phase)%1);
    const beat=id<8?.713:.741;
    const shiftTarget=!reading&&id!==63&&Math.abs(clip-beat)<.127;
    const item=shiftTarget&&Math.abs(clip-beat)<=.037;

    // Only the held poses have a fixed target. Continue testing
    // the neck through the lift and return phases.
    if(item)target.fromArray({3:[.071,1.014,.902],5:[.025,1.056,1.132],51:[-.059,1.075,.889],53:[.091,1.052,.848]}[id]).applyMatrix4(room);
    attend(signals,pose,m,view,viewer,time,look,actor,viewer.distanceToSquared(new T.Vector3().setFromMatrixPosition(room)));
    if(dx===0&&z===1.35)check.pose(pose);
    const shift=neck.applyMatrix4(DQ(pose,32)).distanceTo(origin);
    drift=Math.max(drift,shift);
    if(reading&&down<(id===55?.468:.51)){lookups++;continue}
    if(blink>.4||(shiftTarget&&!item))continue;
    const frame=view.clone().multiply(DQ(pose));
    const directions=[],want=[];
    for(let eye=0;eye<2;eye++){
      const at=centres[eye].clone().applyMatrix4(frame);
      const gaze=[2,3].map(k=>{
        const packed=Math.fround(signals[k]+Math.round(8192*signals[k+2]));
        const turn=Math.floor(packed+.5);
        const g=packed-turn+(2*eye-1)*turn/8192;
        quantized=Math.max(quantized,Math.abs(g-signals[k]-(2*eye-1)*signals[k+2]));
        return g;
      });
      const [x,y]=gaze;
      sightX=Math.max(sightX,Math.abs(x));sightY=Math.max(sightY,Math.abs(y));
      const q=new T.Quaternion(-.5*y,.5*x,0,Math.sqrt(1-.25*(x*x+y*y)));
      const dir=new T.Vector3(0,0,1).applyQuaternion(q).transformDirection(frame);
      const ideal=target.clone().sub(at).normalize();
      directions.push(dir);want.push(ideal);
      angles.push(dir.angleTo(ideal)*180/Math.PI);
      if(reading){
        const local=room.clone().invert(),p=at.clone().applyMatrix4(local),d=dir.clone().transformDirection(local);
        p.addScaledVector(d,((id===55?.8193:.7704)-p.y)/d.y);
        spots.push(Math.abs(p.x-(id===55?.0965:-.018))<.104&&Math.abs(p.z-.641)<.139);
        low=Math.min(low,p.z);top=Math.max(top,p.z);
      }
    }
    const actual=directions[0].angleTo(directions[1]);
    const ideal=want[0].angleTo(want[1]);
    errors.push(Math.abs(actual-ideal)*180/Math.PI);
  }
  const quantile=(a,f)=>+a.sort((x,y)=>x-y)[Math.floor((a.length-1)*f)].toFixed(4);
  const motion=angularMotion(m,start,len,look,actor,view);
  assert.ok(motion.head<62&&motion.eye<145&&motion.accel<480,'Discontinuity in head or eye motion');
  results.push({id,read:reading,lookups,samples:angles.length,jaw:check.millimetres(),p50:quantile(angles,.5),p95:quantile(angles,.95),
     binocular:quantile(errors,.5),eyes:quantile(errors,.95),quantized:+(quantized*1.e6).toFixed(1),
     page:spots.length?+((spots.filter(Boolean).length/spots.length).toFixed(3)):1,
     drift:+(drift*1.e6).toFixed(3),x:+(sightX).toFixed(3),y:+(sightY).toFixed(3),range:reading?[low,top].map(n=>+n.toFixed(3)).join('..'):'-'});
}
console.table(results);

for(const row of results){
  assert.ok(row.jaw>20,'Jaw approached the collar');
  assert.ok(row.samples>550,'Too few active sight lines');
  assert.ok(row.p50<.45&&row.p95<1.5,'Off-target fixation');
  assert.ok(row.eyes<.02,'Inconsistent convergence');
  assert.ok(row.quantized<125,'Packed eye movement lost precision');
  assert.ok(row.page>.985,'Desk fixation missed the document');
  assert.ok(row.x<.109&&row.y<.157,'Eye outside checked aperture');
  assert.ok(row.drift<.18,'Neck pivot drift in micrometres');
  if(row.read)assert.ok(row.lookups>20,'Missing pauses to look up');
}

