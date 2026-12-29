// Compare the medium-distance candidate list against unpruned physical
// intersections. Adjacent choices are conservative blockers. A narrow
// silhouette which is absent from the list falls back to the long view.
import {strict as assert} from 'node:assert';
import {measure} from './survey.mjs';
import {R,rng} from '../../src/base/space.js';
import {lots} from '../../src/land/estate/lots.js';
import {estate} from '../../src/land/estate/plans.js';

const survey=measure(),sites=lots(survey.homeCount);
for(let id=0;id<survey.homeCount;id++){
  if(!survey.excludes.has(id))sites.add(estate(survey,id));
}
const t0=performance.now();
const p=sites.finish();
const init=performance.now()-t0;
const {table:t,u:{uLots,uMirrorBegin}}=p;
const data=uLots.value.image.data;
const base=uMirrorBegin.value*4;
const n=p.count;
const C=Float64Array.from({length:n},(_,j)=>Math.cos(t[j*12]/R));
const S=Float64Array.from({length:n},(_,j)=>Math.sin(t[j*12]/R));
const random=rng(28513);
function clash(j,x,y,z,dx,dy,dz){
  const k=j*12;
  const c=t[k+4],s=t[k+5];
  const tx=x*C[j]+y*S[j],tz=z-t[k+1];
  const ry=y*C[j]-x*S[j]+R-t[k+6];
  const rx=tx*c-tz*s,rz=tx*s+tz*c;
  const tangent=dx*C[j]+dy*S[j];
  const U=1/(tangent*c-dz*s||1e-11),V=1/(dy*C[j]-dx*S[j]||1e-11);
  const W=1/(tangent*s+dz*c||1e-11);
  const a=-rx*U,b=Math.abs(t[k+2]*U),e=-rz*W,f=Math.abs(t[k+3]*W);
  const h0=(-2-ry)*V,h1=(t[k+7]-ry)*V;
  const front=Math.max(a-b,e-f,Math.min(h0,h1));
  return front>.306&&front<Math.min(a+b,e+f,Math.max(h0,h1))?front:Infinity;
}
const hits=()=>({tested:0,survey:0,any:0,same:0,falseHit:0,varies:0});
const stats={all:hits(),tower:hits(),west:hits(),terrace:hits()};
const count=Number(process.env.SAMPLES??18);
let candidates=0,queries=0;
for(let self=0;self<n;self++){
  const k=12*self;
  const records=data.subarray(base+self*16,base+self*16+16);
  for(const address of records)if(address){
    const id=(address-81920)/3;
    assert.ok(id>=0&&id<n&&Number.isInteger(id)&&id!==self);
    assert.ok(t[id*12+2]>0);
    candidates++;
  }
  const w=t[k+2],d=t[k+3];
  if(w===0)continue;
  const a=t[k],b=t[k+1],level=t[k+6],c=t[k+4],s=t[k+5];
  const list=[];
  p.visit(a,b,92+Math.hypot(w,d),id=>{if(id!==self)list.push(id)});
  const zones=[stats.all];
  if(t[k+7]>64)zones.push(stats.tower);
  if(Math.abs(a)<960&&Math.abs(b)<1280)zones.push(stats.west);
  if(w>15||d>15)zones.push(stats.terrace);
  for(let q=0;q<count*(t[k+7]>64?128:1);q++){
    const side=(q+self)%4;
    const sin=[0,1,0,-1][side],cos=[1,0,-1,0][side];
    const U=sin*w+cos*random(-.88,.88)*w,V=cos*d-sin*random(-.88,.88)*d;
    const X=U*c+V*s,Z=V*c-U*s,H=level+random(.8,t[k+7]-.4);
    const x=X*C[self]-(H-R)*S[self],y=X*S[self]+(H-R)*C[self],z=Z+b;
    const theta=random(-1.331,1.331);
    // Include upward rays, sky reflections and ground-facing windows.
    const phi=random(-.38,.499),aX=Math.sin(theta)*Math.cos(phi),aZ=Math.cos(theta)*Math.cos(phi);
    const normalX=sin*c+cos*s,normalZ=cos*c-sin*s;
    const ux=aX*normalZ+aZ*normalX,uz=aZ*normalZ-aX*normalX,uy=Math.sin(phi);
    const dx=ux*C[self]-uy*S[self],dy=ux*S[self]+uy*C[self],dz=uz;
    let known=-1,min=75;
    for(const id of list){
      const t=clash(id,x,y,z,dx,dy,dz);
      if(t<min){min=t;known=id}
      queries++;
    }
    const u=X+28*(-dx*y+dy*x)/Math.hypot(x,y),v=Z+28*dz;
    const angle=(Math.atan2(v,u)+2*Math.PI)%(2*Math.PI);
    const j=Math.floor(angle*4/Math.PI);
    let picked=-1,low=75;
    for(const index of [2*j,2*j+1]){
      const at=records[index];
      if(!at)continue;
      const id=(at-81920)/3;
      const hit=clash(id,x,y,z,dx,dy,dz);
      if(hit<low){picked=id;low=hit}
    }
    for(const v of zones){
      v.tested++;
      if(known>=0)v.survey++;
      if(picked>=0)v.any++;
      if(picked>=0&&picked===known)v.same++;
      if(known<0&&picked>=0)v.falseHit++;
      if(picked!==known)v.varies++;
    }
  }
}
for(const obj of Object.values(stats)){
  obj.recall=Math.round(1e4*obj.same/obj.survey)*.01;
  obj.agreement=Math.round(1e4*(1-obj.varies/obj.tested))*.01;
  assert.equal(obj.falseHit,0);
}
assert.ok(stats.all.recall>=86&&stats.all.agreement>=96);
assert.ok(stats.tower.recall>=89&&stats.west.recall>=87);
console.log({bytes:p.bytes,elapsedMs:+init.toFixed(1),queries,candidates,stats});

