// Independent reference. Compare the packed facade sky cuts against a
// high-resolution angular quadrature over the local building survey.
// A street wall is irradiated by the sky over one projected half disc.
import {measure} from './survey.mjs';
import {lots} from '../../src/land/estate/lots.js';
import {estate} from '../../src/land/estate/plans.js';
import {horizons,wallCut} from '../../src/land/estate/horizon.js';
import {C,R} from '../../src/base/space.js';
import assert from 'node:assert/strict';

const survey=measure(),sites=lots(survey.homeCount);
for(let i=0;i<survey.homeCount;i++)if(!survey.excludes.has(i))sites.add(estate(survey,i));
const plan=sites.finish(),table=plan.table;
const begin=performance.now();
const sky=horizons(plan);
const elapsed=performance.now()-begin;
const N=129,az=Array.from({length:N},(_,i)=>{
  const a=Math.PI*((i+.5)/N-.5);
  return [Math.cos(a),Math.sin(a)];
});
const weight=az.reduce((a,[v])=>a+v,0);
const results=[],errors=[];
let checked=0,packed=0,signed=0;
for(let i=0;i<sky.length;i++){
  const x=sky[i];
  assert(x<4096);
  for(const v of [1,132,747,1023])assert.equal(Math.fround(v+x*1024),v+x*1024);
  packed+=x>0;
  for(let side=0;side<2;side++){
    const a=x>>(6*side);
    assert((a&7)>=(a>>3&7));
    assert.equal(wallCut(x,(side-.5)*7.26,.77,10,10),Math.round((a&7)*255/7));
    assert.equal(wallCut(x,(side-.5)*7.26,8.4,10,10),Math.round((a>>3&7)*255/7));
  }
}
for(let id=0;id<survey.homeCount;id+=41){
  const [s,z,w,d,c,b,h,rise]=table.subarray(id*12,id*12+8);
  if(!w||!d)continue;
  const records=[];
  plan.visit(s,z,72,other=>{
    if(other===id)return;
    const [x,y,W,D,v,a,l,H]=table.subarray(12*other,12*other+8);
    const top=l+H;
    const diff=x-s-C*Math.round((x-s)/C);
    const X=(R-top)*Math.sin(diff/R);
    const Y=y-z;
    const height=R-h-(R-top)*Math.cos(diff/R);
    if(height<=.77||Math.hypot(X,Y)>65+Math.max(W,D))return;
    records.push({x:X,z:Y,w:W,d:D,c:v,b:a,h:height});
  });
  for(let side=0;side<4;side++){
    const a=Math.atan2(b,c)+Math.PI*.5*side,nx=Math.sin(a),nz=Math.cos(a);
    const width=side&1?d:w,half=side&1?w:d;
    const code=sky[4*id+side];
    for(const edge of [0,1])for(const high of [0,1]){
      const t=(2*edge-1)*.726*width;
      const px=nx*half+nz*t,pz=nz*half-nx*t;
      const y=high?.84*rise:.77;
      let sum=0;
      for(const [cos,sin] of az){
        const dx=cos*nx+sin*nz,dz=cos*nz-sin*nx;
        let top=0;
        for(const q of records){
          if(q.h<=y)continue;
          const bx=px-q.x,bz=pz-q.z;
          const u=q.c*bx-q.b*bz,v=q.b*bx+q.c*bz;
          const i=1/(q.c*dx-q.b*dz||1.e-12),j=1/(q.b*dx+q.c*dz||1.e-12);
          const p=(-q.w-u)*i,r=(q.w-u)*i,m=(-q.d-v)*j,n=(q.d-v)*j;
          const lo=Math.max(.1,Math.min(p,r),Math.min(m,n)),hi=Math.min(Math.max(p,r),Math.max(m,n));
          if(lo<=hi)top=Math.max(top,(q.h-y)/lo);
        }
        sum+=cos*(Math.atan(top)+top/(1+top*top))*2/Math.PI;
      }
      const truth=sum/weight;
      const value=(code>>(6*edge+3*high)&7)/7;
      const e=value-truth;
      errors.push(Math.abs(e));signed+=e;
      if(Math.abs(e)>.31)results.push([id,side,edge,high,e]);
      checked++;
    }
  }
}
errors.sort((a,b)=>a-b);
const p=f=>errors[Math.floor((errors.length-1)*f)];
const mean=errors.reduce((a,b)=>a+b,0)/errors.length;
console.log({packed,checked,rays:N*checked,elapsed,mean,bias:signed/checked,median:p(.5),p95:p(.95),
  p99:p(.99),max:p(1),large:results.slice(0,3)});
assert(mean<.071&&p(.95)<.199);

