// Project the actual surveyed entrance normals and the visible width
// of each run in the opening shot. Pixel coordinates use a 1920x1080
// backing store. This is a geometric diagnosis, before optical occlusion.
import {PerspectiveCamera,Euler,Vector3} from 'three';
import {readFileSync,writeFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';
import {estate} from '../../../src/land/estate/plans.js';
import {toXYZ} from '../../../src/base/space.js';
import {measure} from '../survey.mjs';
import {district} from '../../../src/land/estate/yards/strand/plan.js';
const camera=process.env.TRACK?JSON.parse(readFileSync(process.env.TRACK)).samples[306]:{
  eye:[-.20286286910294907,55.594993039999494,-4.72882821973317],
  pitch:.17561771434497803,yaw:-.0740314599864001,fov:57.79118661180094
};
const {eye,pitch,yaw,fov}=camera;
const k=new PerspectiveCamera(fov,16/9,.001,21000);
k.position.fromArray(eye);
k.quaternion.setFromEuler(new Euler(pitch,yaw,0,'YXZ'));k.updateMatrixWorld();
const survey=measure(),plan=district(survey),p=new Vector3();
function at(s,z,h=survey.height(s,z)){
 toXYZ(s,h,z,p);const d=p.distanceTo(k.position);
 p.project(k);
 return [(p.x+1)*960,(1-p.y)*540,d];
}
const doors=[];
for(const row of plan.figures){
 const {sw,sd,door,x,z,yaw}=estate(survey,row.id);
 const a=yaw+.5*door*Math.PI,n=.5*(door&1?sw:sd);
 const rx=eye[0]-x,rz=eye[2]-z;
 const aspect=u=>(Math.sin(u)*rx+Math.cos(u)*rz)/Math.hypot(rx,rz);
 doors.push({id:row.id,door:at(x+n*Math.sin(a),z+n*Math.cos(a)),newGate:at(...row.sill),
             original:aspect(a),current:aspect(row.a)});
 assert.ok(aspect(row.a)>.4,'Shoreline frontage must face the river at '+row.id);
}
const widths=[];
for(const {name,points,width} of plan.lines){
 if(!['bridgeE','bend','marina','bridgeW'].includes(name))continue;
 for(let i=1;i<points.length;i++){
   const [x,z]=points[i-1],[u,v]=points[i];
   const s=(x+u)*.5,t=(z+v)*.5;
   if(Math.hypot(x-u,z-v)<.03)continue;
   function upright(w){
     const h=.5*w/Math.hypot(x-u,z-v),a=h*(z-v),b=h*(u-x);
     const r=at(s+a,t+b),q=at(s-a,t-b);
     // Project the transverse section onto the perpendicular to the
     // imaged route. This excludes apparent width from foreshortening.
     const start=at(x,z),end=at(u,v);
     const l=end[0]-start[0],m=end[1]-start[1];
     return Math.abs((r[1]-q[1])*l-(r[0]-q[0])*m)/Math.hypot(l,m);
   }
   widths.push({name,s,t,at:at(s,t),reference:upright(name==='marina'?2.3:2.1),current:upright(width)});
 }
}
const median=(array,key)=>array.map(a=>a[key]).sort((a,b)=>a-b)[array.length>>1];
const stats={samples:widths.length,facingOriginally:doors.filter(q=>q.original>.4).length,facingNow:doors.length,
  referenceMedian:median(widths,'reference'),currentMedian:median(widths,'current')};
assert.ok(stats.currentMedian>stats.referenceMedian*1.5);
console.log(stats);
if(process.env.OUT)writeFileSync(process.env.OUT,JSON.stringify({camera,doors,widths,stats},null,2));

