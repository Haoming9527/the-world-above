import {strict as assert} from 'node:assert';
import * as T from 'three';
import {toSHZ,upAt} from '../../src/base/space.js';
import {alignment,radius,openings} from '../../src/land/estate/yards/service.js';
import {buildWalk} from '../../src/land/estate/yards/cut.js';
import {west,east} from '../../src/land/estate/yards/threshold.js';
import {measure} from './survey.mjs';

const {height}=measure();
const r=alignment();
// Cabinet lettering has no influence on this test. Preserve its physical
// substrate and skip rasterization outside the browser.
const pen=new Proxy({}, {get(){return ()=>{}}});
globalThis.document={createElement:()=>({getContext:()=>pen})};
const mat=()=>new T.MeshStandardMaterial({map:new T.Texture()});
const field={texture:()=>new T.Texture()};
const app={quay:{m:{rail:mat(),limestone:mat()},light:{decorate(){}}},
  shadows:{register(){}},land:{city:{group:new T.Group()}},depot:{field}};
const {meshes,grips}=buildWalk(app,r,radius,openings,.367);
delete globalThis.document;
const iron=meshes.find(o=>o.material.name==='Orchard enamel').geometry;
const get=(attr,i)=>new T.Vector3().fromBufferAttribute(iron.attributes[attr],i);
const pos=i=>get('position',i);
const normal=i=>get('normal',i);
let maxError=0,worst=1,zero=0,flipped=0,minArea=Infinity,triangles=0;
for(const survey of grips.surveys){
  const {start,count,sides}=survey;
  for(let j=0;j<count;j++){
    const i=start+j*(sides+1);
    const centre=new T.Vector3();
    for(let k=0;k<sides;k++)centre.add(pos(i+k));
    centre.divideScalar(sides);
    for(let k=0;k<sides;k++){
      const d=pos(i+k).sub(centre);
      maxError=Math.max(maxError,Math.abs(d.length()-.024));
      worst=Math.min(worst,d.normalize().dot(normal(i+k)));
    }
    const seam=pos(i).distanceTo(pos(i+sides));
    assert.ok(seam<.0001);
  }
}
for(let i=0;i<iron.index.count;i+=3){
  const [a,b,c]=iron.index.array.subarray(i,i+3);
  const n=pos(b).sub(pos(a)).cross(pos(c).sub(pos(a)));
  minArea=Math.min(minArea,n.length()*.5);
  if(n.length()<.00000001){zero++;continue}
  if(n.normalize().dot(normal(a).add(normal(b)).add(normal(c)))<0)flipped++;
  triangles++;
}
// Work backwards from the final indexed metal mesh. Where a bolt-on
// pedestal starts, its lowest ring must be inside the enamel section.
// At the other end the centre of the neck must lie inside the tube.
const uv=iron.attributes.uv;
const skin=new Map(),key=(x,z)=>4096*Math.floor(x)+Math.floor(z);
for(let i=0;i<iron.index.count;i+=3){
  const [a,b,c]=iron.index.array.subarray(i,i+3);
  if(Math.max(uv.getY(a),uv.getY(b),uv.getY(c))>=7.99)continue;
  const face=[pos(a),pos(b),pos(c)],x=face.map(p=>p.x),z=face.map(p=>p.z);
  for(let j=Math.floor(Math.min(...x));j<=Math.max(...x);j++){
    for(let k=Math.floor(Math.min(...z));k<=Math.max(...z);k++){
      const cell=key(j,k);
      if(!skin.has(cell))skin.set(cell,[]);
      skin.get(cell).push(face);
    }
  }
}
function meanPoint(i,n){
  const c=new T.Vector3();
  for(let j=0;j<n;j++)c.add(pos(i+j));
  return c.divideScalar(n);
}
const seatTest={tested:0,low:Infinity,high:0,neck:0};
const ray=new T.Ray(),probe=new T.Vector3(),line=new T.Line3();
for(const {start,count,sides} of grips.surveys){
  const axis=Array.from({length:count},(_,j)=>meanPoint(start+j*(sides+1),sides));
  let i=start+count*(sides+1);
  while(i<uv.count&&uv.getY(i)>=10){
    // The four screw heads have their own UV tag.
    if(uv.getY(i)>11){i++;continue}
    const begins=k=>Math.abs(uv.getY(k)-10.067)<.0001;
    assert.ok(begins(i));
    let n=1;
    while(i+n<uv.count&&begins(i+n))n++;
    assert.ok(n===8||n===14);
    const foot=meanPoint(i,n);
    i+=n;
    while(i<uv.count&&uv.getY(i)>10.0671&&uv.getY(i)<10.5)i+=n;
    const neck=meanPoint(i-n,n);
    // Cast outwards through the coping. The nominal embedment is 6 mm.
    ray.set(foot,upAt(toSHZ(foot).x));
    let rise=Infinity;
    for(const face of skin.get(key(foot.x,foot.z))??[]){
      if(ray.intersectTriangle(...face,false,probe))rise=Math.min(rise,probe.distanceTo(foot));
    }
    seatTest.low=Math.min(seatTest.low,rise);
    seatTest.high=Math.max(seatTest.high,rise);
    let gap=Infinity;
    for(let j=1;j<axis.length;j++){
      line.set(axis[j-1],axis[j]);
      line.closestPointToPoint(neck,true,probe);
      gap=Math.min(gap,probe.distanceTo(neck));
    }
    seatTest.neck=Math.max(seatTest.neck,gap);
    seatTest.tested++;
  }
}

const touch={min:Infinity,max:-Infinity,grade:0,gap:0,checks:0};
for(const end of [-1,1])for(let k=-24;k<=24;k++){
  const q=k*(radius/24);
  let prev=null;
  for(let i=-80;i<3020;i++){
    const d=.0035*i,t=end===1?d:r.length-d;
    const {s,h,z}=r.bed(t,q);
    const ground=height(s,z);
    if(d>0)touch.min=Math.min(touch.min,h-ground);
    if(d<-(end===1?west:east))touch.max=Math.max(touch.max,h-ground);
    const y=d<0?Math.max(h,ground):h;
    if(prev&&Math.abs(q)<.606){
      const dh=Math.abs(y-prev.y);
      touch.grade=Math.max(touch.grade,dh/Math.hypot(s-prev.s,z-prev.z));
      if(d<0)touch.gap=Math.max(touch.gap,dh);
    }
    prev={s,y,z};touch.checks++;
  }
}
const {surveys,...summary}=grips;
console.log({summary,seatTest,triangles,vertices:iron.attributes.position.count,maxError,worst,zero,flipped,minArea,touch});
assert.equal(summary.returns,16);
assert.equal(seatTest.tested,summary.anchors);
assert.ok(seatTest.low>.0001&&seatTest.high<.013);
assert.ok(seatTest.neck<.021);
assert.equal(flipped,0);assert.equal(zero,0);
assert.ok(maxError<.00008&&worst>.999);
assert.ok(touch.min>0&&touch.max<0);
assert.ok(touch.grade<.077);

