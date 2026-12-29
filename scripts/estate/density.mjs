// Upper bounds on simultaneously visible garden instance records. Every
// point on the observer's radial line (including free flight) is outside a
// plot's reach if the perpendicular to that line is longer than its sphere.
// Project the sphere onto the unrolled chart and count complete bin unions.
import {parseArgs} from 'node:util';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {C,L,R} from '../../src/base/space.js';
import {lots} from '../../src/land/estate/lots.js';
import {readSites} from '../../src/land/estate/yards/grid.js';
import {edge} from '../../src/land/estate/yards/edge.js';
import {envelope} from '../../src/land/estate/yards/course.js';
import {shelterWork} from '../../src/land/estate/yards/shelter.js';
import {design} from '../../src/land/estate/near.js';
import {cladding as F} from '../../src/land/estate/plans.js';
import {measure} from './survey.mjs';
const {values:opt}=parseArgs({options:{
  plan:{type:'string',default:'public/estate'},override:{type:'string'},report:{type:'string'},inspect:{type:'boolean'}
}});
const survey=measure();
const data=readFileSync(resolve(opt.plan,'plots.bin'));
const source=readFileSync(resolve(opt.override??'src/land/estate','yards/show.js'),'utf8');
const values=key=>JSON.parse(source.slice(source.indexOf('const '+key+'=')).split('=')[1].split(';')[0]);
const limits=values('limits'),size=values('sizes');
const parcel=lots(survey.homeCount).finish();
const grid=readSites(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),survey,parcel,null,[]);
const records=[];
for(let id=0;id<grid.count;id++){
  const e=envelope(grid,id,survey);
  const make=e.kind<8?edge:shelterWork;
  const counts=[0,1,2].map(l=>make(e,survey,l).map(p=>p?p.length/16:0));
  assert.equal(counts[0].slice(1).reduce((a,b)=>a+b),0,'A distant piece left the coarse packet');
  assert.equal(counts[1][0]+counts[2][0],0,'A detail piece consumes coarse space');
  records.push({s:e.s,z:e.z,h:e.h,r:e.radius,counts});
}

// Resident gardens share the medium-packet buffer. The live selector uses
// the nearest point of a chart rectangle and a height, with up to 2.85 m
// of position reuse. Enclose even its furthest corner and the whole guard.
let gardens=0;
for(let id=0;id<survey.homeCount;id++){
  if(survey.excludes.has(id))continue;
  const {a,details}=design(survey,id);
  const r=details.filter(k=>k.kind===F.plants&&k.options.height);
  if(!r.length)continue;
  const n=r.reduce((sum,k)=>sum+Math.ceil((k.w+.191)/.879),0);
  records.push({s:a.x,z:a.z,h:a.level+(a.eaves??a.h),r:.5*Math.hypot(a.sw,a.sd)+4.15,
    counts:[[0,0,0,0],[0,0,0,n],[0,0,0,n]],roof:true});
  gardens++;
}
console.log('Resident gardens',gardens);
function bound(name,limits){
  const [range,mid,near]=limits;
  const X=2048,Z=2560,binX=C/X,binZ=L/Z,dy=X+1;
  const A=Array.from({length:4},()=>new Int32Array(dy*Z));
  const start=t=>Math.max(0,Math.floor((t/L+.5)*Z));
  const end=t=>Math.min(Z-1,Math.floor((t/L+.5)*Z));
  const xs=s=>Math.floor((s/C+.5)*X);
  for(const {s,z,h,r,counts,roof} of records){
    for(let tier=0;tier<3;tier++){
      if(roof&&tier!==1)continue;
      const d=(roof?mid*.709:[range,mid,near][tier])+r+.003;
      const h0=R-h,stop=end(z+d),first=start(z-d);
      for(let row=first;row<=stop;row++){
        const dz=Math.max(0,Math.abs((row+.5)*binZ-L*.5-z)-.5*binZ);
        const ds=R*Math.asin(Math.sqrt(Math.max(0,d*d-dz*dz))/h0);
        const i=(xs(s-ds)+X)%X,j=(xs(s+ds)+X)%X,k=row*dy;
        for(let n=0;n<4;n++){
          const hits=tier===2?Math.max(0,counts[2][n]-counts[1][n]):counts[tier][n];
          if(!hits)continue;
          const p=A[n];
          p[k+i]+=hits;p[k+j+1]-=hits;
          if(i>j){p[k]+=hits;p[k+X]-=hits}
        }
      }
    }
  }
  const out=A.map((p,index)=>{
    let peak=0,s=0,z=0;
    for(let j=0;j<Z;j++){
      let n=0;
      for(let i=0;i<X;i++){
        n+=p[j*dy+i];
        if(n>peak){peak=n;s=(i+.5)*binX-C*.5;z=(j+.5)*binZ-L*.5}
      }
    }
    const cap=Array.isArray(size[0])?size[name===0?0:1][index]:size[index];
    const round=x=>Number(x.toFixed(3));
    const result={packet:index,peak,cap,s:round(s),z:round(z),h:round(survey.height(s,z))};
    if(!opt.inspect)assert.ok(peak<=cap,JSON.stringify(result));
    return result;
  });
  console.log('q'+name,JSON.stringify(out));
  return out;
}
const report=limits.map((layer,j)=>bound(j,layer));
if(opt.report)writeFileSync(opt.report,JSON.stringify(report,null,2));
