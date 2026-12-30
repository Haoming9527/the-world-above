// Exercise the mounted cuts, their bearing surfaces and their pigment
// stream after the same rigid transforms used for the light acquisition.
import assert from 'node:assert/strict';
import * as T from 'three';
import {finishes} from '../../src/home/shell.js';
import {createSurfaces} from '../../src/surfaces/index.js';
import {loggia} from '../../src/home/glazing.js';
import {staveLot,timberAlbedo} from '../../src/home/timber.js';
import {canalLobe} from '../../src/home/eaves.js';
import {lightRig} from '../../src/base/day.js';
import {surfaceSet,layout} from '../../src/light/layout.js';
import {acquire} from '../../src/light/export.js';
import {geometryFor} from '../../src/light/batch.js';

const m=finishes(createSurfaces({load:()=>new T.Texture()}));
const log=loggia(new T.Group(),m,null,m.white);
const lining=log.getObjectByName('Loggia • oak lining');
const records=surfaceSet(lining);
const room=layout(records,58),{tri}=acquire(lining,58,room,[]);
const strips=records.filter(r=>r.m.name==='Clip strip');
const planks=records.filter(r=>r.m.name==='Soffit stave');
const box=o=>new T.Box3().setFromObject(o,true);
const near=(a,b,tol=1e-6)=>assert.ok(Math.abs(a-b)<tol,a+' vs '+b);
const range=x=>[Math.min(...x),Math.max(...x)];
assert.equal(strips.length,21);assert.equal(planks.length,51);
const slab=log.children.find(o=>o.material===m.concrete&&o.position.y>2.95);
const obstructions=log.children.filter(o=>o.isMesh&&o!==slab).map(box);
const support=strips.map(r=>box(r.m));
for(const [i,s] of support.entries()){
  near(s.max.y,box(slab).min.y);
  if(i)near(s.getCenter(new T.Vector3()).x-support[i-1].getCenter(new T.Vector3()).x,.413);
  assert.ok(!obstructions.some(o=>s.intersectsBox(o)));
}

const endGaps=[],sideGaps=[],widths=[],lengths=[],cupDepths=[],slopes=[],bearing=[];
const courses=new Map();
let k=0,pigments=0,totalArea=0,green=0;
for(const r of records){
  const {g,mat,m:mesh}=r,index=g.index;
  const count=index.count/3;
  if(!g.userData.jointBounds){k+=15*count;continue}
  const bounds=g.userData.jointBounds;
  const [x0,x1,z0,z1]=bounds;
  const geo=geometryFor(r);
  const {position:p,uv,jointBounds,color}=geo.attributes;
  const b=box(mesh);
  assert.ok(!obstructions.some(o=>b.intersectsBox(o)));
  if(!courses.has(z0))courses.set(z0,[]);
  courses.get(z0).push(b);
  near(b.min.y,2.8335);
  const seats=support.filter(s=>s.max.x>b.min.x&&s.min.x<b.max.x);
  bearing.push(seats.length);
  assert.ok(seats.length>=3);
  for(const s of seats){
    near(s.min.y,b.max.y);
    assert.ok(Math.min(s.max.x,b.max.x)-Math.max(s.min.x,b.min.x)>.025);
    assert.ok(Math.min(s.max.z,b.max.z)-Math.max(s.min.z,b.min.z)>.11);
  }
  const [, ,pull,rip]=staveLot(bounds);
  lengths.push(b.max.x-b.min.x);widths.push(b.max.z-b.min.z);
  const exposed=g.attributes.chartFace;
  let u0=Infinity,u1=-Infinity,v0=Infinity,v1=-Infinity;
  for(let i=0;i<p.count;i++){
    for(let c=0;c<4;c++)near(jointBounds.array[4*i+c],bounds[c]);
    if(exposed.getX(i)!==3)continue;
    u0=Math.min(u0,uv.getX(i));u1=Math.max(u1,uv.getX(i));
    v0=Math.min(v0,uv.getY(i));v1=Math.max(v1,uv.getY(i));
    if(Math.abs(p.getY(i)-2.8335)>1e-6)continue;
    near(Math.min(p.getX(i)-x0,x1-p.getX(i)),.00094+.00016*pull+.00155);
    near(Math.min(p.getZ(i)-z0,z1-p.getZ(i)),.00130+.00031*rip+.00155);
  }
  const size=mat.map.name==='floor-c'?1.70:1.83;
  assert.ok(v1-v0<size&&v1-v0>1.13);
  assert.ok(u1-u0<.13&&u1-u0>.12);
  assert.equal(mat.normalMap.name.split('-')[0],mat.map.name.split('-')[0]);
  assert.equal(mat.roughnessMap.name.split('-')[0],mat.map.name.split('-')[0]);
  if(size===1.7){
    // Inside the photographed strip by at least the margin of the fillet.
    const line=Math.floor(u0*9/1.7);
    const split=[.147,.501,1.071,.142,.522,1.066,1.469,.060,1.029][line];
    assert.ok(u0-line*1.7/9>.01&&(line+1)*1.7/9-u1>.01);
    assert.ok(v0-split>.019&&split+1.7-v1>.019);
  }
  const albedo=timberAlbedo(bounds,mat.userData.albedo);
  for(let j=0;j<count;j++,k+=15){
    const ids=[0,1,2].map(i=>index.getX(3*j+i));
    for(let c=0;c<3;c++){
      const expected=albedo[c]*ids.reduce((sum,id)=>sum+color.array[3*id+c],0)/3;
      near(tri[k+9+c],expected,1e-7);
    }
    pigments++;
    if(ids.some(i=>Math.abs(p.getY(i)-2.8335)>.000001))continue;
    const [a,b,c]=ids.map(i=>new T.Vector3().fromBufferAttribute(p,i));
    const area=new T.Triangle(a,b,c).getArea();
    totalArea+=area;green+=area*tri[k+10];
  }
  for(const u of [-1,1]){
    const cup=.000078+.00025*pull+.000064*rip*u;
    cupDepths.push(cup);slopes.push(Math.abs(4*cup/(z1-z0)));
  }
}
assert.equal(k,tri.length);
let last=null;
for(const row of courses.values()){
  for(let i=1;i<row.length;i++){
    const a=row[i-1],b=row[i];
    endGaps.push(b.min.x-a.max.x);
    const end=(b.min.x+a.max.x)*.5;
    if(last)assert.ok(last.slice(1).every(c=>Math.abs(c.min.x-end)>.4));
  }
  if(last)for(const a of last)for(const b of row){
    if(a.min.x<b.max.x&&a.max.x>b.min.x)sideGaps.push(a.min.z-b.max.z);
  }
  last=row;
}
assert.equal(courses.size,11);
assert.ok(endGaps.every(d=>d>.00155&&d<.00221));
assert.ok(sideGaps.every(d=>d>.00197&&d<.00323));
assert.ok(Math.max(...slopes)<.013);
const rig=lightRig(),beam=new T.Vector4(),bands=new T.Vector3();
let peak=0,jump=0,previous=0;
for(let i=0;i<24*3600;i++){
  rig.set(i/3600);
  canalLobe(rig.uniforms.uSun.value,beam,bands);
  near(bands.x,beam.w);
  assert.ok(bands.toArray().every(x=>Number.isFinite(x)&&x>=0&&x<1));
  near(Math.hypot(beam.x,beam.y,beam.z),1);
  if(i>9.01*3600)assert.equal(beam.w,0);
  const energy=beam.w*rig.uniforms.uFlux.value.r;
  peak=Math.max(peak,energy);jump=Math.max(jump,Math.abs(energy-previous));previous=energy;
}
assert.ok(peak>0&&jump/peak<.001);
const mm=x=>range(x.map(v=>1000*v));
console.log({planks:planks.length,strips:strips.length,bearing:range(bearing),lengths:mm(lengths),
  widths:mm(widths),ends:mm(endGaps),sides:mm(sideGaps),cup:mm(cupDepths),maxSlope:Math.max(...slopes),
  pigments,totalArea,meanGreen:green/totalArea,peak,maxBeamStep:jump});
