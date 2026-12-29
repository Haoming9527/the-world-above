// Reconstruct the loading apron, cycle covers and active wind indicator.
// Metres, intrinsic survey coordinates and the actual drawing frames.
import {strict as assert} from 'node:assert';
import {district,pathDistance} from '../../../src/land/estate/yards/strand/plan.js';
import {placeCourts} from '../../../src/land/estate/yards/strand/courts.js';
import {mast,windSleeve,length,throat} from '../../../src/land/estate/yards/strand/sleeve.js';
import {keels,shell} from '../../../src/land/estate/yards/strand/wherry.js';
import {Frame} from '../../../src/quay/works.js';
import {measure} from '../survey.mjs';
import {itinerary} from './links.mjs';

const survey=measure(),plan=district(survey),court=placeCourts(survey,plan);
let feet=0,minCover=Infinity,maxRise=-Infinity,closest=Infinity;
const stone=plan.surface.filter(p=>p.kind<=3);
function contact(f,x,z,depth,top){
  const q=f.intrinsic(x,0,z);
  const grade=survey.height(q.x,q.z);
  const buried=grade-f.intrinsic(x,-depth,z).y;
  const exposed=f.intrinsic(x,top,z).y-grade;
  assert.ok(buried>.001&&exposed>.002,'Unsupported fitting '+[q.x,q.z,buried,exposed]);
  minCover=Math.min(minCover,buried);
  maxRise=Math.max(maxRise,Math.abs(q.y-grade));
  closest=Math.min(closest,-q.z-271);
  feet++;
}
function corners(f,x,z,a,b,depth,top,paved=false){
 for(const i of [-1,0,1])for(const j of [-1,0,1]){
   contact(f,x+a*i,z+b*j,depth,top);
   if(!paved)continue;
   const p=f.intrinsic(x+a*i,0,z+b*j);
   assert.ok(stone.some(q=>pathDistance(q,p.x,p.z)<0),'Outside paving at '+[p.x,p.z]);
 }
}
for(const {frame} of court.rails){
 for(const x of [-2.921,0,2.921])corners(frame,x,-.736,.1315,.1335,.086,.1385,true);
}
for(const side of [-1,1]){
  corners(court.dock,1.273*side,0,.18,.631,.075,.105,true);
  corners(plan.orchard,1.622*side,0,.285,.323,.212,.446);
  for(const other of [-1,1]){
    const q=court.awning;
    corners(q.frame,q.width*.5*side,q.depth*.5*other,.139,.139,.038,.154,true);
  }
}
corners(court.stall.frame,0,0,2.149,.618,.17,.29,true);
const f=new Frame(mast.s,survey.height(mast.s,mast.z),mast.z,mast.yaw);
corners(f,0,0,.235,.235,.2725,.0785,true);
assert.ok(closest>12,'Ground hardware inside district light capture');
for(const p of court.places.slice(25))assert.ok(p.z< -279,'New civic object in capture');
const wind=f.point(1,0,0).sub(f.p),s=mast.s;
const east=new Frame(s,0,mast.z),local=east.point(.75,0,-.64).sub(east.p).normalize();
assert.ok(wind.distanceTo(local)<1e-10);
let loose=0,motion=0,alt=Infinity,hi=-Infinity;
for(const phi of [0,1.73,3.3]){
 const {centres,geometry,settle}=windSleeve(phi);
 const start=centres[0].clone();
 let last=centres.at(-1).clone();
 for(let i=0;i<936;i++){
   settle(i/30);
   assert.ok(centres[0].distanceTo(start)<1e-10);
   let developed=0;
   for(let j=1;j<centres.length;j++){
     developed+=centres[j].distanceTo(centres[j-1]);
     assert.ok(centres[j].x>centres[j-1].x);
   }
   loose=Math.max(loose,Math.abs(developed-length));
   const tip=centres.at(-1);
   alt=Math.min(alt,tip.y);hi=Math.max(hi,tip.y);
   motion=Math.max(motion,last.distanceTo(tip));
   const v=geometry.attributes.position;
   for(let j=0;j<v.count;j++){
     const x=v.getX(j),y=v.getY(j),z=v.getZ(j);
     assert.ok(x>.061&&y>3.18&&Math.abs(z)<.783);
     if(j<=24)assert.ok(Math.abs(Math.hypot(y-mast.hub,z)-throat)<1e-6);
     if(i%31===0)assert.ok(f.intrinsic(x,y,z).z< -279);
   }
   last.copy(tip);
 }
 geometry.dispose();
}
assert.ok(motion<.249&&hi-alt>.543&&loose<1e-9);
let axial=Infinity;
for(const [name,points] of itinerary(survey)){
 for(let i=1;i<points.length;i++){
   const [s,t]=points[i-1],[x,z]=points[i];
   const len=Math.hypot(x-s,z-t);
   if(len<.005)continue;
   const u=Math.max(0,Math.min(1,((mast.s-s)*(x-s)+(mast.z-t)*(z-t))/(len*len)));
   const gap=Math.hypot(mast.s-s-(x-s)*u,mast.z-t-(z-t)*u)-Math.SQRT2*.235;
   assert.ok(gap>1.131,'Mast too close to '+name);
   axial=Math.min(axial,gap);
 }
}
let headroom=Infinity,rail=Infinity,rest=0;
for(const [i,o] of keels.entries()){
 for(let j=0;j<=700;j++){
   const [x,h]=shell(o,j/350-1,0);
   if(i<2)headroom=Math.min(headroom,keels[i+1].top-.133-h);
   if(j<700)assert.ok(x<o.pivot+o.length*.5);
 }
 for(const at of [-1.273,1.273])for(const sign of [-1,1]){
   const u=2*(at-o.pivot)/o.length;
   const [,h,z]=shell(o,u,sign*Math.PI*.5);
   const gap=h-(o.top-.001+.021*.5);
   rest=Math.max(rest,Math.abs(gap));
   assert.ok(Math.abs(z-.032)<.443);
   rail=Math.min(rail,.5185-z,z+.464);
 }
}
assert.ok(rest<.001&&rail>.076&&headroom>.125);
console.log({feet,minCover,maxRise,nearestDistrictBound:closest,loose,motion,alt,hi,axial,headroom,rail,rest});
