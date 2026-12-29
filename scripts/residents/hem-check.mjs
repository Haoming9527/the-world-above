// Reproduce the skirt bend from the independently decoded pose, then
// compare each layer's vertices and triangle centres against the front
// of the opposite layer. All distances are reported in millimetres.
import * as T from 'three';
import {strict as assert} from 'node:assert';
import {readFile} from 'node:fs/promises';
import {decodeResidents} from '../../src/residents/load.js';
import {smooth} from '../../src/base/space.js';

const data=await decodeResidents(await readFile(process.argv[2]||'public/residents/quay.bin'));
const model=data.models[7];
const {position:p,ids,blend,finish}=model.attributes;
const width=data.bones*8+8;
const motion=model.motion;
const vector=new T.Vector3(),axis=new T.Vector3();
const rotation=new T.Quaternion(),dual=new T.Quaternion();
const pose=new Float64Array(width),weights=new Float64Array(8);
const step=(x)=>x%data.walk;
const mm=x=>+(1000*x).toFixed(2);
let left,right;
const gain=.708,delay=.111;
function sample(t,amount){
  const phase=t*data.walk;
  const j=Math.floor(phase),f=phase-j;
  const a=width*step(j),b=width*step(j+1),q=width*(data.walk+Math.floor(t*data.idle));
  for(let k=0;k<width;k++)pose[k]=amount*((1.-f)*motion[a+k]+f*motion[b+k])+(1.-amount)*motion[q+k];
  axis.set(0,0,1).applyQuaternion(rotation.fromArray(pose,0).normalize());
  function reach(i,s){
    rotation.fromArray(pose,i*8).normalize();
    return vector.set(.102*s,-.992,.08).applyQuaternion(rotation).dot(axis)-.08;
  }
  left=reach(10,1);
  right=reach(18,-1);
}
function vertex(i,out,apron=false){
  weights.fill(0);
  for(let j=0;j<4;j++){
    const w=blend.getComponent(i,j);
    if(!w)break;
    const start=ids.getComponent(i,j)*8;
    for(let u=0;u<8;u++)weights[u]+=pose[start+u]*w;
  }
  rotation.fromArray(weights);
  const d=rotation.lengthSq();
  rotation.conjugate();
  dual.fromArray(weights,4).multiply(rotation);
  rotation.conjugate().normalize();
  out.fromBufferAttribute(p,i);
  if(apron){
    const h=Math.max(0,.944-out.y);
    const a=left*(1.-.68*smooth(-.105,.144,-out.x));
    const b=right*(1.-.68*smooth(-.105,.144,out.x));
    const c=.5*(a+b+Math.hypot(a-b,.031))-delay;
    const swing=.5*(c+Math.hypot(c,.035));
    const lift=gain*swing*smooth(.0,.069,h);
    out.z+=.004*smooth(0.,.029,h)*smooth(.012,.089,Math.abs(left-right));
    out.z+=h*(Math.sin(lift+.182)-Math.sin(.182));
    out.y+=h*(Math.cos(.182)-Math.cos(lift+.182));
  }
  out.applyQuaternion(rotation);
  out.x+=2*dual.x/d;out.y+=2*dual.y/d;out.z+=2*dual.z/d;
}
function layer(apron,lod=0){
  const points=new Map(),faces=[];
  const index=model.indices[lod].array;
  function point(i){
    if(!points.has(i))points.set(i,new T.Vector3());
    return points.get(i);
  }
  const select=i=>apron?finish.getX(i)===86:finish.getX(i)===4;
  for(let j=0;j<index.length;j+=3){
    const a=index[j],b=index[j+1],c=index[j+2];
    if(!select(a))continue;
    if(Math.min(p.getY(a),p.getY(b),p.getY(c))>1.014)continue;
    if(Math.max(p.getY(a),p.getY(b),p.getY(c))<.53)continue;
    if(Math.max(p.getZ(a),p.getZ(b),p.getZ(c))<-.03)continue;
    const t=new T.Triangle(point(a),point(b),point(c));
    faces.push({t,v:new T.Vector3(),det:0});
  }
  const bins=Array.from({length:24*24},()=>[]);
  const cell=x=>Math.max(0,Math.min(23,Math.floor(x*40)));
  const cx=x=>cell(x+.3),cy=y=>cell(y-.52);
  function bake(){
    for(const [i,out] of points)vertex(i,out,apron);
    for(const b of bins)b.length=0;
    for(const f of faces){
      const {a,b,c}=f.t;
      f.v.set((a.x+b.x+c.x)/3,(a.y+b.y+c.y)/3,(a.z+b.z+c.z)/3);
      const det=(b.x-a.x)*(c.y-a.y)-(c.x-a.x)*(b.y-a.y);
      if(Math.abs(det)<1e-9)continue;
      f.det=1/det;
      const x1=cx(Math.min(a.x,b.x,c.x)),x2=cx(Math.max(a.x,b.x,c.x));
      const y1=cy(Math.min(a.y,b.y,c.y)),y2=cy(Math.max(a.y,b.y,c.y));
      for(let x=x1;x<=x2;x++)for(let y=y1;y<=y2;y++)bins[x+24*y].push(f);
    }
  }
  function front(p){
    let z=-1;
    for(const f of bins[cx(p.x)+24*cy(p.y)]){
      const {a,b,c}=f.t;
      const dx=p.x-a.x,dy=p.y-a.y;
      const u=(dx*(c.y-a.y)-dy*(c.x-a.x))*f.det;
      const v=(dy*(b.x-a.x)-dx*(b.y-a.y))*f.det;
      if(u>=0&&v>=0&&u+v<=1)z=Math.max(z,a.z+(b.z-a.z)*u+(c.z-a.z)*v);
    }
    return z;
  }
  const all=[...points.values(),...faces.map(f=>f.v)];
  return {all,front,bake};
}
function sweep(lod,walk,steps){
  const hem=layer(true,lod),leg=layer(false,lod);
  const report=[];
  for(let j=0;j<steps;j++){
    sample(j/steps,walk);
    hem.bake();leg.bake();
    let tight=1,pt=null,source=null,foot=1,total=0;
    function take(point,distance,label){
      if(point.y>.917||point.y<.54||point.z<.01)return;
      total++;
      if(distance<tight){tight=distance;pt=point;source=label}
      if(point.y<.74)foot=Math.min(foot,distance);
    }
    for(const v of hem.all)take(v,v.z-leg.front(v),'apron');
    for(const v of leg.all){
      const hit=hem.front(v);
      if(hit>-.9)take(v,hit-v.z,'leg');
    }
    report.push({j,total,thigh:[mm(left),mm(right)].join(' '),foot:mm(foot),gap:mm(tight),x:mm(pt.x),y:mm(pt.y),source});
  }
  return report;
}
for(const tier of [0,1,2]){
  const report=[];
  for(const blend of [0,.25,.5,.75,1]){
    const samples=sweep(tier,blend,blend===1?320:64);
    report.push(...samples.map(v=>({...v,blend})));
  }
  const tightest=report.reduce((a,b)=>a.gap<=b.gap?a:b);
  const lower=Math.min(...report.map(r=>r.foot));
  const tested=report.reduce((sum,r)=>sum+r.total,0);
  console.log({tier,frames:report.length,tested,lower,tightest});
  assert(tested>10000&&lower>.5&&tightest.gap>.2,'Skirt intersects the trousers');
}
