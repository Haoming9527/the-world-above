// Check real-time timing and pivot continuity outside the rendering loop.
import * as T from 'three';
import {readFile} from 'node:fs/promises';
import {strict as assert} from 'node:assert';
import {decodeResidents} from '../../src/residents/load.js';
import {expression,attend,greeting} from '../../src/residents/expression.js';
const data=await decodeResidents(await readFile(process.argv[2]||'public/residents/quay.bin'));
const signals=new Float32Array(6);
const identity=new T.Matrix4();
const near=new T.Vector3(.74,1.58,1.51);
function pivot(bind,q,at){
  const a=new T.Quaternion().fromArray(q,at);
  const d=new T.Quaternion().fromArray(q,at+4).multiply(a.clone().conjugate());
  const p=new T.Vector3(d.x,d.y,d.z).multiplyScalar(2./a.lengthSq());
  return new T.Vector3().fromArray(bind).applyQuaternion(a.normalize()).add(p);
}
const report=[];
for(const [id,m] of data.models.entries()){
  const look={phase:.184+.05*id,lids:3.47+.23*id,breath:5.15+.27*id};
  let full=-1,start=-1,end=-1,cycles=0,drift=0,peak=0,pitch=0;
  let longest=0;
  const actor={id,walk:1};
  const service={id:63,service:true,greet:.84};
  for(let ms=0;ms<24000;ms++){
    const closed=expression(signals,look,ms*.001,actor,true);
    assert(closed>=0&&closed<=1&&signals.every(Number.isFinite));
    peak=Math.max(peak,Math.abs(signals[2]));
    pitch=Math.max(pitch,Math.abs(signals[3]));
    if(start===-1&&closed>.045)start=ms;
    if(start!==-1&&closed===1){
      if(full===-1)full=ms;
      end=ms;
    }
    if(start!==-1&&closed<.036){
      if(full!==-1&&start>0){
        assert(full-start>=47&&full-start<=68);
        assert(end-full>=8&&end-full<=11);
        assert(ms-end>=107&&ms-end<=130);
        longest=Math.max(longest,ms-start);cycles++;
      }
      start=full=end=-1;
    }
    if(ms%47)continue;
    const width=data.bones*8+8,index=(ms/47)%data.walk;
    const pose=m.motion.slice(width*index,width*(index+1));
    const anchor=pivot(m.joints[4],pose,32);
    attend(signals,pose,m,identity,near,ms*.001,look,service,near.lengthSq());
    drift=Math.max(drift,anchor.distanceTo(pivot(m.joints[4],pose,32)));
    assert(pose.every(Number.isFinite));
  }
  assert(cycles>=3&&drift<.000002&&peak<.0862&&pitch<.052);
  report.push({actor:m.style,cycles,blinkMs:longest,eyeYaw:(peak*180/Math.PI).toFixed(2),
    eyePitch:(pitch*180/Math.PI).toFixed(2),pivotMicrometres:(drift*1.e6).toFixed(3)});
}
const look={};
let starts=0,duration=0,previous=-1;
for(let i=0;i<3000;i++){
  const t=i*.01,actor={id:63,service:true,greet:t<1||t>15&&t<20?0:.86};
  const frame=greeting(look,actor,t);
  if(frame>=0&&previous<0)starts++;
  if(frame>=0)duration++;
  previous=frame;
}
assert.equal(starts,2,'One wave per approach');
assert(duration>=372&&duration<=376,'Greeting length');
console.table(report);
console.log('Independent approaches',starts);

